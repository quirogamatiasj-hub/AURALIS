"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { postSocial, streamUrl, trackMeta } from "./api";
import { loadProfile } from "./identity";
import {
  DEFAULT_QUALITY,
  EQ_BANDS,
  loadQuality,
  PRESETS,
  saveQuality,
  type AudioQuality,
} from "./quality";
import type { Track } from "./types";

export type Repeat = "off" | "all" | "one";
export type Status = "idle" | "loading" | "playing" | "paused" | "error";

export interface StreamQuality {
  /** total bytes of the audio resource (from a 1-byte range probe) */
  bytes: number | null;
  /** estimated bitrate in kbps */
  kbps: number | null;
  /** container/codec reported by the server */
  codec: string | null;
  /** Web Audio context sample rate */
  sampleRate: number | null;
  /** seconds of audio already buffered */
  buffered: number;
}

export const EMPTY_STREAM_QUALITY: StreamQuality = {
  bytes: null,
  kbps: null,
  codec: null,
  sampleRate: null,
  buffered: 0,
};

export const BANDS = 96;
const QUEUE_KEY = "auralis.queue.v1";
const PREFS_KEY = "auralis.prefs.v1";

interface GraphNodes {
  ctx: AudioContext;
  eqs: BiquadFilterNode[];
  preamp: GainNode;
  mono: GainNode;
  compressor: DynamicsCompressorNode;
  analyser: AnalyserNode;
}

const NEUTRAL_COMPRESSOR = { threshold: 0, knee: 0, ratio: 1, attack: 0.003, release: 0.25 };
const NORMALIZE_COMPRESSOR = { threshold: -18, knee: 14, ratio: 3.4, attack: 0.006, release: 0.22 };

interface PlayerValue {
  queue: Track[];
  index: number;
  current: Track | null;
  status: Status;
  error: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: Repeat;
  buffered: number;
  play: (track: Track, list?: Track[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  playAt: (i: number) => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  enqueue: (track: Track) => void;
  removeFromQueue: (i: number) => void;
  clearQueue: () => void;
  /** Live frequency data for the 3D visualiser — stable identity, no re-renders. */
  getBands: () => Float32Array | null;
  getProgress: () => { current: number; duration: number };
  audioReady: boolean;
  /** sound-quality engine */
  quality: AudioQuality;
  setQuality: (patch: Partial<AudioQuality>) => void;
  applyPreset: (presetId: string) => void;
  resetQuality: () => void;
  streamQuality: StreamQuality;
  eqNodes: () => BiquadFilterNode[] | null;
  /** "proxy" = mismo origen (analizador completo) · "redirect" = CDN directo (ideal en serverless) */
  transport: "proxy" | "redirect";
  setTransport: (mode: "proxy" | "redirect") => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer debe usarse dentro de <PlayerProvider>");
  return ctx;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>("off");
  const [buffered, setBuffered] = useState(0);
  const [audioReady, setAudioReady] = useState(false);
  const [quality, setQualityState] = useState<AudioQuality>(DEFAULT_QUALITY);
  const [streamQuality, setStreamQuality] = useState<StreamQuality>(EMPTY_STREAM_QUALITY);
  const nodesRef = useRef<GraphNodes | null>(null);
  const [transport, setTransportState] = useState<"proxy" | "redirect">("proxy");
  const transportRef = useRef<"proxy" | "redirect">("proxy");
  const qualityRef = useRef<AudioQuality>(DEFAULT_QUALITY);
  const probedRef = useRef<string | null>(null);

  /* ---------- web audio graph ---------- */
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const bandsRef = useRef<Float32Array>(new Float32Array(BANDS));
  const graphRef = useRef(false);
  const fellBackRef = useRef(false);
  const reportedRef = useRef<string | null>(null);
  const progressRef = useRef({ current: 0, duration: 0 });

  /* mirrors of the state used inside event handlers (always fresh) */
  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(0);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<Repeat>("off");
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  /** Pushes the quality settings into the live Web Audio graph. */
  const applyQuality = useCallback((next: AudioQuality) => {
    qualityRef.current = next;
    const nodes = nodesRef.current;
    if (!nodes) return;
    const t = nodes.ctx.currentTime;
    next.bands.forEach((gain, i) => {
      const filter = nodes.eqs[i];
      if (!filter) return;
      filter.gain.cancelScheduledValues(t);
      filter.gain.setTargetAtTime(gain, t, 0.02);
    });
    nodes.preamp.gain.cancelScheduledValues(t);
    nodes.preamp.gain.setTargetAtTime(next.gain, t, 0.02);

    // explicit mono downmix (single-channel phone speakers)
    nodes.mono.channelCount = next.mono ? 1 : 2;
    nodes.mono.channelCountMode = next.mono ? "explicit" : "max";

    const comp = next.normalize ? NORMALIZE_COMPRESSOR : NEUTRAL_COMPRESSOR;
    nodes.compressor.threshold.setTargetAtTime(comp.threshold, t, 0.05);
    nodes.compressor.knee.setTargetAtTime(comp.knee, t, 0.05);
    nodes.compressor.ratio.setTargetAtTime(comp.ratio, t, 0.05);
    nodes.compressor.attack.setTargetAtTime(comp.attack, t, 0.02);
    nodes.compressor.release.setTargetAtTime(comp.release, t, 0.05);
  }, []);

  const ensureGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || graphRef.current || typeof window === "undefined") return;
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = ctxRef.current ?? new Ctor();
      ctxRef.current = ctx;

      const source = ctx.createMediaElementSource(audio);

      // 5-band equaliser
      const eqs = EQ_BANDS.map((band) => {
        const filter = ctx.createBiquadFilter();
        filter.type = band.type;
        filter.frequency.value = band.freq;
        if (band.q) filter.Q.value = band.q;
        filter.gain.value = 0;
        return filter;
      });

      const preamp = ctx.createGain();
      preamp.gain.value = 1;

      const mono = ctx.createGain();
      mono.channelCountMode = "max";

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = NEUTRAL_COMPRESSOR.threshold;
      compressor.knee.value = NEUTRAL_COMPRESSOR.knee;
      compressor.ratio.value = NEUTRAL_COMPRESSOR.ratio;
      compressor.attack.value = NEUTRAL_COMPRESSOR.attack;
      compressor.release.value = NEUTRAL_COMPRESSOR.release;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.78;

      // source → EQ → preamp → mono matrix → loudness → analyser → speakers
      source.connect(eqs[0]);
      eqs.forEach((filter, i) => filter.connect(eqs[i + 1] ?? preamp));
      preamp.connect(mono);
      mono.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      nodesRef.current = { ctx, eqs, preamp, mono, compressor, analyser };
      analyserRef.current = analyser;
      freqRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      graphRef.current = true;
      setAudioReady(true);
      setStreamQuality((prev) => ({ ...prev, sampleRate: Math.round(ctx.sampleRate) }));
      applyQuality(qualityRef.current);
    } catch {
      graphRef.current = true; // never retry a failed graph
      setAudioReady(false);
    }
  }, [applyQuality]);

  const eqNodes = useCallback(() => nodesRef.current?.eqs ?? null, []);

  const getBands = useCallback((): Float32Array | null => {
    const analyser = analyserRef.current;
    const freq = freqRef.current;
    const bands = bandsRef.current;
    if (!analyser || !freq) return null;
    analyser.getByteFrequencyData(freq);
    const bins = analyser.frequencyBinCount;
    for (let i = 0; i < BANDS; i++) {
      // logarithmic mapping: dense lows, wide highs
      const lo = Math.floor(Math.pow(i / BANDS, 2.1) * bins);
      const hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / BANDS, 2.1) * bins));
      let sum = 0;
      for (let j = lo; j < hi && j < bins; j++) sum += freq[j];
      bands[i] = sum / (hi - lo) / 255;
    }
    return bands;
  }, []);

  const getProgress = useCallback(
    () => progressRef.current,
    [],
  );

  /* ---------- prefs ---------- */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { volume?: number; muted?: boolean; shuffle?: boolean; repeat?: Repeat };
        if (typeof p.volume === "number") {
          setVolumeState(p.volume);
          if (audioRef.current) audioRef.current.volume = p.volume;
        }
        if (typeof p.muted === "boolean") {
          setMuted(p.muted);
          if (audioRef.current) audioRef.current.muted = p.muted;
        }
        if (typeof p.shuffle === "boolean") setShuffle(p.shuffle);
        if (p.repeat) setRepeat(p.repeat);
      }
      const q = window.localStorage.getItem(QUEUE_KEY);
      if (q) {
        const parsed = JSON.parse(q) as { queue: Track[]; index: number };
        if (Array.isArray(parsed.queue) && parsed.queue.length) {
          setQueue(parsed.queue);
          setIndex(Math.min(Math.max(0, parsed.index ?? 0), parsed.queue.length - 1));
        }
      }
      const storedQuality = loadQuality();
      qualityRef.current = storedQuality;
      setQualityState(storedQuality);
      applyQuality(storedQuality);
    } catch {
      /* ignore */
    }
  }, [applyQuality]);

  /* quality persistence (the first run is the hydration pass, so it is skipped) */
  const qualityHydrated = useRef(false);
  useEffect(() => {
    if (!qualityHydrated.current) {
      qualityHydrated.current = true;
      return;
    }
    saveQuality(quality);
    applyQuality(quality);
  }, [quality, applyQuality]);

  const setQuality = useCallback((patch: Partial<AudioQuality>) => {
    setQualityState((prev) => {
      const next = { ...prev, ...patch };
      qualityRef.current = next;
      return next;
    });
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const next: AudioQuality = {
      presetId: preset.id,
      bands: [...preset.bands],
      gain: preset.gain,
      normalize: preset.normalize,
      mono: preset.mono,
      source: qualityRef.current.source,
    };
    qualityRef.current = next;
    setQualityState(next);
  }, []);

  const resetQuality = useCallback(() => {
    applyPreset("flat");
  }, [applyPreset]);

  /** 1-byte range probe → real size, codec and estimated bitrate of the stream. */
  const probe = useCallback((track: Track) => {
    if (probedRef.current === track.id) return;
    probedRef.current = track.id;
    fetch(streamUrl(track), { headers: { Range: "bytes=0-0" }, cache: "no-store" })
      .then((res) => {
        res.body?.cancel().catch(() => {});
        const range = res.headers.get("content-range");
        const bytes = range ? Number(range.split("/")[1]) || null : null;
        const codec = res.headers.get("content-type");
        const dur = track.duration > 0 ? track.duration : 0;
        const kbps = bytes && dur ? Math.round((bytes * 8) / dur / 1000) : null;
        setStreamQuality((prev) => ({ ...prev, bytes, kbps, codec }));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ volume, muted, shuffle, repeat }),
      );
    } catch {
      /* ignore */
    }
  }, [volume, muted, shuffle, repeat]);

  useEffect(() => {
    if (!queue.length) return;
    try {
      window.localStorage.setItem(QUEUE_KEY, JSON.stringify({ queue: queue.slice(0, 80), index }));
    } catch {
      /* ignore */
    }
  }, [queue, index]);

  /* ---------- transport: proxy vs CDN directo ---------- */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("transport");
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("auralis.transport");
    } catch {
      /* ignore */
    }
    const detected =
      param === "proxy" || param === "redirect"
        ? param
        : stored === "proxy" || stored === "redirect"
          ? stored
          : window.location.hostname.endsWith("netlify.app")
            ? "redirect"
            : "proxy";
    transportRef.current = detected;
    setTransportState(detected);
  }, []);

  const setTransport = useCallback((mode: "proxy" | "redirect") => {
    transportRef.current = mode;
    setTransportState(mode);
    try {
      window.localStorage.setItem("auralis.transport", mode);
    } catch {
      /* ignore */
    }
  }, []);

  /* ---------- reporting ---------- */
  const reportPlay = useCallback((track: Track, seconds: number) => {
    try {
      const profile = loadProfile();
      void postSocial({
        action: "play",
        userId: profile.id,
        trackId: track.id,
        seconds,
        track: trackMeta(track),
      }).catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  /* ---------- transport ---------- */
  const start = useCallback(
    (track: Track, list: Track[], startIndex: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      fellBackRef.current = false;
      reportedRef.current = null;
      setQueue(list);
      setIndex(startIndex);
      setStatus("loading");
      setError(null);
      setBuffered(0);
      setDuration(track.duration || 0);
      setCurrentTime(0);
      progressRef.current = { current: 0, duration: track.duration || 0 };
      audio.src =
        transportRef.current === "redirect" ? streamUrl(track, "redirect") : streamUrl(track);
      audio.load();
      ensureGraph();
      setStreamQuality({
        ...EMPTY_STREAM_QUALITY,
        sampleRate: ctxRef.current ? Math.round(ctxRef.current.sampleRate) : null,
      });
      probe(track);
      void ctxRef.current?.resume().catch(() => {});
      const promise = audio.play();
      if (promise) {
        promise
          .then(() => setStatus("playing"))
          .catch((err: unknown) => {
            const name = err instanceof Error ? err.name : "";
            if (name === "AbortError") return;
            if (!fellBackRef.current) {
              fellBackRef.current = true;
              audio.src = streamUrl(track, "redirect");
              audio.load();
              audio
                .play()
                .then(() => setStatus("playing"))
                .catch(() => {
                  setStatus("error");
                  setError("No pudimos abrir este stream. Prueba con otra pista.");
                });
            } else {
              setStatus("error");
              setError("No pudimos abrir este stream. Prueba con otra pista.");
            }
          });
      }

      if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: track.artist,
            album: track.album || track.genre || "AURALIS",
            artwork: track.artwork
              ? [{ src: track.artwork, sizes: "480x480", type: "image/jpeg" }]
              : [],
          });
          navigator.mediaSession.playbackState = "playing";
        } catch {
          /* ignore */
        }
      }
    },
    [ensureGraph, probe],
  );

  const play = useCallback(
    (track: Track, list?: Track[]) => {
      if (list && list.length) {
        const found = list.findIndex((t) => t.id === track.id);
        queueRef.current = list;
        indexRef.current = found >= 0 ? found : 0;
        start(track, list, found >= 0 ? found : 0);
        return;
      }
      const prev = queueRef.current;
      const nextQueue = prev.some((t) => t.id === track.id) ? prev : [...prev, track];
      const idx = Math.max(0, nextQueue.findIndex((t) => t.id === track.id));
      queueRef.current = nextQueue;
      indexRef.current = idx;
      start(track, nextQueue, idx);
    },
    [start],
  );

  const playAt = useCallback(
    (i: number) => {
      const list = queueRef.current;
      if (i < 0 || i >= list.length) return;
      start(list[i], list, i);
    },
    [start],
  );

  const advance = useCallback(
    (auto: boolean) => {
      const list = queueRef.current;
      if (!list.length) return;
      const currentIdx = indexRef.current;
      if (shuffleRef.current && list.length > 1) {
        let nextIdx = currentIdx;
        let guard = 0;
        while (nextIdx === currentIdx && guard < 12) {
          nextIdx = Math.floor(Math.random() * list.length);
          guard++;
        }
        start(list[nextIdx], list, nextIdx);
        return;
      }
      const nextIdx = currentIdx + 1;
      if (nextIdx >= list.length) {
        if (repeatRef.current === "all" || !auto) {
          start(list[0], list, 0);
        } else {
          setStatus("paused");
        }
        return;
      }
      start(list[nextIdx], list, nextIdx);
    },
    [start],
  );

  const next = useCallback(() => advance(false), [advance]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    const list = queueRef.current;
    if (!audio || !list.length) return;
    if (audio.currentTime > 3.5) {
      audio.currentTime = 0;
      return;
    }
    const idx = indexRef.current - 1;
    if (idx < 0) {
      audio.currentTime = 0;
      return;
    }
    start(list[idx], list, idx);
  }, [start]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    ensureGraph();
    if (!audio.src) {
      const list = queueRef.current;
      if (list.length) start(list[indexRef.current] ?? list[0], list, indexRef.current);
      return;
    }
    if (audio.paused) {
      void ctxRef.current?.resume().catch(() => {});
      audio
        .play()
        .then(() => setStatus("playing"))
        .catch(() => setStatus("error"));
    } else {
      audio.pause();
      setStatus("paused");
    }
  }, [ensureGraph, start]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds;
    audio.currentTime = Math.max(0, Math.min(max, seconds));
    setCurrentTime(audio.currentTime);
    progressRef.current = { ...progressRef.current, current: audio.currentTime };
  }, []);

  const setVolume = useCallback((v: number) => {
    const value = Math.max(0, Math.min(1, v));
    setVolumeState(value);
    if (audioRef.current) {
      audioRef.current.volume = value;
      audioRef.current.muted = value === 0;
    }
    setMuted(value === 0);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const nextMuted = !m;
      if (audioRef.current) audioRef.current.muted = nextMuted;
      return nextMuted;
    });
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    [],
  );

  const enqueue = useCallback((track: Track) => {
    setQueue((prev) => {
      const insertAt = Math.min(prev.length, indexRef.current + 1);
      const copy = [...prev];
      copy.splice(insertAt, 0, track);
      return copy;
    });
  }, []);

  const removeFromQueue = useCallback((i: number) => {
    const prev = queueRef.current;
    if (i < 0 || i >= prev.length) return;
    const copy = prev.filter((_, idx) => idx !== i);
    const cur = indexRef.current;
    let nextIndex = cur;
    if (i < cur) nextIndex = cur - 1;
    else if (i === cur && copy.length) nextIndex = Math.min(cur, copy.length - 1);
    queueRef.current = copy;
    indexRef.current = nextIndex;
    setQueue(copy);
    setIndex(nextIndex);
  }, []);

  const clearQueue = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setQueue([]);
    setIndex(0);
    setStatus("idle");
    setCurrentTime(0);
    setDuration(0);
  }, []);

  /* ---------- element events ---------- */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      progressRef.current = { current: audio.currentTime, duration: dur };
      setCurrentTime(audio.currentTime);
      setBuffered(
        audio.buffered.length ? audio.buffered.end(audio.buffered.length - 1) : 0,
      );
      const track = queueRef.current[indexRef.current];
      if (track && audio.currentTime > 20 && reportedRef.current !== track.id) {
        reportedRef.current = track.id;
        reportPlay(track, Math.round(audio.currentTime));
      }
    };
    const onMeta = () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      const track = queueRef.current[indexRef.current];
      const final = dur > 1 ? dur : (track?.duration ?? 0);
      setDuration(final);
      progressRef.current = { current: audio.currentTime, duration: final };
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.setPositionState({
            duration: final || 0,
            position: Math.min(audio.currentTime, final || 0),
            playbackRate: 1,
          });
        } catch {
          /* ignore */
        }
      }
    };
    const onEnd = () => {
      const track = queueRef.current[indexRef.current];
      if (track) reportPlay(track, Math.round(audio.duration || track.duration || 0));
      if (repeatRef.current === "one") {
        audio.currentTime = 0;
        void audio.play().catch(() => setStatus("error"));
        return;
      }
      advance(true);
    };
    const onWaiting = () => setStatus((s) => (s === "error" ? s : "loading"));
    const onPlaying = () => {
      setStatus("playing");
      setError(null);
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.playbackState = "playing";
        } catch {
          /* ignore */
        }
      }
    };
    const onPause = () => {
      setStatus((s) => (s === "loading" || s === "error" ? s : "paused"));
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.playbackState = "paused";
        } catch {
          /* ignore */
        }
      }
    };
    const onError = () => {
      const track = queueRef.current[indexRef.current];
      if (!track) return;
      if (!fellBackRef.current) {
        fellBackRef.current = true;
        transportRef.current = "redirect";
        setTransportState("redirect");
        audio.src = streamUrl(track, "redirect");
        audio.load();
        void audio.play().then(() => setStatus("playing")).catch(() => {
          setStatus("error");
          setError("Stream interrumpido. Salta a la siguiente pista.");
        });
        return;
      }
      setStatus("error");
      setError("Stream interrumpido. Salta a la siguiente pista.");
    };

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
    };
  }, [advance, duration, reportPlay]);

  /* ---------- media session ---------- */
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.setActionHandler("play", () => toggle());
      ms.setActionHandler("pause", () => toggle());
      ms.setActionHandler("previoustrack", () => prev());
      ms.setActionHandler("nexttrack", () => next());
      ms.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") seek(details.seekTime);
      });
    } catch {
      /* ignore */
    }
    return () => {
      try {
        ms.setActionHandler("play", null);
        ms.setActionHandler("pause", null);
        ms.setActionHandler("previoustrack", null);
        ms.setActionHandler("nexttrack", null);
        ms.setActionHandler("seekto", null);
      } catch {
        /* ignore */
      }
    };
  }, [next, prev, seek, toggle]);

  const current = queue.length ? (queue[Math.min(index, queue.length - 1)] ?? null) : null;

  const value = useMemo<PlayerValue>(
    () => ({
      queue,
      index,
      current,
      status,
      error,
      currentTime,
      duration: duration || current?.duration || 0,
      volume,
      muted,
      shuffle,
      repeat,
      buffered,
      play,
      toggle,
      next,
      prev,
      playAt,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      enqueue,
      removeFromQueue,
      clearQueue,
      getBands,
      getProgress,
      audioReady,
      quality,
      setQuality,
      applyPreset,
      resetQuality,
      streamQuality: { ...streamQuality, buffered },
      eqNodes,
      transport,
      setTransport,
    }),
    [
      queue, index, current, status, error, currentTime, duration, volume, muted,
      shuffle, repeat, buffered, play, toggle, next, prev, playAt, seek, setVolume,
      toggleMute, toggleShuffle, cycleRepeat, enqueue, removeFromQueue, clearQueue,
      getBands, getProgress, audioReady, quality, setQuality, applyPreset, resetQuality,
      streamQuality, eqNodes, transport, setTransport,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* same-origin proxied stream => the Web Audio analyser can read it */}
      <audio ref={audioRef} className="hidden" preload="auto" playsInline />
    </PlayerContext.Provider>
  );
}
