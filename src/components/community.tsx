"use client";

import { useCallback, useEffect, useState } from "react";
import { getFeed, type FeedResponse } from "@/lib/api";
import { compact, initials, timeAgo } from "@/lib/format";
import { focusTrack } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { Track } from "@/lib/types";
import { Artwork } from "./artwork";
import { CommentIcon, HeartIcon, PlayIcon, StarIcon } from "./icons";
import { Counter, Reveal } from "./motion";

const ROTATIONS = ["-1.6deg", "1.2deg", "-0.7deg", "2deg", "-2.2deg", "0.8deg"];

export function Community() {
  const { identity, likeComment, notify, loadSocial } = useStore();
  const { play } = usePlayer();
  const [data, setData] = useState<FeedResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!identity.id) return;
    try {
      const result = await getFeed(identity.id);
      setData(result);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Feed no disponible", "warn");
    } finally {
      setLoading(false);
    }
  }, [identity.id, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = data?.stats;

  const openTrack = async (comment: FeedResponse["feed"][number]) => {
    const track: Track = {
      id: comment.trackId,
      source: comment.trackId.startsWith("deezer:") ? "deezer" : "audius",
      remoteId: comment.trackId.split(":")[1] ?? comment.trackId,
      title: comment.trackTitle ?? "Pista",
      artist: comment.trackArtist ?? "Artista",
      artwork: comment.artwork ?? "",
      genre: "Comunidad",
      duration: 0,
    };
    if (track.duration === 0) {
      // ask the server for cached metadata so playback has a duration
      void loadSocial(track);
    }
    play(track);
    focusTrack(track);
  };

  return (
    <section id="comunidad" className="relative border-y border-line/70 bg-graphite/40">
      <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-rose">
                05 — comunidad
              </p>
            </Reveal>
            <Reveal delay={70}>
              <h2 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
                El muro de los
                <br />
                que escuchan
              </h2>
            </Reveal>
          </div>
          <Reveal delay={120}>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void load();
              }}
              className="rounded-full border border-line bg-panel/60 px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-rose/50 hover:text-bone"
            >
              Actualizar muro
            </button>
          </Reveal>
        </div>

        {/* stats band */}
        <Reveal delay={80} className="mt-10">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-5">
            {[
              { label: "oyentes", value: stats?.listeners ?? 0, color: "text-ember" },
              { label: "comentarios", value: stats?.comments ?? 0, color: "text-amber" },
              { label: "valoraciones", value: stats?.ratings ?? 0, color: "text-mint" },
              { label: "reproducciones", value: stats?.plays ?? 0, color: "text-rose" },
              { label: "me gusta / guardados", value: stats?.reactions ?? 0, color: "text-bone" },
            ].map((item) => (
              <div key={item.label} className="bg-graphite px-5 py-6">
                <p className={`font-display text-3xl font-extrabold leading-none ${item.color}`}>
                  <Counter value={item.value} />
                </p>
                <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          {/* leaderboard */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-muted">
              mejor calificadas
            </p>
            <div className="mt-4 space-y-2">
              {loading && !data
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-[74px] animate-pulse rounded-xl border border-line/60 bg-panel/40" />
                  ))
                : (data?.top ?? []).map((track, i) => (
                    <Reveal key={track.id} delay={i * 60}>
                      <div className="group flex items-center gap-4 rounded-xl border border-line/70 bg-panel/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-amber/50 hover:bg-panel/70">
                        <span className="w-7 shrink-0 font-display text-2xl font-extrabold leading-none text-line transition-colors duration-300 group-hover:text-amber">
                          {i + 1}
                        </span>
                        <Artwork track={track} className="h-12 w-12 shrink-0 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-bone">{track.title}</p>
                          <p className="truncate text-[12px] text-muted">{track.artist}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="flex items-center justify-end gap-1 font-mono text-[13px] text-amber">
                            <StarIcon width={13} height={13} filled />
                            {track.rating.toFixed(1)}
                          </p>
                          <p className="font-mono text-[10px] text-muted">
                            {compact(track.ratingCount)} votos
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            play(track);
                            focusTrack(track);
                          }}
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-muted transition-all duration-200 hover:scale-110 hover:border-ember hover:text-ember sm:h-9 sm:w-9"
                          aria-label={`Reproducir ${track.title}`}
                        >
                          <PlayIcon width={14} height={14} />
                        </button>
                      </div>
                    </Reveal>
                  ))}
              {!loading && !(data?.top ?? []).length && (
                <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
                  Todavía no hay valoraciones. Califica una pista en la consola y aparecerá aquí.
                </p>
              )}
            </div>
          </div>

          {/* scattered postcards */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-muted">
              últimos comentarios
            </p>
            <div className="mt-4 columns-1 gap-4 sm:columns-2 [&>*]:mb-4">
              {loading && !data
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-32 animate-pulse rounded-2xl border border-line/60 bg-panel/40"
                    />
                  ))
                : (data?.feed ?? []).map((comment, i) => (
                    <Reveal key={comment.id} delay={Math.min(i, 6) * 55}>
                      <article
                        className="break-inside-avoid rounded-2xl border border-line/80 bg-panel/60 p-4 transition-all duration-500 hover:z-10 hover:border-ember/50 hover:shadow-[0_24px_60px_-30px_rgba(255,90,44,0.7)]"
                        style={{
                          transform: `rotate(${ROTATIONS[i % ROTATIONS.length]})`,
                        }}
                        onMouseEnter={(event) => {
                          event.currentTarget.style.transform = "rotate(0deg) translateY(-4px)";
                        }}
                        onMouseLeave={(event) => {
                          event.currentTarget.style.transform = `rotate(${ROTATIONS[i % ROTATIONS.length]})`;
                        }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-ink"
                            style={{ background: `hsl(${comment.hue} 85% 62%)` }}
                          >
                            {initials(comment.nickname)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-bold text-bone">
                              {comment.nickname}
                            </p>
                            <p className="truncate font-mono text-[10px] text-muted">
                              {timeAgo(comment.createdAt)}
                              {comment.parentId ? " · respuesta" : ""}
                            </p>
                          </div>
                          <span className="ml-auto flex items-center gap-1 font-mono text-[10.5px] text-muted">
                            <HeartIcon
                              width={12}
                              height={12}
                              filled={comment.likedByMe}
                              className={comment.likedByMe ? "text-ember" : ""}
                            />
                            {comment.likes}
                          </span>
                        </div>

                        <p className="mt-3 text-[13.5px] leading-relaxed text-bone/85">
                          {comment.body}
                        </p>

                        <div className="mt-3.5 flex items-center gap-2 border-t border-line/70 pt-3">
                          <Artwork
                            track={{
                              id: comment.trackId,
                              source: "audius",
                              remoteId: "",
                              title: comment.trackTitle ?? "",
                              artist: comment.trackArtist ?? "",
                              artwork: comment.artwork ?? "",
                              genre: "",
                              duration: 0,
                            }}
                            className="h-8 w-8 shrink-0 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => void openTrack(comment)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate text-[12px] font-semibold text-bone transition-colors hover:text-ember">
                              {comment.trackTitle ?? "Pista"}
                            </p>
                            <p className="truncate font-mono text-[10px] text-muted">
                              {comment.trackArtist ?? "—"}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => void likeComment(
                              {
                                id: comment.trackId,
                                source: comment.trackId.startsWith("deezer:") ? "deezer" : "audius",
                                remoteId: comment.trackId.split(":")[1] ?? "",
                                title: comment.trackTitle ?? "",
                                artist: comment.trackArtist ?? "",
                                artwork: comment.artwork ?? "",
                                genre: "",
                                duration: 0,
                              },
                              comment.id,
                            ).then(load)}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:border-ember/60 hover:text-ember sm:h-7 sm:w-7"
                            aria-label="Me gusta este comentario"
                          >
                            <CommentIcon width={12} height={12} />
                          </button>
                        </div>
                      </article>
                    </Reveal>
                  ))}
            </div>
            {!loading && !(data?.feed ?? []).length && (
              <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
                El muro está vacío. Escribe el primer comentario en la sección de conversación.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
