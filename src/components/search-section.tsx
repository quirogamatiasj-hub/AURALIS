"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCatalog } from "@/lib/api";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Source, Track } from "@/lib/types";
import { BoltIcon, CloseIcon, PlayIcon, SearchIcon } from "./icons";
import { Reveal } from "./motion";
import { TrackRow } from "./track-card";

const SUGGESTIONS = ["techno nocturno", "lofi", "reggaeton", "ambient", "house", "guitarra", "synthwave", "jazz"];
const RECENT_KEY = "auralis.recent.v1";

export function SearchSection() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [source, setSource] = useState<Source>("audius");
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const { play } = usePlayer();
  const { notify } = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(RECENT_KEY);
      if (stored) setRecent(JSON.parse(stored) as string[]);
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q");
      if (q) {
        setQuery(q);
        setDebounced(q);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 420);
    return () => window.clearTimeout(id);
  }, [query]);

  const run = useCallback(async (q: string, src: Source) => {
    if (!q) {
      setResults([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getCatalog({ q, source: src, limit: 28 });
      setResults(data.tracks);
      if (!data.tracks.length) setError("Nada coincide con esa búsqueda. Prueba otra palabra.");
      if (data.source !== src) notify("Recurrimos al catálogo alternativo", "info");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de búsqueda");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void run(debounced, source);
    if (debounced) {
      setRecent((prev) => {
        const next = [debounced, ...prev.filter((p) => p !== debounced)].slice(0, 6);
        try {
          window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, source]);

  return (
    <section id="buscar" className="relative border-y border-line/70 bg-graphite/40">
      <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
          {/* sticky control column */}
          <div className="lg:sticky lg:top-[104px] lg:self-start">
            <Reveal>
              <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-mint">
                03 — buscador
              </p>
              <h2 className="mt-3 font-display text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
                Pide lo que
                <br />
                quieras oír
              </h2>
            </Reveal>

            <Reveal delay={100} className="mt-7">
              <div className="group relative flex items-center gap-3 rounded-2xl border border-line bg-panel/70 px-4 py-3.5 transition-colors duration-300 focus-within:border-mint/70">
                <SearchIcon width={19} height={19} className="shrink-0 text-muted" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Artista, tema, género o mood…"
                  aria-label="Buscar música"
                  className="w-full bg-transparent text-[15px] text-bone outline-none placeholder:text-muted/70"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
                    aria-label="Limpiar búsqueda"
                  >
                    <CloseIcon width={13} height={13} />
                  </button>
                )}
              </div>
            </Reveal>

            <Reveal delay={150} className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                fuente
              </span>
              {(["audius", "deezer"] as Source[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSource(item)}
                  aria-pressed={source === item}
                  className={`rounded-full border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-all duration-200 ${
                    source === item
                      ? item === "audius"
                        ? "border-mint/70 bg-mint/15 text-mint"
                        : "border-amber/70 bg-amber/15 text-amber"
                      : "border-line text-muted hover:text-bone"
                  }`}
                >
                  {item === "audius" ? "audius · full" : "deezer · 30s"}
                </button>
              ))}
            </Reveal>

            <Reveal delay={200} className="mt-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                sugerencias
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQuery(item)}
                    className="rounded-full border border-line bg-ink/50 px-3.5 py-1.5 text-[12.5px] text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-mint/60 hover:text-bone"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </Reveal>

            {recent.length > 0 && (
              <Reveal delay={240} className="mt-7">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                    recientes
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRecent([]);
                      try {
                        window.localStorage.removeItem(RECENT_KEY);
                      } catch {
                        /* ignore */
                      }
                    }}
                    className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70 transition-colors hover:text-rose"
                  >
                    limpiar
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {recent.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setQuery(item)}
                      className="rounded-lg border border-line/70 bg-panel/40 px-3 py-1.5 font-mono text-[11px] text-muted transition-colors hover:border-ember/50 hover:text-bone"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </Reveal>
            )}

            <Reveal delay={280} className="mt-8 rounded-2xl border border-line/80 bg-ink/50 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                estado de la señal
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-bone/85">
                {loading
                  ? "Consultando el catálogo remoto…"
                  : error
                    ? error
                    : results.length
                      ? `${results.length} pistas listas. Pulsa cualquiera para cargarla en la consola.`
                      : "Escribe para consultar Audius y Deezer en tiempo real."}
              </p>
              {results.length > 0 && !loading && (
                <button
                  type="button"
                  onClick={() => {
                    play(results[0], results);
                    notify("Resultados cargados en la consola", "ok");
                  }}
                  className="mt-4 flex items-center gap-2 rounded-full bg-mint px-4 py-2.5 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-bone"
                >
                  <PlayIcon width={14} height={14} />
                  Sonar resultados
                </button>
              )}
            </Reveal>
          </div>

          {/* results */}
          <div ref={listRef} className="min-h-[420px]">
            <div className="flex items-center justify-between border-b border-line/70 pb-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-muted">
                {debounced ? `resultados · “${debounced}”` : "resultados"}
              </p>
              <p className="font-mono text-[10px] text-muted">{results.length}</p>
            </div>

            {loading && (
              <div className="mt-4 space-y-2">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-line/50 bg-panel/30 px-3 py-2.5"
                    style={{ animation: `blip 1.4s ${i * 0.08}s ease-in-out infinite` }}
                  >
                    <span className="h-12 w-12 rounded-lg bg-line/70" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-2/5 rounded bg-line/70" />
                      <span className="block h-2.5 w-1/4 rounded bg-line/50" />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {!loading && results.length === 0 && (
              <div className="mt-14 grid place-items-center text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full border border-line bg-panel/50 text-muted">
                  {error ? <BoltIcon width={22} height={22} /> : <SearchIcon width={22} height={22} />}
                </span>
                <p className="mt-5 font-display text-xl font-bold text-bone">
                  {error ? "Sin señal para esa búsqueda" : "El silencio también es una opción"}
                </p>
                <p className="mt-2 max-w-sm text-[13.5px] text-muted">
                  {error ??
                    "Escribe el nombre de un artista, un género o un estado de ánimo y trae la música a la consola."}
                </p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="mt-3 space-y-1">
                {results.map((track, i) => (
                  <Reveal key={track.id} delay={Math.min(i, 10) * 40}>
                    <TrackRow track={track} index={i} list={results} meta={track.album} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
