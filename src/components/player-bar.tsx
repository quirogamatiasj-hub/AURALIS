"use client";

import { useEffect, useState } from "react";
import { formatTime } from "@/lib/format";
import { onQualityRequest } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import { Artwork } from "./artwork";
import {
  BookmarkIcon,
  CloseIcon,
  HeartIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  FaderIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  TrashIcon,
  VolumeIcon,
} from "./icons";
import { QualityPanel } from "./quality-panel";
import { Waveform } from "./waveform";
import { EqBars } from "./track-card";

export function PlayerBar() {
  const {
    current,
    status,
    queue,
    index,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    playAt,
    removeFromQueue,
    clearQueue,
    getBands,
  } = usePlayer();
  const { social, toggleLike, toggleSave } = useStore();
  const [queueOpen, setQueueOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);

  useEffect(() => onQualityRequest(() => setQualityOpen(true)), []);

  const total = duration || current?.duration || 0;
  const pct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const state = current ? social(current.id) : null;
  const visible = Boolean(current);

  return (
    <>
      {/* queue drawer */}
      <div
        className={`drawer-gap fixed inset-x-0 bottom-0 z-[55] mx-auto max-w-[1440px] px-3 transition-all duration-500 sm:px-6 lg:px-10 ${
          queueOpen && visible
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <div className="panel max-h-[52dvh] overflow-hidden rounded-2xl shadow-[0_-20px_80px_-40px_rgba(0,0,0,0.95)]">
          <div className="flex items-center justify-between border-b border-line/80 px-5 py-3.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
              cola de reproducción · {queue.length}
            </p>
            <div className="flex items-center gap-2">
              {queue.length > 0 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition-colors hover:border-rose/50 hover:text-rose"
                >
                  <TrashIcon width={12} height={12} /> vaciar
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted transition-colors hover:text-bone"
                aria-label="Cerrar cola"
              >
                <CloseIcon width={13} height={13} />
              </button>
            </div>
          </div>
          <ul className="max-h-[38dvh] overflow-y-auto px-2 py-2">
            {queue.length === 0 && (
              <li className="px-4 py-8 text-center text-[13px] text-muted">
                La cola está vacía. Añade pistas con el botón + de cualquier tarjeta.
              </li>
            )}
            {queue.map((track, i) => (
              <li
                key={`${track.id}-${i}`}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-ink/60 ${
                  i === index ? "bg-ember/[0.08]" : ""
                }`}
              >
                <span className="w-5 text-center font-mono text-[10.5px] text-muted">
                  {i === index ? <EqBars active paused={status !== "playing"} /> : i + 1}
                </span>
                <Artwork track={track} className="h-9 w-9 shrink-0 rounded-md" />
                <button
                  type="button"
                  onClick={() => playAt(i)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p
                    className={`truncate text-[13px] font-semibold ${
                      i === index ? "text-ember" : "text-bone"
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="truncate text-[11.5px] text-muted">{track.artist}</p>
                </button>
                <span className="hidden font-mono text-[10.5px] text-muted sm:block">
                  {formatTime(track.duration)}
                </span>
                <button
                  type="button"
                  onClick={() => removeFromQueue(i)}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted opacity-0 transition-all hover:text-rose group-hover:opacity-100"
                  aria-label={`Quitar ${track.title} de la cola`}
                >
                  <CloseIcon width={13} height={13} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* bar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-[58] transition-transform duration-500 ${
          visible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="border-t border-line/90 bg-ink/92 backdrop-blur-xl">
          {/* progress strip: 12px touch target with a hidden scrubber for phones */}
          <div className="relative h-3 w-full">
            <div
              className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-line/70"
              aria-hidden="true"
            >
              <div
                className="h-full bg-gradient-to-r from-ember via-amber to-mint transition-[width] duration-200 ease-linear"
                style={{ width: `${pct}%` }}
              />
            </div>
            <input
              type="range"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 md:hidden"
              min={0}
              max={Math.max(1, total)}
              step={0.5}
              value={Math.min(currentTime, total)}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Buscar en la pista"
            />
          </div>

          <div className="pb-safe mx-auto flex max-w-[1440px] items-center gap-2 px-2.5 py-2 sm:gap-4 sm:px-6 lg:px-10">
            {/* track */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="relative">
                <Artwork
                  track={current}
                  className={`h-12 w-12 shrink-0 rounded-xl border border-line/80 sm:h-14 sm:w-14 ${
                    status === "playing" ? "" : ""
                  }`}
                />
                {status === "playing" && (
                  <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-ember text-ink">
                    <EqBars active />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-bone">{current?.title}</p>
                <p className="truncate text-[11.5px] text-muted">{current?.artist}</p>
              </div>
              <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => current && void toggleLike(current)}
                  aria-pressed={state?.liked}
                  aria-label="Me gusta"
                  className={`grid h-8 w-8 place-items-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 ${
                    state?.liked
                      ? "border-ember/60 bg-ember/15 text-ember"
                      : "border-line text-muted hover:text-bone"
                  }`}
                >
                  <HeartIcon width={15} height={15} filled={state?.liked} />
                </button>
                <button
                  type="button"
                  onClick={() => current && void toggleSave(current)}
                  aria-pressed={state?.saved}
                  aria-label="Guardar"
                  className={`grid h-8 w-8 place-items-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 ${
                    state?.saved
                      ? "border-mint/60 bg-mint/15 text-mint"
                      : "border-line text-muted hover:text-bone"
                  }`}
                >
                  <BookmarkIcon width={15} height={15} filled={state?.saved} />
                </button>
              </div>
            </div>

            {/* transport + seek */}
            <div className="flex shrink-0 flex-col items-center gap-1 md:flex-[1.4]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-pressed={shuffle}
                  aria-label="Aleatorio"
                  className={`hidden h-8 w-8 place-items-center rounded-full transition-colors sm:grid ${
                    shuffle ? "text-mint" : "text-muted hover:text-bone"
                  }`}
                >
                  <ShuffleIcon width={15} height={15} />
                </button>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Anterior"
                  className="grid h-10 w-10 place-items-center rounded-full text-bone transition-all duration-200 hover:scale-110 hover:text-amber active:scale-95 sm:h-9 sm:w-9"
                >
                  <PrevIcon width={17} height={17} />
                </button>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={status === "playing" ? "Pausar" : "Reproducir"}
                  className="grid h-12 w-12 place-items-center rounded-full bg-bone text-ink shadow-[0_10px_30px_-10px_rgba(255,255,255,0.5)] transition-all duration-200 hover:scale-105 hover:bg-amber active:scale-95 sm:h-11 sm:w-11"
                >
                  {status === "playing" ? (
                    <PauseIcon width={18} height={18} />
                  ) : status === "loading" ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
                  ) : (
                    <PlayIcon width={18} height={18} className="ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Siguiente"
                  className="grid h-10 w-10 place-items-center rounded-full text-bone transition-all duration-200 hover:scale-110 hover:text-amber active:scale-95 sm:h-9 sm:w-9"
                >
                  <NextIcon width={17} height={17} />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Repetir: ${repeat}`}
                  className={`hidden h-8 w-8 place-items-center rounded-full transition-colors sm:grid ${
                    repeat !== "off" ? "text-amber" : "text-muted hover:text-bone"
                  }`}
                >
                  <RepeatIcon width={15} height={15} one={repeat === "one"} />
                </button>
              </div>

              <div className="hidden w-full items-center gap-2.5 md:flex">
                <span className="w-9 text-right font-mono text-[10.5px] text-muted tabular-nums">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  className="slider flex-1"
                  min={0}
                  max={Math.max(1, total)}
                  step={0.5}
                  value={Math.min(currentTime, total)}
                  onChange={(event) => seek(Number(event.target.value))}
                  aria-label="Buscar en la pista"
                  style={{ ["--fill" as string]: `${pct}%` }}
                />
                <span className="w-9 font-mono text-[10.5px] text-muted tabular-nums">
                  {formatTime(total)}
                </span>
              </div>
            </div>

            {/* right cluster */}
            <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
              <Waveform
                getBands={getBands}
                playing={status === "playing"}
                className="hidden h-7 w-24 lg:block"
                bars={22}
              />
              <div className="hidden items-center gap-2 lg:flex">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Activar sonido" : "Silenciar"}
                  className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:text-bone"
                >
                  <VolumeIcon width={15} height={15} muted={muted} />
                </button>
                <input
                  type="range"
                  className="slider w-20"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(event) => setVolume(Number(event.target.value))}
                  aria-label="Volumen"
                  style={{ ["--fill" as string]: `${(muted ? 0 : volume) * 100}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => setQualityOpen((v) => !v)}
                aria-expanded={qualityOpen}
                aria-label="Calidad de sonido"
                className={`grid h-10 w-10 place-items-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 sm:h-9 sm:w-9 ${
                  qualityOpen
                    ? "border-amber/60 bg-amber/15 text-amber"
                    : "border-line text-muted hover:text-bone"
                }`}
              >
                <FaderIcon width={16} height={16} />
              </button>
              <button
                type="button"
                onClick={() => setQueueOpen((v) => !v)}
                aria-expanded={queueOpen}
                aria-label="Cola de reproducción"
                className={`relative grid h-10 w-10 place-items-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 sm:h-9 sm:w-9 ${
                  queueOpen
                    ? "border-ember/60 bg-ember/15 text-ember"
                    : "border-line text-muted hover:text-bone"
                }`}
              >
                <QueueIcon width={16} height={16} />
                {queue.length > 0 && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-ember px-1 font-mono text-[8.5px] font-bold text-ink">
                    {queue.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <QualityPanel open={qualityOpen} onClose={() => setQualityOpen(false)} />
    </>
  );
}
