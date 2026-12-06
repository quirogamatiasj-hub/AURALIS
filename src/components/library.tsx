"use client";

import { useCallback, useEffect, useState } from "react";
import { getLibrary } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { BookmarkIcon, HeartIcon, PlayIcon, QueueIcon } from "./icons";
import { Reveal } from "./motion";
import { TrackRow } from "./track-card";

type Shelf = "like" | "save" | "history";

const SHELVES: { id: Shelf; label: string; icon: typeof HeartIcon; hint: string }[] = [
  { id: "like", label: "Me gusta", icon: HeartIcon, hint: "Todo lo que marcaste con corazón" },
  { id: "save", label: "Guardados", icon: BookmarkIcon, hint: "Tu colección para volver después" },
  { id: "history", label: "Historial", icon: QueueIcon, hint: "Lo que sonó en tu consola" },
];

export function Library() {
  const [shelf, setShelf] = useState<Shelf>("like");
  const [tracks, setTracks] = useState<Record<Shelf, Track[]>>({
    like: [],
    save: [],
    history: [],
  });
  const [loading, setLoading] = useState(true);
  const { identity } = useStore();
  const { play, queue, current } = usePlayer();

  const load = useCallback(
    async (kind: Shelf) => {
      if (!identity.id) return;
      setLoading(true);
      try {
        const list = await getLibrary(identity.id, kind);
        setTracks((prev) => ({ ...prev, [kind]: list }));
      } catch {
        setTracks((prev) => ({ ...prev, [kind]: [] }));
      } finally {
        setLoading(false);
      }
    },
    [identity.id],
  );

  useEffect(() => {
    void load(shelf);
  }, [shelf, load]);

  useEffect(() => {
    const onFocus = () => void load(shelf);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [shelf, load]);

  const list = tracks[shelf];
  const totalSeconds = list.reduce((acc, t) => acc + (t.duration || 0), 0);

  return (
    <section id="biblioteca" className="relative mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Reveal>
            <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-mint">
              06 — biblioteca
            </p>
          </Reveal>
          <Reveal delay={70}>
            <h2 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
              Tu colección,
              <br />
              guardada en la base de datos
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted">
              Oyente: <span className="font-semibold text-bone">{identity.nickname || "—"}</span>.
              Cada me gusta, guardado, valoración y reproducción queda asociado a tu ID local en
              PostgreSQL.
            </p>
          </Reveal>
        </div>
        <Reveal delay={150}>
          <button
            type="button"
            onClick={() => void load(shelf)}
            className="rounded-full border border-line bg-panel/60 px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-mint/50 hover:text-bone"
          >
            Sincronizar
          </button>
        </Reveal>
      </div>

      <div className="mt-9 grid gap-3 sm:grid-cols-3">
        {SHELVES.map((item, i) => {
          const Icon = item.icon;
          const active = shelf === item.id;
          return (
            <Reveal key={item.id} delay={i * 70}>
              <button
                type="button"
                onClick={() => setShelf(item.id)}
                aria-pressed={active}
                className={`group flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-1 ${
                  active
                    ? "border-mint/60 bg-mint/[0.08] shadow-[0_20px_60px_-32px_rgba(87,230,194,0.8)]"
                    : "border-line bg-panel/40 hover:border-line hover:bg-panel/70"
                }`}
              >
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors ${
                    active ? "border-mint/50 bg-mint/15 text-mint" : "border-line bg-ink/60 text-muted"
                  }`}
                >
                  <Icon width={18} height={18} filled={active && item.id !== "history"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] font-bold text-bone">
                    {item.label}
                  </span>
                  <span className="block truncate font-mono text-[10.5px] text-muted">
                    {item.hint}
                  </span>
                </span>
                <span
                  className={`font-display text-2xl font-extrabold ${
                    active ? "text-mint" : "text-line"
                  }`}
                >
                  {tracks[item.id].length}
                </span>
              </button>
            </Reveal>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-line/70 pb-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
          {list.length} pistas · {formatTime(totalSeconds)} de audio
        </p>
        {list.length > 0 && (
          <button
            type="button"
            onClick={() => {
              play(list[0], list);
            }}
            className="flex items-center gap-2 rounded-full bg-mint px-4 py-2 font-display text-[11.5px] font-bold uppercase tracking-[0.12em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-bone"
          >
            <PlayIcon width={13} height={13} />
            Reproducir {SHELVES.find((s) => s.id === shelf)?.label.toLowerCase()}
          </button>
        )}
      </div>

      <div className="mt-4 min-h-[240px]">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-[68px] animate-pulse rounded-xl border border-line/50 bg-panel/30"
              />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="grid place-items-center rounded-3xl border border-dashed border-line bg-panel/25 px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full border border-line bg-panel text-muted">
              <BookmarkIcon width={20} height={20} />
            </span>
            <p className="mt-4 font-display text-xl font-bold text-bone">
              {shelf === "history"
                ? "Todavía no has reproducido nada"
                : shelf === "save"
                  ? "No has guardado pistas"
                  : "No has marcado ningún me gusta"}
            </p>
            <p className="mt-2 max-w-sm text-[13.5px] text-muted">
              Usa los botones de cualquier tarjeta: el corazón suma a “Me gusta”, el marcador a
              “Guardados”, y cada reproducción alimenta tu historial.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {list.map((track, i) => (
              <Reveal key={`${track.id}-${i}`} delay={Math.min(i, 8) * 40}>
                <TrackRow
                  track={track}
                  index={i}
                  list={list}
                  meta={shelf === "history" ? `${track.plays ?? 1} reproducciones` : undefined}
                />
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {queue.length > 0 && (
        <div className="mt-12 rounded-2xl border border-line/80 bg-panel/35 p-5">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
              cola actual · {queue.length}
            </p>
            <span className="font-mono text-[10px] text-muted">
              {current ? `sonando: ${current.title}` : "en espera"}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {queue.slice(0, 24).map((track, i) => (
              <span
                key={`${track.id}-${i}`}
                className={`rounded-full border px-3 py-1.5 font-mono text-[10.5px] transition-colors ${
                  current?.id === track.id
                    ? "border-ember/60 bg-ember/10 text-ember"
                    : "border-line/70 bg-ink/50 text-muted"
                }`}
              >
                {String(i + 1).padStart(2, "0")} · {track.title.slice(0, 26)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
