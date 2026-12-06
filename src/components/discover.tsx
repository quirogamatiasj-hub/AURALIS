"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCatalog } from "@/lib/api";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import { GENRES, type Source, type Track } from "@/lib/types";
import { BoltIcon, PlayIcon, ShuffleIcon } from "./icons";
import { Reveal } from "./motion";
import { TrackCard } from "./track-card";

const PAGE = 12;

export function Discover({ initialTracks }: { initialTracks: Track[] }) {
  const [genre, setGenre] = useState<string>("Todo");
  const [source, setSource] = useState<Source>("audius");
  const [tracks, setTracks] = useState<Track[]>(initialTracks);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const { play, toggleShuffle, shuffle, quality } = usePlayer();
  const { notify } = useStore();
  const chipsRef = useRef<HTMLDivElement | null>(null);

  const lastPref = useRef(quality.source);
  useEffect(() => {
    if (quality.source !== "auto" && quality.source !== lastPref.current) {
      lastPref.current = quality.source;
      setSource(quality.source);
    }
  }, [quality.source]);

  const load = useCallback(
    async (nextGenre: string, nextSource: Source) => {
      setLoading(true);
      setError(null);
      try {
        const result = await getCatalog({
          genre: nextGenre,
          source: nextSource,
          limit: 30,
        });
        setTracks(result.tracks);
        if (!result.tracks.length) setError("Sin resultados para este filtro.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "No pudimos cargar el catálogo");
      } finally {
        setLoading(false);
        setVisible(PAGE);
      }
    },
    [],
  );

  const isInitial = genre === "Todo" && source === "audius";
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void load(genre, source);
  }, [genre, source, load]);

  const scrollChips = (dir: number) => {
    chipsRef.current?.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  return (
    <section id="descubrir" className="relative mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Reveal>
            <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-ember">
              02 — descubrir
            </p>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
              Tendencias en la
              <br />
              <span className="shimmer-text">red abierta</span>
            </h2>
          </Reveal>
          <Reveal delay={140}>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted">
              Catálogo vivo servido por la API pública de Audius (pistas completas de artistas
              independientes) y por Deezer (previews oficiales del chart). Filtra por género y
              lanza la cola con un toque.
            </p>
          </Reveal>
        </div>

        <Reveal delay={180} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!tracks.length) return;
              play(tracks[0], tracks);
              notify("Reproduciendo la selección completa", "ok");
            }}
            className="flex items-center gap-2 rounded-full bg-bone px-5 py-3 font-display text-[12px] font-bold uppercase tracking-[0.12em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber active:translate-y-0"
          >
            <PlayIcon width={15} height={15} />
            Reproducir todo
          </button>
          <button
            type="button"
            onClick={() => {
              if (!tracks.length) return;
              if (!shuffle) toggleShuffle();
              const random = tracks[Math.floor(Math.random() * tracks.length)];
              play(random, tracks);
              notify("Aleatorio activado", "info");
            }}
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-panel/60 text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 hover:text-bone"
            aria-label="Modo aleatorio"
          >
            <ShuffleIcon width={17} height={17} />
          </button>
        </Reveal>
      </div>

      {/* filters */}
      <div className="mt-9 flex items-center gap-3">
        <div
          ref={chipsRef}
          className="flex flex-1 items-center gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {GENRES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setGenre(item)}
              aria-pressed={genre === item}
              className={`shrink-0 rounded-full border px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em] transition-all duration-200 hover:-translate-y-0.5 ${
                genre === item
                  ? "border-ember bg-ember text-ink"
                  : "border-line bg-panel/50 text-muted hover:border-ember/50 hover:text-bone"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="hidden shrink-0 items-center gap-1 rounded-full border border-line bg-panel/60 p-1 sm:flex">
          {(["audius", "deezer"] as Source[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSource(item)}
              aria-pressed={source === item}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors duration-200 ${
                source === item ? "bg-bone text-ink" : "text-muted hover:text-bone"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="hidden shrink-0 gap-1 lg:flex">
          <button
            type="button"
            onClick={() => scrollChips(-1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
            aria-label="Desplazar géneros a la izquierda"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => scrollChips(1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
            aria-label="Desplazar géneros a la derecha"
          >
            →
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-6 flex items-center gap-2 rounded-xl border border-rose/40 bg-rose/10 px-4 py-3 text-[13px] text-rose">
          <BoltIcon width={16} height={16} /> {error}
        </p>
      )}

      <div className="relative mt-8">
        {loading && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-ink/60 backdrop-blur-[2px]">
            <span className="flex items-center gap-3 rounded-full border border-line bg-panel px-5 py-3 font-mono text-[11px] uppercase tracking-[0.2em] text-amber">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber border-t-transparent" />
              sintonizando…
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tracks.slice(0, visible).map((track, i) => (
            <Reveal key={track.id} delay={Math.min(i, 8) * 55}>
              <TrackCard track={track} index={i} list={tracks} />
            </Reveal>
          ))}
        </div>
      </div>

      {visible < tracks.length && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE)}
            className="group flex items-center gap-3 rounded-full border border-line bg-panel/60 px-6 py-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 hover:text-bone"
          >
            Cargar más pistas
            <span className="text-ember transition-transform duration-300 group-hover:translate-y-0.5">
              ↓
            </span>
            <span className="text-muted/70">
              {tracks.length - visible} restantes{isInitial ? " · chart global" : ""}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
