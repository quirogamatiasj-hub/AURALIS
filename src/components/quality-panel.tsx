"use client";

import { useEffect, useRef } from "react";
import { formatTime } from "@/lib/format";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import { EQ_BANDS, PRESETS, type AudioQuality } from "@/lib/quality";
import type { Source } from "@/lib/types";
import { CloseIcon, FaderIcon } from "./icons";
import { Waveform } from "./waveform";

function grade(kbps: number | null) {
  if (!kbps) return { label: "—", tone: "text-muted" };
  if (kbps >= 320) return { label: "maestra", tone: "text-mint" };
  if (kbps >= 250) return { label: "alta", tone: "text-mint" };
  if (kbps >= 160) return { label: "muy buena", tone: "text-amber" };
  if (kbps >= 96) return { label: "buena", tone: "text-amber" };
  if (kbps >= 64) return { label: "estándar", tone: "text-bone" };
  return { label: "baja", tone: "text-rose" };
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 rounded-xl border border-line/80 bg-ink/45 px-3.5 py-3 text-left transition-colors duration-200 hover:border-ember/45"
    >
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${
          checked ? "bg-ember" : "bg-line"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-bone transition-transform duration-300 ${
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-bone">{label}</span>
        <span className="block truncate font-mono text-[10.5px] text-muted">{hint}</span>
      </span>
    </button>
  );
}

function EqCurve({
  quality,
  nodes,
}: {
  quality: AudioQuality;
  nodes: BiquadFilterNode[] | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.max(1, Math.floor(rect.height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const N = 200;
    const freqs = new Float32Array(N);
    const total = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      freqs[i] = 20 * Math.pow(1000, i / (N - 1)); // 20 Hz → 20 kHz (log)
    }

    if (nodes && nodes.length === EQ_BANDS.length) {
      for (const filter of nodes) {
        const mag = new Float32Array(N);
        const phase = new Float32Array(N);
        filter.getFrequencyResponse(freqs, mag, phase);
        for (let i = 0; i < N; i++) {
          total[i] += 20 * Math.log10(Math.max(mag[i], 1e-6));
        }
      }
    } else {
      // no live graph yet: smooth interpolation through the five band points
      for (let i = 0; i < N; i++) {
        const f = freqs[i];
        let sum = 0;
        let weightSum = 0;
        EQ_BANDS.forEach((band, index) => {
          const distance = Math.abs(Math.log10(f / band.freq));
          const weight = Math.exp(-Math.pow(distance / 0.42, 2));
          sum += quality.bands[index] * weight;
          weightSum += weight;
        });
        total[i] = weightSum ? sum / weightSum : 0;
      }
    }

    const dbRange = 15;
    const y = (db: number) => h / 2 - (db / dbRange) * (h / 2 - 6);

    // grid
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    [-12, -6, 0, 6, 12].forEach((db) => {
      ctx.beginPath();
      ctx.moveTo(0, y(db));
      ctx.lineTo(w, y(db));
      ctx.stroke();
    });
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(0, y(0));
    ctx.lineTo(w, y(0));
    ctx.stroke();

    // curve
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    gradient.addColorStop(0, "#ff5a2c");
    gradient.addColorStop(0.5, "#ffc24b");
    gradient.addColorStop(1, "#57e6c2");
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * w;
      const yy = y(Math.max(-dbRange, Math.min(dbRange, total[i])));
      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,90,44,0.10)";
    ctx.fill();

    // band markers
    ctx.fillStyle = "rgba(244,240,232,0.5)";
    ctx.font = "9px ui-monospace, monospace";
    EQ_BANDS.forEach((band, index) => {
      const x = (Math.log10(band.freq / 20) / Math.log10(1000)) * w;
      ctx.fillRect(x - 0.5, h - 6, 1, 6);
      ctx.fillText(band.label, Math.min(w - 34, Math.max(2, x - 14)), h - 9);
      const dotY = y(Math.max(-dbRange, Math.min(dbRange, quality.bands[index])));
      ctx.beginPath();
      ctx.arc(x, dotY, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffc24b";
      ctx.fill();
      ctx.fillStyle = "rgba(244,240,232,0.5)";
    });
  }, [quality, nodes]);

  return (
    <canvas
      ref={canvasRef}
      className="h-28 w-full rounded-xl border border-line/70 bg-ink/60"
      aria-label="Curva del ecualizador"
      role="img"
    />
  );
}

export function QualityPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    quality,
    setQuality,
    applyPreset,
    resetQuality,
    streamQuality,
    eqNodes,
    audioReady,
    current,
    status,
    getBands,
    duration,
    buffered,
    transport,
    setTransport,
  } = usePlayer();
  const { account, notify } = useStore();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const g = grade(streamQuality.kbps);
  const nodes = eqNodes();
  const codec = (streamQuality.codec || "").replace("audio/", "").toUpperCase() || "—";
  const bufferPct = duration > 0 ? Math.min(100, Math.round((buffered / duration) * 100)) : 0;
  const preampDb = (20 * Math.log10(quality.gain)).toFixed(1);

  return (
    <div className="fixed inset-0 z-[72] flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Cerrar calidad de sonido"
        onClick={onClose}
        className="absolute inset-0 bg-ink/85 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Calidad de sonido"
        className="panel relative max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
        style={{ animation: "rise 0.45s cubic-bezier(0.16,1,0.3,1) both" }}
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-ember/40 bg-ember/10 text-ember">
            <FaderIcon width={20} height={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-extrabold leading-tight text-bone">
              Calidad de sonido
            </h2>
            <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
              cadena: fuente → eq 5 bandas → preamp → {quality.mono ? "mono" : "estéreo"} →{" "}
              {quality.normalize ? "normalizador" : "directo"} → analizador
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
            aria-label="Cerrar"
          >
            <CloseIcon width={15} height={15} />
          </button>
        </div>

        {/* live stream readout */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "tasa de bits", value: streamQuality.kbps ? `${streamQuality.kbps} kbps` : "—", tone: g.tone },
            { label: "calidad", value: g.label, tone: g.tone },
            { label: "códec", value: codec, tone: "text-bone" },
            {
              label: "muestreo",
              value: streamQuality.sampleRate ? `${(streamQuality.sampleRate / 1000).toFixed(1)} kHz` : "—",
              tone: "text-bone",
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-line/80 bg-ink/50 px-3 py-2.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                {item.label}
              </p>
              <p className={`mt-1 font-display text-[15px] font-bold ${item.tone}`}>{item.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line/70 bg-ink/40 px-3 py-2.5 font-mono text-[10.5px] text-muted">
          <span>
            fuente:{" "}
            <span className="text-bone">
              {current ? (current.source === "audius" ? "Audius · pista completa" : "Deezer · preview") : "sin pista"}
            </span>
          </span>
          <span>
            tamaño: <span className="text-bone">
              {streamQuality.bytes ? `${(streamQuality.bytes / 1_048_576).toFixed(1)} MB` : "—"}
            </span>
          </span>
          <span>
            búfer: <span className="text-bone">{bufferPct}% · {formatTime(buffered)}</span>
          </span>
          <span>
            motor: <span className={audioReady ? "text-mint" : "text-amber"}>
              {audioReady ? "Web Audio activo" : "en espera del primer play"}
            </span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            transporte:
            {(["proxy", "redirect"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTransport(mode)}
                aria-pressed={transport === mode}
                className={`rounded-md border px-2 py-0.5 transition-colors ${
                  transport === mode
                    ? "border-mint/60 bg-mint/15 text-mint"
                    : "border-line text-muted hover:text-bone"
                }`}
              >
                {mode === "proxy" ? "proxy" : "cdn"}
              </button>
            ))}
          </span>
        </div>
        <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted/80">
          {transport === "proxy"
            ? "proxy: el audio pasa por tu servidor — el analizador 3D lee el espectro completo."
            : "cdn: el navegador descarga directo del CDN (recomendado en Netlify/serverless); si el CDN envía CORS, el visualizador sigue leyendo el espectro."}
        </p>

        <Waveform
          getBands={getBands}
          playing={status === "playing"}
          className="mt-3 h-8 w-full rounded-xl border border-line/70 bg-ink/40"
          bars={64}
          mirrored={false}
        />

        {/* presets */}
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
          preajustes
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((preset) => {
            const active = quality.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyPreset(preset.id);
                  notify(`Preajuste ${preset.name}`, "info");
                }}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                  active
                    ? "border-ember/70 bg-ember/12"
                    : "border-line/80 bg-ink/45 hover:border-ember/40"
                }`}
              >
                <span className={`block text-[13px] font-bold ${active ? "text-ember" : "text-bone"}`}>
                  {preset.name}
                </span>
                <span className="mt-0.5 block font-mono text-[10px] leading-snug text-muted">
                  {preset.hint}
                </span>
              </button>
            );
          })}
        </div>

        {/* eq */}
        <div className="mt-6 flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
            ecualizador · curva {audioReady ? "en vivo" : "estimada"}
          </p>
          <button
            type="button"
            onClick={() => {
              resetQuality();
              notify("Ecualizador reiniciado", "info");
            }}
            className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-ember"
          >
            reiniciar
          </button>
        </div>
        <div className="mt-3">
          <EqCurve quality={quality} nodes={nodes} />
        </div>
        <div className="mt-3 space-y-2.5">
          {EQ_BANDS.map((band, i) => (
            <div key={band.freq} className="flex items-center gap-3">
              <span className="w-14 shrink-0 font-mono text-[10.5px] text-muted">{band.label}</span>
              <input
                type="range"
                className="slider flex-1"
                min={-12}
                max={12}
                step={0.5}
                value={quality.bands[i] ?? 0}
                onChange={(event) =>
                  setQuality({
                    presetId: "custom",
                    bands: quality.bands.map((b, j) => (j === i ? Number(event.target.value) : b)),
                  })
                }
                aria-label={`Ganancia de ${band.label}`}
                style={{ ["--fill" as string]: `${((quality.bands[i] ?? 0) + 12) / 24 * 100}%` }}
              />
              <span className="w-14 shrink-0 text-right font-mono text-[11px] text-bone tabular-nums">
                {(quality.bands[i] ?? 0) > 0 ? "+" : ""}
                {(quality.bands[i] ?? 0).toFixed(1)} dB
              </span>
            </div>
          ))}
        </div>

        {/* preamp */}
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-line/80 bg-ink/45 px-3.5 py-3">
          <span className="w-20 shrink-0 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            preamp
          </span>
          <input
            type="range"
            className="slider flex-1"
            min={0.5}
            max={1.6}
            step={0.01}
            value={quality.gain}
            onChange={(event) =>
              setQuality({ presetId: "custom", gain: Number(event.target.value) })
            }
            aria-label="Ganancia de preamplificador"
            style={{ ["--fill" as string]: `${((quality.gain - 0.5) / 1.1) * 100}%` }}
          />
          <span className="w-16 shrink-0 text-right font-mono text-[11px] text-bone tabular-nums">
            {Number(preampDb) > 0 ? "+" : ""}
            {preampDb} dB
          </span>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Toggle
            checked={quality.normalize}
            onChange={(next) => setQuality({ presetId: "custom", normalize: next })}
            label="Normalizador de volumen"
            hint="Compresor dinámico: iguala pistas flojas y fuertes"
          />
          <Toggle
            checked={quality.mono}
            onChange={(next) => setQuality({ presetId: "custom", mono: next })}
            label="Mono"
            hint="Mezcla a un canal, útil con un solo altavoz"
          />
        </div>

        {/* source preference */}
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
          fuente preferida
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              { id: "auto", label: "Auto", hint: "Audius con respaldo" },
              { id: "audius", label: "Audius", hint: "pistas completas" },
              { id: "deezer", label: "Deezer", hint: "previews 30 s" },
            ] as { id: AudioQuality["source"]; label: string; hint: string }[]
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setQuality({ source: option.id })}
              aria-pressed={quality.source === option.id}
              className={`rounded-xl border px-3 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                quality.source === option.id
                  ? "border-mint/60 bg-mint/10"
                  : "border-line/80 bg-ink/45 hover:border-mint/40"
              }`}
            >
              <span
                className={`block text-[13px] font-bold ${
                  quality.source === option.id ? "text-mint" : "text-bone"
                }`}
              >
                {option.label}
              </span>
              <span className="mt-0.5 block font-mono text-[9.5px] text-muted">{option.hint}</span>
            </button>
          ))}
        </div>

        <p className="mt-5 border-t border-line/70 pt-4 font-mono text-[10.5px] leading-relaxed text-muted">
          {account
            ? `Preajuste “${
                PRESETS.find((p) => p.id === quality.presetId)?.name ?? "personalizado"
              }” sincronizado con tu cuenta (${account.provider}).`
            : "Los ajustes se guardan en este dispositivo. Inicia sesión con Google o Apple para llevarlos a tu cuenta."}
        </p>
      </div>
    </div>
  );
}
