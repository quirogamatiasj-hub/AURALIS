"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compact, formatTime, initials, timeAgo } from "@/lib/format";
import { onFocusTrack } from "@/lib/events";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import type { CommentItem, Track } from "@/lib/types";
import { Artwork } from "./artwork";
import {
  BookmarkIcon,
  CommentIcon,
  HeartIcon,
  PauseIcon,
  PlayIcon,
  ReplyIcon,
  SpeakerIcon,
  StarIcon,
  TrashIcon,
} from "./icons";
import { Reveal } from "./motion";
import { RatingPanel } from "./rating";
import { Waveform } from "./waveform";

type SortMode = "recent" | "top";

export function Conversation({ fallback }: { fallback?: Track[] }) {
  const { current, getBands, status, play } = usePlayer();
  const {
    social,
    loadSocial,
    identity,
    publishComment,
    likeComment,
    deleteComment,
    notify,
  } = useStore();
  const [focused, setFocused] = useState<Track | null>(null);
  const track = focused ?? current ?? fallback?.[0] ?? null;
  const state = track ? social(track.id) : null;
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>("recent");
  const [sending, setSending] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => onFocusTrack((t) => setFocused(t)), []);
  useEffect(() => {
    if (track && identity.id) void loadSocial(track, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, identity.id]);

  /* ---------- comment player (text to speech) ---------- */
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [speaking, setSpeaking] = useState(false);
  const [readIndex, setReadIndex] = useState(-1);
  const [speechRate, setSpeechRate] = useState(1);

  const comments = useMemo(() => {
    const list = state?.comments ?? [];
    const sorted = [...list].sort((a, b) =>
      sort === "top"
        ? b.likes - a.likes || +new Date(b.createdAt) - +new Date(a.createdAt)
        : +new Date(b.createdAt) - +new Date(a.createdAt),
    );
    return sorted;
  }, [state?.comments, sort]);

  const roots = useMemo(() => comments.filter((c) => !c.parentId), [comments]);
  const repliesOf = useCallback(
    (id: string) =>
      comments
        .filter((c) => c.parentId === id)
        .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)),
    [comments],
  );

  const flatForSpeech = useMemo(() => {
    const out: CommentItem[] = [];
    for (const root of roots) {
      out.push(root, ...repliesOf(root.id));
    }
    return out;
  }, [roots, repliesOf]);

  const speechRef = useRef({ list: flatForSpeech, rate: speechRate });
  speechRef.current = { list: flatForSpeech, rate: speechRate };

  const stopSpeaking = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setReadIndex(-1);
  }, [supported]);

  const speakFrom = useCallback(
    (start: number) => {
      if (!supported) return;
      const { list, rate } = speechRef.current;
      if (start >= list.length) {
        stopSpeaking();
        return;
      }
      const comment = list[start];
      setReadIndex(start);
      const utterance = new SpeechSynthesisUtterance(
        `${comment.nickname} dice. ${comment.body}`,
      );
      utterance.lang = "es-ES";
      utterance.rate = rate;
      utterance.pitch = 1;
      const voices = window.speechSynthesis.getVoices();
      const spanish = voices.find((v) => v.lang.toLowerCase().startsWith("es"));
      if (spanish) utterance.voice = spanish;
      utterance.onend = () => speakFrom(start + 1);
      utterance.onerror = () => speakFrom(start + 1);
      window.speechSynthesis.speak(utterance);
    },
    [supported, stopSpeaking],
  );

  const toggleSpeech = () => {
    if (!supported) {
      notify("Tu navegador no admite lectura en voz alta", "warn");
      return;
    }
    if (speaking) {
      if (window.speechSynthesis.speaking && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setSpeaking(true);
        return;
      }
      window.speechSynthesis.pause();
      setSpeaking(false);
      return;
    }
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setSpeaking(true);
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(true);
    speakFrom(readIndex >= 0 && readIndex < flatForSpeech.length ? readIndex : 0);
  };

  useEffect(() => () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    if (!speaking || readIndex < 0) return;
    const node = document.getElementById(`comment-${flatForSpeech[readIndex]?.id}`);
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [readIndex, speaking, flatForSpeech]);

  /* ---------- actions ---------- */
  const submit = async (parentId?: string | null) => {
    if (!track) {
      notify("Primero pon algo en la consola", "warn");
      return;
    }
    if (!draft.trim()) return;
    setSending(true);
    const created = await publishComment(track, draft, parentId ?? null);
    setSending(false);
    if (created) {
      setDraft("");
      setReplyTo(null);
    }
  };

  return (
    <section id="comentarios" className="relative mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Reveal>
            <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-amber">
              04 — conversación
            </p>
          </Reveal>
          <Reveal delay={70}>
            <h2 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.94] tracking-[-0.03em] text-bone">
              Comenta, vota y
              <br />
              <span className="text-amber">califica</span> cada pista
            </h2>
          </Reveal>
        </div>
        <Reveal delay={120}>
          <Waveform
            getBands={getBands}
            playing={status === "playing"}
            className="h-10 w-40 opacity-70"
            bars={40}
          />
        </Reveal>
      </div>

      {!track ? (
        <div className="mt-12 grid place-items-center rounded-3xl border border-dashed border-line bg-panel/30 px-6 py-20 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full border border-line bg-panel text-muted">
            <CommentIcon width={24} height={24} />
          </span>
          <p className="mt-5 font-display text-2xl font-bold text-bone">
            Aún no hay pista seleccionada
          </p>
          <p className="mt-2 max-w-md text-[14px] text-muted">
            Reproduce algo desde Descubrir o el buscador y aquí aparecerán sus comentarios,
            valoraciones y el reproductor de voz.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          {/* left rail */}
          <div className="space-y-4 lg:sticky lg:top-[104px] lg:self-start">
            <div className="panel overflow-hidden rounded-2xl">
              <div className="relative aspect-[16/10] overflow-hidden">
                <Artwork
                  track={track}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-[6000ms] ease-in-out hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/25 to-transparent" />
                <button
                  type="button"
                  onClick={() => play(track)}
                  className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-ember text-ink transition-transform duration-200 hover:scale-110 active:scale-95"
                  aria-label={`Reproducir ${track.title}`}
                >
                  <PlayIcon width={18} height={18} className="ml-0.5" />
                </button>
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-bold leading-tight text-bone">
                  {track.title}
                </h3>
                <p className="mt-1 text-[13.5px] text-muted">{track.artist}</p>

                <dl className="mt-5 grid grid-cols-2 gap-3 font-mono text-[11px]">
                  <Info label="fuente" value={track.source === "audius" ? "Audius" : "Deezer"} />
                  <Info label="duración" value={formatTime(track.duration)} />
                  <Info label="género" value={track.genre} />
                  <Info label="plays" value={compact(state?.plays ?? 0)} />
                  <Info label="me gusta" value={compact(state?.likes ?? 0)} />
                  <Info label="guardados" value={compact(state?.saves ?? 0)} />
                  {track.album ? <Info label="álbum" value={track.album} /> : null}
                  {track.released ? <Info label="lanzamiento" value={track.released} /> : null}
                </dl>

                <div className="mt-5 flex items-center gap-3 rounded-xl border border-line/80 bg-ink/50 px-3 py-2.5">
                  <StarIcon width={15} height={15} filled className="text-amber" />
                  <span className="font-mono text-[11.5px] text-bone">
                    {state?.aggregate.count
                      ? `${state.aggregate.average.toFixed(2)} / 5`
                      : "sin valoraciones"}
                  </span>
                  <span className="ml-auto flex items-center gap-3 text-muted">
                    <span className="flex items-center gap-1">
                      <HeartIcon width={13} height={13} filled={state?.liked} className={state?.liked ? "text-ember" : ""} />
                      {state?.likes ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <BookmarkIcon width={13} height={13} filled={state?.saved} className={state?.saved ? "text-mint" : ""} />
                      {state?.saves ?? 0}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <RatingPanel track={track} />

            {/* comment player */}
            <div className="panel rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-amber/40 bg-amber/10 text-amber">
                  <SpeakerIcon width={18} height={18} />
                </span>
                <div>
                  <p className="font-display text-[14px] font-bold text-bone">
                    Reproductor de comentarios
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                    {flatForSpeech.length} en cola de lectura
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSpeech}
                  disabled={!flatForSpeech.length}
                  className="flex items-center gap-2 rounded-full bg-amber px-4 py-2.5 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-bone disabled:opacity-40"
                >
                  {speaking ? <PauseIcon width={14} height={14} /> : <PlayIcon width={14} height={14} />}
                  {speaking ? "Pausar voz" : "Leer en voz alta"}
                </button>
                <button
                  type="button"
                  onClick={stopSpeaking}
                  disabled={!speaking && readIndex < 0}
                  className="rounded-full border border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-bone disabled:opacity-40"
                >
                  Detener
                </button>
                <div className="ml-auto flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    {speechRate.toFixed(1)}×
                  </span>
                  <input
                    type="range"
                    className="slider w-16"
                    min={0.6}
                    max={1.6}
                    step={0.1}
                    value={speechRate}
                    onChange={(event) => setSpeechRate(Number(event.target.value))}
                    aria-label="Velocidad de lectura"
                    style={{ ["--fill" as string]: `${((speechRate - 0.6) / 1) * 100}%` }}
                  />
                </div>
              </div>
              <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted/80">
                Usa la síntesis de voz del dispositivo (Android incluido) para escuchar el hilo
                mientras suena la música.
              </p>
            </div>
          </div>

          {/* right: thread */}
          <div>
            <div className="panel rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold text-ink"
                  style={{ background: `hsl(${identity.hue} 88% 62%)` }}
                >
                  {initials(identity.nickname || "A")}
                </span>
                <div className="flex-1">
                  <textarea
                    ref={composerRef}
                    value={draft}
                    maxLength={600}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void submit(replyTo);
                    }}
                    rows={2}
                    placeholder={
                      replyTo
                        ? "Escribe tu respuesta…"
                        : `¿Qué te hace sentir "${track.title}"? Escribe un comentario…`
                    }
                    className="w-full resize-none rounded-xl border border-line bg-ink/60 px-4 py-3 text-[14px] text-bone outline-none transition-colors placeholder:text-muted/60 focus:border-amber/70"
                  />
                  <div className="mt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void submit(replyTo)}
                      disabled={sending || !draft.trim()}
                      className="rounded-full bg-ember px-4 py-2 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber disabled:translate-y-0 disabled:opacity-40"
                    >
                      {sending ? "Publicando…" : replyTo ? "Responder" : "Comentar"}
                    </button>
                    {replyTo && (
                      <button
                        type="button"
                        onClick={() => setReplyTo(null)}
                        className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-bone"
                      >
                        cancelar respuesta
                      </button>
                    )}
                    <span className="ml-auto font-mono text-[10.5px] text-muted">
                      {draft.length}/600 · ⌘↵
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted">
                {state?.comments.length ?? 0} comentarios
              </p>
              <div className="flex items-center gap-1 rounded-full border border-line bg-panel/60 p-1">
                {(
                  [
                    { id: "recent", label: "Recientes" },
                    { id: "top", label: "Más votados" },
                  ] as { id: SortMode; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSort(item.id)}
                    aria-pressed={sort === item.id}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors duration-200 ${
                      sort === item.id ? "bg-bone text-ink" : "text-muted hover:text-bone"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {!state?.loaded && roots.length === 0 && (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-2xl border border-line/60 bg-panel/35 p-4"
                      style={{ animation: `blip 1.5s ${i * 0.12}s ease-in-out infinite` }}
                    >
                      <span className="h-9 w-9 shrink-0 rounded-full bg-line/70" />
                      <span className="flex-1 space-y-2">
                        <span className="block h-3 w-32 rounded bg-line/70" />
                        <span className="block h-3 w-4/5 rounded bg-line/50" />
                        <span className="block h-3 w-2/5 rounded bg-line/40" />
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {state?.loaded && roots.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line bg-panel/25 px-5 py-10 text-center text-[13.5px] text-muted">
                  Sé el primero en comentar esta pista.
                </p>
              )}
              {roots.map((comment, i) => {
                const indexInSpeech = flatForSpeech.findIndex((c) => c.id === comment.id);
                return (
                  <div key={comment.id}>
                    <CommentCard
                      comment={comment}
                      index={i}
                      active={speaking && readIndex === indexInSpeech}
                      onReply={() => {
                        setReplyTo(comment.id);
                        setDraft("");
                        composerRef.current?.focus();
                      }}
                      onLike={() => void likeComment(track, comment.id)}
                      onDelete={() => void deleteComment(track, comment.id)}
                      mine={comment.userId === identity.id}
                    />
                    {repliesOf(comment.id).map((reply, j) => {
                      const replyIndex = flatForSpeech.findIndex((c) => c.id === reply.id);
                      return (
                        <div key={reply.id} className="ml-6 mt-3 border-l border-line/70 pl-4 sm:ml-10">
                          <CommentCard
                            comment={reply}
                            index={j}
                            active={speaking && readIndex === replyIndex}
                            onReply={() => {
                              setReplyTo(comment.id);
                              composerRef.current?.focus();
                            }}
                            onLike={() => void likeComment(track, reply.id)}
                            onDelete={() => void deleteComment(track, reply.id)}
                            mine={reply.userId === identity.id}
                            compactView
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/70 bg-ink/40 px-3 py-2">
      <dt className="text-[9.5px] uppercase tracking-[0.18em] text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-[12px] text-bone" title={value}>
        {value}
      </dd>
    </div>
  );
}

function CommentCard({
  comment,
  index,
  active,
  onReply,
  onLike,
  onDelete,
  mine,
  compactView = false,
}: {
  comment: CommentItem;
  index: number;
  active: boolean;
  onReply: () => void;
  onLike: () => void;
  onDelete: () => void;
  mine: boolean;
  compactView?: boolean;
}) {
  return (
    <article
      id={`comment-${comment.id}`}
      className={`group relative rounded-2xl border p-4 transition-all duration-500 ${
        active
          ? "border-amber/70 bg-amber/[0.09] shadow-[0_0_40px_-14px_rgba(255,194,75,0.6)]"
          : "border-line/80 bg-panel/45 hover:border-line hover:bg-panel/70"
      }`}
      style={{ animation: `rise 0.5s ${Math.min(index, 6) * 45}ms cubic-bezier(0.16,1,0.3,1) both` }}
    >
      {active && (
        <span className="absolute -left-px top-4 h-8 w-[3px] rounded-full bg-amber" aria-hidden="true" />
      )}
      <div className="flex items-start gap-3">
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold text-ink"
          style={{ background: `hsl(${comment.hue} 85% 62%)` }}
        >
          {initials(comment.nickname)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13.5px] font-bold text-bone">{comment.nickname}</p>
            {comment.seed === 1 && (
              <span className="rounded-full border border-mint/40 bg-mint/10 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-mint">
                comunidad
              </span>
            )}
            <span className="font-mono text-[10.5px] text-muted">{timeAgo(comment.createdAt)}</span>
          </div>
          <p
            className={`mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed text-bone/85 ${
              compactView ? "text-[13.5px]" : ""
            }`}
          >
            {comment.body}
          </p>
          <div className="mt-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={onLike}
              aria-pressed={comment.likedByMe}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] transition-all duration-200 hover:-translate-y-0.5 ${
                comment.likedByMe
                  ? "border-ember/60 bg-ember/15 text-ember"
                  : "border-line text-muted hover:border-ember/50 hover:text-bone"
              }`}
            >
              <HeartIcon width={12} height={12} filled={comment.likedByMe} />
              {comment.likes}
            </button>
            <button
              type="button"
              onClick={onReply}
              className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[10.5px] text-muted transition-all duration-200 hover:-translate-y-0.5 hover:text-bone"
            >
              <ReplyIcon width={12} height={12} />
              Responder
            </button>
            {mine && (
              <button
                type="button"
                onClick={onDelete}
                className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 font-mono text-[10.5px] text-muted/70 transition-colors hover:border-rose/40 hover:text-rose"
              >
                <TrashIcon width={12} height={12} />
                Borrar
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
