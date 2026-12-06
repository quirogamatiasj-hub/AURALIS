"use client";

import { useEffect, useMemo, useState } from "react";
import { compact, formatTime } from "@/lib/format";
import { focusTrack, requestQuality } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { Artwork } from "./artwork";
import {
  BookmarkIcon,
  CommentIcon,
  HeartIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  ShareIcon,
  ShuffleIcon,
  VolumeIcon,
} from "./icons";
import { Marquee, Reveal, ScrambleText } from "./motion";
import { Stars } from "./rating";
import { SonicCore } from "./sonic-core";
import { EqBars } from "./track-card";
import { Waveform } from "./waveform";

export function Console({ tracks }: { tracks: Track[] }) {
  const player = usePlayer();
  const { social, toggleLike, toggleSave, loadSocial, identity, notify, rate } = useStore();
  const {
    current,
    status,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    play,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    getBands,
    getProgress,
    queue,
    streamQuality,
  } = player;

  const display: Track | null = current ?? tracks[0] ?? null;
  const isLive = Boolean(current);
  const state = display ? social(display.id) : null;

  useEffect(() => {
    if (display && identity.id && !state?.loaded) void loadSocial(display);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [display?.id, identity.id]);

  const ticker = useMemo(
    () =>
      tracks.slice(0, 18).map((track, i) => (
        <button
          key={track.id}
          type="button"
          onClick={() => play(track, tracks)}
          className="group flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted transition-colors hover:text-amber"
        >
          <span className="text-ember/70">{String(i + 1).padStart(2, "0")}</span>
          <span className="max-w-[240px] truncate group-hover:text-bone">{track.title}</span>
          <span className="text-line">◆</span>
        </button>
      )),
    [tracks, play],
  );

  const total = duration || display?.duration || 0;
  const pct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  const share = async () => {
    if (!display) return;
    const url = `${window.location.origin}${window.location.pathname}?q=${encodeURIComponent(
      `${display.title} ${display.artist}`,
    )}#buscar`;
    try {
      if (navigator.share) {
        await navigator.share({ title: display.title, text: display.artist, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      notify("Enlace copiado al portapapeles", "ok");
    } catch {
      notify("No pudimos compartir esta pista", "warn");
    }
  };

  const iconBtn =
    "grid h-11 w-11 place-items-center rounded-full border border-line/90 bg-panel/60 text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 hover:text-bone active:scale-90 sm:h-10 sm:w-10";

  return (
    <section id="consola" className="relative overflow-hidden pt-[68px]">
      {/* ambient layers */}
      <div className="pointer-events-none absolute inset-0 page-grid" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full glow-ember opacity-45 blur-[10px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[-10%] top-[30%] h-[560px] w-[560px] rounded-full glow-mint opacity-25"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[1440px] px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-14">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-6">
          {/* ---------------- left: transport ---------------- */}
          <div className="order-2 lg:order-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-ember/40 bg-ember/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.28em] text-ember">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ember opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ember" />
                </span>
                {status === "playing" ? "en el aire" : isLive ? "en pausa" : "listo para sonar"}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                {display?.source === "deezer" ? "deezer · preview" : "audius · stream completo"}
              </span>
              <Waveform
                getBands={getBands}
                playing={status === "playing"}
                className="h-5 w-24 opacity-80"
                bars={26}
              />
            </div>

            <div className="mt-5">
              <h1 className="font-display text-[clamp(2.5rem,7.4vw,5.4rem)] font-extrabold leading-[0.86] tracking-[-0.035em] text-bone">
                <Reveal variant="mask">
                  <ScrambleText text={display ? display.title : "Sintoniza la señal"} />
                </Reveal>
              </h1>
              <Reveal delay={140}>
                <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted">
                  <span className="font-semibold text-bone/90">{display?.artist ?? "—"}</span>
                  <span className="text-line">|</span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em]">
                    {display?.genre ?? "sin género"}
                  </span>
                  <span className="text-line">|</span>
                  <span className="font-mono text-[11px]">
                    {formatTime(display?.duration ?? 0)}
                  </span>
                  {display?.plays ? (
                    <>
                      <span className="text-line">|</span>
                      <span className="font-mono text-[11px]">
                        {compact(display.plays)} plays
                      </span>
                    </>
                  ) : null}
                </p>
              </Reveal>
            </div>

            {/* seek */}
            <Reveal delay={220} className="mt-7">
              <div className="flex items-center gap-3">
                <span className="w-10 font-mono text-[11px] text-muted tabular-nums">
                  {formatTime(currentTime)}
                </span>
                <div className="relative flex-1">
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-ember to-amber transition-[width] duration-200 ease-linear"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    className="slider relative w-full"
                    min={0}
                    max={Math.max(1, total)}
                    step={0.5}
                    value={Math.min(currentTime, total)}
                    onChange={(event) => seek(Number(event.target.value))}
                    disabled={!isLive}
                    aria-label="Progreso de reproducción"
                    style={{ ["--fill" as string]: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right font-mono text-[11px] text-muted tabular-nums">
                  {formatTime(total)}
                </span>
              </div>
            </Reveal>

            {/* transport */}
            <Reveal delay={280} className="mt-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => (display ? (isLive ? toggle() : play(display, tracks)) : undefined)}
                  disabled={!display}
                  aria-label={status === "playing" ? "Pausar" : "Reproducir"}
                  className="group relative grid h-[68px] w-[68px] place-items-center rounded-full bg-ember text-ink shadow-[0_18px_45px_-14px_rgba(255,90,44,0.9)] transition-all duration-300 hover:scale-105 hover:bg-amber active:scale-95 disabled:opacity-40"
                >
                  <span className="absolute inset-0 animate-pulse-ring rounded-full border border-ember/50" />
                  {status === "playing" ? (
                    <PauseIcon width={24} height={24} />
                  ) : (
                    <PlayIcon width={24} height={24} className="ml-1" />
                  )}
                </button>

                <button type="button" onClick={prev} className={iconBtn} aria-label="Anterior" disabled={!queue.length}>
                  <PrevIcon width={18} height={18} />
                </button>
                <button type="button" onClick={next} className={iconBtn} aria-label="Siguiente" disabled={!queue.length}>
                  <NextIcon width={18} height={18} />
                </button>
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-pressed={shuffle}
                  aria-label="Aleatorio"
                  className={`${iconBtn} ${shuffle ? "border-mint/60 bg-mint/10 text-mint" : ""}`}
                >
                  <ShuffleIcon width={17} height={17} />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Repetir: ${repeat}`}
                  className={`${iconBtn} ${repeat !== "off" ? "border-amber/60 bg-amber/10 text-amber" : ""}`}
                >
                  <RepeatIcon width={17} height={17} one={repeat === "one"} />
                </button>

                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className={iconBtn}
                    aria-label={muted ? "Activar sonido" : "Silenciar"}
                  >
                    <VolumeIcon width={17} height={17} muted={muted} />
                  </button>
                  <input
                    type="range"
                    className="slider w-24"
                    min={0}
                    max={1}
                    step={0.01}
                    value={muted ? 0 : volume}
                    onChange={(event) => setVolume(Number(event.target.value))}
                    aria-label="Volumen"
                    style={{ ["--fill" as string]: `${(muted ? 0 : volume) * 100}%` }}
                  />
                </div>
              </div>
            </Reveal>

            {status === "error" && (
              <p className="mt-4 rounded-xl border border-rose/40 bg-rose/10 px-4 py-3 text-[13px] text-rose">
                {player.error ?? "Error de reproducción."}{" "}
                <button type="button" onClick={next} className="underline underline-offset-4">
                  Saltar a la siguiente
                </button>
              </p>
            )}

            {/* reactions */}
            <Reveal delay={340} className="mt-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => display && void toggleLike(display)}
                  aria-pressed={state?.liked}
                  className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
                    state?.liked
                      ? "border-ember/70 bg-ember/15 text-ember"
                      : "border-line bg-panel/60 text-muted hover:text-bone"
                  }`}
                >
                  <HeartIcon width={16} height={16} filled={state?.liked} />
                  Me gusta
                  <span className="font-mono text-[11px] opacity-80">{state?.likes ?? 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => display && void toggleSave(display)}
                  aria-pressed={state?.saved}
                  className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
                    state?.saved
                      ? "border-mint/70 bg-mint/15 text-mint"
                      : "border-line bg-panel/60 text-muted hover:text-bone"
                  }`}
                >
                  <BookmarkIcon width={16} height={16} filled={state?.saved} />
                  Guardar
                  <span className="font-mono text-[11px] opacity-80">{state?.saves ?? 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => display && focusTrack(display)}
                  className="flex items-center gap-2 rounded-full border border-line bg-panel/60 px-4 py-2.5 text-[13px] font-semibold text-muted transition-all duration-200 hover:-translate-y-0.5 hover:text-bone"
                >
                  <CommentIcon width={16} height={16} />
                  Comentar
                  <span className="font-mono text-[11px] opacity-80">
                    {state?.comments.length ?? 0}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void share()}
                  className="grid h-10 w-10 place-items-center rounded-full border border-line bg-panel/60 text-muted transition-all duration-200 hover:-translate-y-0.5 hover:text-bone"
                  aria-label="Compartir"
                >
                  <ShareIcon width={16} height={16} />
                </button>

                <div className="ml-auto flex items-center gap-2.5 rounded-full border border-line bg-panel/60 px-3.5 py-2">
                  <Stars
                    value={state?.myRating ?? 0}
                    size={16}
                    onRate={(stars) => display && void rate(display, stars)}
                  />
                  <span className="font-mono text-[11px] text-muted">
                    {state && state.aggregate.count
                      ? `${state.aggregate.average.toFixed(1)} · ${state.aggregate.count}`
                      : "sin notas"}
                  </span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* ---------------- right: 3D stage ---------------- */}
          <div className="order-1 lg:order-2">
            <div className="relative aspect-[5/4] max-h-[54dvh] w-full overflow-hidden rounded-[28px] border border-line/90 bg-graphite/70 sm:aspect-square sm:max-h-none sm:rounded-[32px]">
              <div
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  background:
                    "radial-gradient(circle at 50% 45%, rgba(255,90,44,0.16), transparent 58%), radial-gradient(circle at 78% 82%, rgba(87,230,194,0.14), transparent 55%)",
                }}
                aria-hidden="true"
              />
              <SonicCore
                getBands={getBands}
                getProgress={getProgress}
                playing={status === "playing"}
                className="absolute inset-0"
              />

              {/* HUD */}
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-bone/70">
                      núcleo sonoro
                    </p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ember">
                      96 bandas · webgl reactivo
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={requestQuality}
                      className="pointer-events-auto rounded-full border border-amber/40 bg-ink/70 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-amber backdrop-blur-sm transition-colors hover:border-amber hover:bg-amber/15"
                    >
                      {streamQuality.kbps ? `${streamQuality.kbps} kbps` : "calidad"}
                    </button>
                    <span className="flex items-center gap-1.5 rounded-full border border-line bg-ink/70 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted backdrop-blur-sm">
                      <EqBars active={status === "playing"} paused={status !== "playing"} />
                      {status === "playing" ? "live" : "idle"}
                    </span>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-4">
                  <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line/90 bg-ink/75 p-2.5 pr-4 backdrop-blur-md">
                    <Artwork
                      track={display}
                      className="h-14 w-14 rounded-xl"
                      imgClassName="animate-[float_9s_ease-in-out_infinite]"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-[13px] font-bold text-bone">
                        {display?.title ?? "Nada sonando"}
                      </p>
                      <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                        {display?.artist ?? "pulsa play"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-line/80 bg-ink/70 px-3 py-2 text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-muted backdrop-blur-sm">
                    <div>
                      cola <span className="text-bone">{queue.length}</span>
                    </div>
                    <div>
                      plays <span className="text-bone">{compact(state?.plays ?? 0)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ticker */}
        <div className="mt-10 border-y border-line/70 bg-graphite/50 py-3">
          <Marquee items={ticker} />
        </div>
      </div>
    </section>
  );
}
