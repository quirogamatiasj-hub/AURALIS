import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  commentLikes,
  comments,
  plays,
  profiles,
  ratings,
  reactions,
  tracks,
  trackStats,
} from "@/db/schema";
import type { CommentItem, RatingAggregate, Track } from "@/lib/types";

export interface TrackMeta {
  id?: string;
  source?: string;
  remoteId?: string;
  title?: string;
  artist?: string;
  artwork?: string;
  genre?: string;
  duration?: number;
}

/** Keeps a local copy of track metadata so the library can render offline data. */
export async function ensureTrack(meta: TrackMeta): Promise<void> {
  if (!meta.id || !meta.title) return;
  const [source, remoteId] = meta.id.split(":");
  try {
    await db
      .insert(tracks)
      .values({
        id: meta.id,
        source: source || meta.source || "audius",
        remoteId: remoteId || meta.remoteId || meta.id,
        title: meta.title,
        artist: meta.artist || "Artista desconocido",
        artwork: meta.artwork || null,
        genre: meta.genre || null,
        duration: Number(meta.duration ?? 0),
      })
      .onConflictDoUpdate({
        target: tracks.id,
        set: {
          title: meta.title,
          // partial payloads must never wipe metadata we already know
          artist: sql`coalesce(nullif(excluded.artist, ''), ${tracks.artist})`,
          artwork: sql`coalesce(excluded.artwork, ${tracks.artwork})`,
          genre: sql`coalesce(excluded.genre, ${tracks.genre})`,
          duration: sql`coalesce(nullif(excluded.duration, 0), ${tracks.duration})`,
        },
      });
  } catch {
    /* metadata cache is best effort */
  }
}

async function trackMetaById(trackId: string) {
  const rows = await db.select().from(tracks).where(eq(tracks.id, trackId)).limit(1);
  return rows[0];
}

export async function getAggregate(trackId: string): Promise<RatingAggregate> {
  const rows = await db
    .select({ stars: ratings.stars })
    .from(ratings)
    .where(eq(ratings.trackId, trackId));
  const distribution = [0, 0, 0, 0, 0];
  let total = 0;
  for (const r of rows) {
    const s = Math.max(1, Math.min(5, r.stars));
    distribution[s - 1] += 1;
    total += s;
  }
  return {
    count: rows.length,
    average: rows.length ? Number((total / rows.length).toFixed(2)) : 0,
    distribution,
  };
}

export async function getSnapshot(trackId: string, userId: string) {
  const [aggregate, commentRows, reactionRows, myRows, statRows] = await Promise.all([
    getAggregate(trackId),
    db
      .select({
        id: comments.id,
        userId: comments.userId,
        nickname: comments.nickname,
        hue: comments.hue,
        trackId: comments.trackId,
        parentId: comments.parentId,
        body: comments.body,
        seed: comments.seed,
        createdAt: comments.createdAt,
        likes: sql<number>`(select count(*)::int from ${commentLikes} where ${commentLikes.commentId} = ${comments.id})`,
        likedByMe: sql<boolean>`exists(select 1 from ${commentLikes} where ${commentLikes.commentId} = ${comments.id} and ${commentLikes.userId} = ${userId})`,
      })
      .from(comments)
      .where(eq(comments.trackId, trackId))
      .orderBy(desc(comments.createdAt))
      .limit(200),
    db
      .select({ kind: reactions.kind, count: sql<number>`count(*)::int` })
      .from(reactions)
      .where(eq(reactions.trackId, trackId))
      .groupBy(reactions.kind),
    db
      .select({ kind: reactions.kind })
      .from(reactions)
      .where(and(eq(reactions.trackId, trackId), eq(reactions.userId, userId))),
    db.select().from(trackStats).where(eq(trackStats.trackId, trackId)).limit(1),
  ]);

  const myRatingRow = await db
    .select({ stars: ratings.stars })
    .from(ratings)
    .where(and(eq(ratings.trackId, trackId), eq(ratings.userId, userId)))
    .limit(1);

  const meta = await trackMetaById(trackId);
  const counts: Record<string, number> = { like: 0, save: 0 };
  for (const r of reactionRows) counts[r.kind] = r.count;

  const enriched: CommentItem[] = commentRows.map((c) => ({
    ...c,
    trackTitle: meta?.title,
    trackArtist: meta?.artist,
    artwork: meta?.artwork,
    createdAt: c.createdAt.toISOString(),
  }));

  return {
    trackId,
    aggregate,
    myRating: myRatingRow[0]?.stars ?? 0,
    liked: myRows.some((r) => r.kind === "like"),
    saved: myRows.some((r) => r.kind === "save"),
    likes: counts.like ?? 0,
    saves: counts.save ?? 0,
    plays: statRows[0]?.plays ?? 0,
    comments: enriched,
    meta: meta
      ? {
          title: meta.title,
          artist: meta.artist,
          artwork: meta.artwork,
          genre: meta.genre,
          duration: meta.duration,
          source: meta.source,
        }
      : null,
  };
}

export async function toggleReaction(
  userId: string,
  trackId: string,
  kind: "like" | "save",
  meta: TrackMeta,
) {
  await ensureTrack({ ...meta, id: trackId });
  const existing = await db
    .select()
    .from(reactions)
    .where(and(eq(reactions.userId, userId), eq(reactions.trackId, trackId), eq(reactions.kind, kind)))
    .limit(1);

  if (existing.length) {
    await db
      .delete(reactions)
      .where(
        and(eq(reactions.userId, userId), eq(reactions.trackId, trackId), eq(reactions.kind, kind)),
      );
  } else {
    await db.insert(reactions).values({ userId, trackId, kind });
  }
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reactions)
    .where(and(eq(reactions.trackId, trackId), eq(reactions.kind, kind)));
  return { active: existing.length === 0, count: rows[0]?.count ?? 0 };
}

export async function setRating(
  userId: string,
  trackId: string,
  stars: number,
  meta: TrackMeta,
) {
  const value = Math.max(0, Math.min(5, Math.round(stars)));
  await ensureTrack({ ...meta, id: trackId });
  if (value === 0) {
    await db
      .delete(ratings)
      .where(and(eq(ratings.userId, userId), eq(ratings.trackId, trackId)));
  } else {
    await db
      .insert(ratings)
      .values({ userId, trackId, stars: value })
      .onConflictDoUpdate({ target: [ratings.userId, ratings.trackId], set: { stars: value, updatedAt: new Date() } });
  }
  const aggregate = await getAggregate(trackId);
  return { myRating: value, aggregate };
}

export async function addComment(input: {
  userId: string;
  nickname: string;
  hue: number;
  trackId: string;
  parentId?: string | null;
  body: string;
  meta: TrackMeta;
}) {
  const body = input.body.trim().slice(0, 600);
  if (!body) throw new Error("El comentario está vacío");
  await ensureTrack({ ...input.meta, id: input.trackId });
  await db
    .insert(profiles)
    .values({ id: input.userId, nickname: input.nickname, hue: input.hue })
    .onConflictDoUpdate({
      target: profiles.id,
      set: { nickname: input.nickname, hue: input.hue, lastSeenAt: new Date() },
    });

  const id = randomUUID();
  await db.insert(comments).values({
    id,
    userId: input.userId,
    nickname: input.nickname,
    hue: input.hue,
    trackId: input.trackId,
    parentId: input.parentId ?? null,
    body,
  });

  const meta = await trackMetaById(input.trackId);
  return {
    id,
    userId: input.userId,
    nickname: input.nickname,
    hue: input.hue,
    trackId: input.trackId,
    trackTitle: meta?.title,
    trackArtist: meta?.artist,
    artwork: meta?.artwork,
    parentId: input.parentId ?? null,
    body,
    seed: 0,
    likes: 0,
    likedByMe: false,
    createdAt: new Date().toISOString(),
  } satisfies CommentItem;
}

export async function toggleCommentLike(commentId: string, userId: string) {
  const existing = await db
    .select()
    .from(commentLikes)
    .where(and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, userId)))
    .limit(1);
  if (existing.length) {
    await db
      .delete(commentLikes)
      .where(and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, userId)));
  } else {
    await db.insert(commentLikes).values({ commentId, userId });
  }
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(commentLikes)
    .where(eq(commentLikes.commentId, commentId));
  return { liked: existing.length === 0, likes: rows[0]?.count ?? 0 };
}

export async function deleteComment(commentId: string, userId: string) {
  const row = await db
    .select({ userId: comments.userId })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);
  if (!row.length) throw new Error("Comentario inexistente");
  if (row[0].userId !== userId) throw new Error("Solo puedes borrar tus comentarios");
  await db.delete(commentLikes).where(eq(commentLikes.commentId, commentId));
  await db.delete(comments).where(eq(comments.parentId, commentId));
  await db.delete(comments).where(eq(comments.id, commentId));
  return { deleted: true };
}

export async function recordPlay(
  userId: string,
  trackId: string,
  seconds: number,
  meta: TrackMeta,
) {
  await ensureTrack({ ...meta, id: trackId });
  await db.insert(plays).values({
    id: randomUUID(),
    userId,
    trackId,
    seconds: Math.max(0, Math.round(seconds)),
  });
  await db
    .insert(trackStats)
    .values({ trackId, plays: 1, seconds: Math.max(0, seconds) })
    .onConflictDoUpdate({
      target: trackStats.trackId,
      set: {
        plays: sql`${trackStats.plays} + 1`,
        seconds: sql`${trackStats.seconds} + ${Math.max(0, seconds)}`,
      },
    });
  const rows = await db
    .select({ plays: trackStats.plays })
    .from(trackStats)
    .where(eq(trackStats.trackId, trackId))
    .limit(1);
  return { plays: rows[0]?.plays ?? 1 };
}

export async function upsertProfile(id: string, nickname: string, hue: number) {
  await db
    .insert(profiles)
    .values({ id, nickname: nickname.slice(0, 28), hue: Math.round(hue) % 360 })
    .onConflictDoUpdate({
      target: profiles.id,
      set: { nickname: nickname.slice(0, 28), hue: Math.round(hue) % 360, lastSeenAt: new Date() },
    });
  return { ok: true };
}

function rowToTrack(row: typeof tracks.$inferSelect, extra?: Record<string, unknown>): Track {
  return {
    id: row.id,
    source: (row.source as Track["source"]) ?? "audius",
    remoteId: row.remoteId,
    title: row.title,
    artist: row.artist,
    artwork: row.artwork ?? "",
    genre: row.genre ?? "—",
    duration: row.duration ?? 0,
    ...extra,
  };
}

export async function getLibrary(userId: string, kind: "like" | "save" | "history") {
  if (kind === "history") {
    const rows = await db
      .select({
        trackId: plays.trackId,
        count: sql<number>`count(*)::int`,
        last: sql<string>`max(${plays.createdAt})`,
      })
      .from(plays)
      .where(eq(plays.userId, userId))
      .groupBy(plays.trackId)
      .orderBy(desc(sql`max(${plays.createdAt})`))
      .limit(60);
    if (!rows.length) return [];
    const metas = await db
      .select()
      .from(tracks)
      .where(inArray(tracks.id, rows.map((r) => r.trackId)));
    const map = new Map(metas.map((m) => [m.id, m]));
    return rows
      .map((r) => {
        const meta = map.get(r.trackId);
        return meta ? rowToTrack(meta, { plays: r.count }) : null;
      })
      .filter((t): t is Track => Boolean(t));
  }

  const rows = await db
    .select({ trackId: reactions.trackId, createdAt: reactions.createdAt })
    .from(reactions)
    .where(and(eq(reactions.userId, userId), eq(reactions.kind, kind)))
    .orderBy(desc(reactions.createdAt))
    .limit(120);
  if (!rows.length) return [];
  const metas = await db
    .select()
    .from(tracks)
    .where(inArray(tracks.id, rows.map((r) => r.trackId)));
  const map = new Map(metas.map((m) => [m.id, m]));
  return rows
    .map((r) => {
      const meta = map.get(r.trackId);
      return meta ? rowToTrack(meta) : null;
    })
    .filter((t): t is Track => Boolean(t));
}

export async function getCommunityFeed(userId: string, limit = 14) {
  const rows = await db
    .select({
      id: comments.id,
      userId: comments.userId,
      nickname: comments.nickname,
      hue: comments.hue,
      trackId: comments.trackId,
      parentId: comments.parentId,
      body: comments.body,
      seed: comments.seed,
      createdAt: comments.createdAt,
      likes: sql<number>`(select count(*)::int from ${commentLikes} where ${commentLikes.commentId} = ${comments.id})`,
      likedByMe: sql<boolean>`exists(select 1 from ${commentLikes} where ${commentLikes.commentId} = ${comments.id} and ${commentLikes.userId} = ${userId})`,
      title: tracks.title,
      artist: tracks.artist,
      artwork: tracks.artwork,
    })
    .from(comments)
    .leftJoin(tracks, eq(tracks.id, comments.trackId))
    .orderBy(desc(comments.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    nickname: r.nickname,
    hue: r.hue,
    trackId: r.trackId,
    trackTitle: r.title,
    trackArtist: r.artist,
    artwork: r.artwork,
    parentId: r.parentId,
    body: r.body,
    seed: r.seed,
    likes: r.likes,
    likedByMe: r.likedByMe,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getTopRated(limit = 6) {
  const rows = await db
    .select({
      trackId: ratings.trackId,
      average: sql<number>`avg(${ratings.stars})::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(ratings)
    .groupBy(ratings.trackId)
    .orderBy(desc(sql`avg(${ratings.stars})`), desc(sql`count(*)`))
    .limit(limit);
  if (!rows.length) return [];
  const metas = await db
    .select()
    .from(tracks)
    .where(inArray(tracks.id, rows.map((r) => r.trackId)));
  const map = new Map(metas.map((m) => [m.id, m]));
  return rows
    .map((r) => {
      const meta = map.get(r.trackId);
      return meta
        ? rowToTrack(meta, {
            rating: Number(r.average.toFixed(2)),
            ratingCount: r.count,
          })
        : null;
    })
    .filter((t): t is Track & { rating: number; ratingCount: number } => Boolean(t));
}

export async function getStats() {
  const [listeners, commentsCount, ratingsCount, playsCount, reactionsCount] = await Promise.all([
    db.select({ v: sql<number>`count(*)::int` }).from(profiles),
    db.select({ v: sql<number>`count(*)::int` }).from(comments),
    db.select({ v: sql<number>`count(*)::int` }).from(ratings),
    db.select({ v: sql<number>`coalesce(sum(${trackStats.plays}),0)::int` }).from(trackStats),
    db.select({ v: sql<number>`count(*)::int` }).from(reactions),
  ]);
  return {
    listeners: listeners[0]?.v ?? 0,
    comments: commentsCount[0]?.v ?? 0,
    ratings: ratingsCount[0]?.v ?? 0,
    plays: playsCount[0]?.v ?? 0,
    reactions: reactionsCount[0]?.v ?? 0,
  };
}

/* ------------------------------------------------------------------ */
/* Community seed — keeps the feed alive on a fresh database           */
/* ------------------------------------------------------------------ */

let seeded = false;

export async function ensureSeed(chart: Track[]) {
  if (seeded) return;
  seeded = true;
  try {
    const existing = await db.select({ v: sql<number>`count(*)::int` }).from(comments);
    if ((existing[0]?.v ?? 0) > 0) return;
    if (!chart.length) return;

    const personas = [
      { id: "seed-luz", nickname: "LuzVega", hue: 18 },
      { id: "seed-bruno", nickname: "BrunoK", hue: 168 },
      { id: "seed-nadia", nickname: "NadiaFM", hue: 42 },
      { id: "seed-tavo", nickname: "Tavo_Riddim", hue: 320 },
      { id: "seed-kenji", nickname: "Kenji.wav", hue: 200 },
    ];

    const bodies = [
      "El bajo de este tema me voló la cabeza, la visualización 3D lo hace sentir en vivo.",
      "Lo puse en el bus con audífonos y se me pasó el trayecto entero. Guardado.",
      "Segundo 0:45 — ese quiebre vale toda la canción.",
      "La mezcla está limpia pero le subiría un pelo a las voces. Aun así, repe.",
      "Vengo del feed de la comunidad y no me arrepiento. 5 estrellas.",
      "Perfecta para programar de madrugada, entra directo a mi biblioteca.",
      "Alguien sabe si hay una versión extendida? Esto se queda corto.",
      "Se me pone la piel de gallina cada vez que entra el sinte del final.",
    ];

    const picks = chart.slice(0, Math.min(6, chart.length));
    for (const [index, track] of picks.entries()) {
      await ensureTrack(track);
      const count = index < 3 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const persona = personas[(index + i) % personas.length];
        const body = bodies[(index * 3 + i) % bodies.length];
        const id = randomUUID();
        const createdAt = new Date(Date.now() - (index * 7 + i * 2 + 1) * 3_600_000);
        await db.insert(comments).values({
          id,
          userId: persona.id,
          nickname: persona.nickname,
          hue: persona.hue,
          trackId: track.id,
          parentId: null,
          body,
          seed: 1,
          createdAt,
        });
        const likers = personas.filter((_, j) => j % 2 === i % 2).slice(0, 2 + (i % 3));
        for (const liker of likers) {
          await db
            .insert(commentLikes)
            .values({ commentId: id, userId: liker.id, createdAt })
            .onConflictDoNothing();
        }
        await db
          .insert(ratings)
          .values({ userId: persona.id, trackId: track.id, stars: 3 + ((index + i) % 3), createdAt })
          .onConflictDoNothing();
      }
      await db
        .insert(trackStats)
        .values({ trackId: track.id, plays: 12 + index * 7, seconds: (12 + index * 7) * track.duration })
        .onConflictDoNothing();
    }
  } catch {
    seeded = false;
  }
}
