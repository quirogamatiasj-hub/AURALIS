"use client";

import { useEffect } from "react";
import { compact, formatTime } from "@/lib/format";
import { focusTrack } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { Artwork } from "./artwork";
import {
  BookmarkIcon,
  CommentIcon,
  HeartIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  StarIcon,
} from "./icons";
import { Tilt, useInView } from "./motion";

function SourceChip({ track }: { track: Track }) {
  const isAudius = track.source === "audius";
  return (
    <span
      className={`rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] backdrop-blur-sm ${
        isAudius ? "bg-mint/20 text-mint" : "bg-amber/20 text-amber"
      }`}
      title={isAudius ? "Audius · pista completa" : "Deezer · preview oficial"}
    >
      {isAudius ? "Full" : "30s"}
    </span>
  );
}

export function EqBars({
  active,
  paused,
  className = "",
}: {
  active: boolean;
  paused?: boolean;
  className?: string;
}) {
  if (!active) return null;
  return (
    <span className={`eq text-ember ${paused ? "eq-paused" : ""} ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

interface ActionsProps {
  track: Track;
  size?: number;
  showComment?: boolean;
  /** hides secondary actions below the sm breakpoint (dense lists) */
  compact?: boolean;
}

export function TrackActions({ track, size = 17, showComment = true, compact = false }: ActionsProps) {
  const { social, toggleLike, toggleSave, loadSocial, identity, notify } = useStore();
  const { enqueue } = usePlayer();
  const state = social(track.id);

  useEffect(() => {
    if (identity.id) void loadSocial(track);
  }, [track, identity.id, loadSocial]);

  const buttonClass =
    "grid h-9 w-9 place-items-center rounded-full border border-line/80 bg-ink/50 text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-ember/60 hover:text-bone active:scale-90";

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Me gusta"
        aria-pressed={state.liked}
        onClick={() => void toggleLike(track)}
        className={`${buttonClass} ${state.liked ? "border-ember/70 bg-ember/15 text-ember" : ""}`}
      >
        <HeartIcon width={size} height={size} filled={state.liked} />
      </button>
      <button
        type="button"
        aria-label="Guardar en biblioteca"
        aria-pressed={state.saved}
        onClick={() => void toggleSave(track)}
        className={`${buttonClass} ${state.saved ? "border-mint/70 bg-mint/15 text-mint" : ""}`}
      >
        <BookmarkIcon width={size} height={size} filled={state.saved} />
      </button>
      {showComment && (
        <button
          type="button"
          aria-label="Ver comentarios"
          onClick={() => focusTrack(track)}
          className={`${buttonClass} ${compact ? "hidden sm:grid" : ""}`}
        >
          <span className="relative">
            <CommentIcon width={size} height={size} />
            {state.comments.length > 0 && (
              <span className="absolute -right-1.5 -top-1 rounded-full bg-ember px-1 font-mono text-[8px] font-bold text-ink">
                {state.comments.length}
              </span>
            )}
          </span>
        </button>
      )}
      <button
        type="button"
        aria-label="Añadir a la cola"
        onClick={() => {
          enqueue(track);
          notify(`"${track.title}" va después de esta pista`, "info");
        }}
        className={`${buttonClass} ${compact ? "hidden sm:grid" : ""}`}
      >
        <PlusIcon width={size} height={size} />
      </button>
    </div>
  );
}



export function TrackCard({
  track,
  index,
  list,
}: {
  track: Track;
  index: number;
  list: Track[];
}) {
  const { current, status, play, toggle } = usePlayer();
  const { social, identity, loadSocial } = useStore();
  const { ref, inView } = useInView<HTMLDivElement>();
  const isCurrent = current?.id === track.id;
  const state = social(track.id);

  useEffect(() => {
    if (inView && identity.id && !state.loaded) void loadSocial(track);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, identity.id, state.loaded]);

  const handlePlay = () => {
    if (isCurrent) toggle();
    else play(track, list);
  };

  return (
    <div ref={ref} className="group relative">
      <Tilt className="relative" max={7}>
        <article className="panel relative overflow-hidden rounded-2xl transition-colors duration-300 group-hover:border-ember/45">
          <div className="relative aspect-square overflow-hidden">
            <Artwork
              track={track}
              className="h-full w-full"
              imgClassName="transition-transform duration-[1200ms] ease-out group-hover:scale-110"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/25 to-transparent opacity-80" />
            <div className="absolute left-3 top-3 flex items-center gap-2">
              <span className="rounded-full bg-ink/70 px-2 py-0.5 font-mono text-[10px] text-muted backdrop-blur-sm">
                {String(index + 1).padStart(2, "0")}
              </span>
              <SourceChip track={track} />
            </div>
            {isCurrent && (
              <div className="absolute right-3 top-3 rounded-full bg-ink/75 px-2 py-1 backdrop-blur-sm">
                <EqBars active paused={status !== "playing"} />
              </div>
            )}
            <button
              type="button"
              onClick={handlePlay}
              aria-label={isCurrent && status === "playing" ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
              className="absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-full bg-ember text-ink shadow-[0_10px_30px_-8px_rgba(255,90,44,0.85)] transition-all duration-300 hover:scale-110 hover:bg-amber active:scale-95"
            >
              {isCurrent && status === "playing" ? (
                <PauseIcon width={20} height={20} />
              ) : (
                <PlayIcon width={20} height={20} className="ml-0.5" />
              )}
            </button>
            <span className="absolute bottom-4 left-3 font-mono text-[11px] text-bone/80">
              {formatTime(track.duration)}
            </span>
          </div>

          <div className="tilt-inner space-y-3 p-4">
            <div>
              <h3
                className={`truncate font-display text-[15px] font-bold leading-tight ${
                  isCurrent ? "text-ember" : "text-bone"
                }`}
                title={track.title}
              >
                {track.title}
              </h3>
              <p className="mt-1 truncate text-[13px] text-muted" title={track.artist}>
                {track.artist}
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <div className="flex items-center gap-1.5">
                <StarIcon width={13} height={13} filled className="text-amber" />
                <span className="font-mono text-[11px] text-bone/85">
                  {state.aggregate.count ? state.aggregate.average.toFixed(1) : "—"}
                </span>
                <span className="font-mono text-[10px] text-muted">
                  ({compact(state.aggregate.count)})
                </span>
              </div>
              <TrackActions track={track} size={15} />
            </div>
          </div>
        </article>
      </Tilt>
    </div>
  );

}

export function TrackRow({
  track,
  index,
  list,
  meta,
}: {
  track: Track;
  index: number;
  list: Track[];
  meta?: string;
}) {
  const { current, status, play, toggle } = usePlayer();
  const isCurrent = current?.id === track.id;

  return (
    <div
      className={`group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-all duration-300 hover:border-line hover:bg-panel/70 ${
        isCurrent ? "border-ember/35 bg-ember/[0.07]" : ""
      }`}
    >
      <span className="w-6 shrink-0 text-center font-mono text-[11px] text-muted">
        {isCurrent ? <EqBars active paused={status !== "playing"} /> : String(index + 1).padStart(2, "0")}
      </span>
      <button
        type="button"
        onClick={() => (isCurrent ? toggle() : play(track, list))}
        aria-label={isCurrent && status === "playing" ? "Pausar" : "Reproducir"}
        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg"
      >
        <Artwork track={track} className="h-full w-full rounded-lg" />
        <span className="absolute inset-0 grid place-items-center bg-ink/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          {isCurrent && status === "playing" ? (
            <PauseIcon width={16} height={16} className="text-bone" />
          ) : (
            <PlayIcon width={16} height={16} className="text-bone" />
          )}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[14px] font-semibold ${isCurrent ? "text-ember" : "text-bone"}`}
          title={track.title}
        >
          {track.title}
        </p>
        <p className="truncate text-[12px] text-muted" title={track.artist}>
          {track.artist}
          {meta ? <span className="text-muted/60"> · {meta}</span> : null}
        </p>
      </div>
      <div className="hidden shrink-0 items-center gap-2 sm:flex">
        <SourceChip track={track} />
        <span className="font-mono text-[11px] text-muted">{formatTime(track.duration)}</span>
      </div>
      <div className="shrink-0 opacity-80 transition-opacity duration-200 group-hover:opacity-100">
        <TrackActions track={track} size={15} showComment compact />
      </div>
    </div>
  );
}
