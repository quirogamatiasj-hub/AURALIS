import type { CommentItem, SocialSnapshot, Source, Track } from "./types";

export interface FeedResponse {
  feed: CommentItem[];
  top: (Track & { rating: number; ratingCount: number })[];
  stats: {
    listeners: number;
    comments: number;
    ratings: number;
    plays: number;
    reactions: number;
  } | null;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function getCatalog(params: {
  q?: string;
  genre?: string;
  source?: Source;
  limit?: number;
}): Promise<{ tracks: Track[]; source: Source }> {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.genre) search.set("genre", params.genre);
  if (params.source) search.set("source", params.source);
  if (params.limit) search.set("limit", String(params.limit));
  const res = await fetch(`/api/catalog?${search}`, { cache: "no-store" });
  return json<{ tracks: Track[]; source: Source }>(res);
}

export function streamUrl(track: Track, mode?: "redirect") {
  return `/api/stream/${track.source}/${encodeURIComponent(track.remoteId)}${
    mode ? `?mode=${mode}` : ""
  }`;
}

export async function getSnapshot(trackId: string, userId: string): Promise<SocialSnapshot> {
  const res = await fetch(
    `/api/social/${encodeURIComponent(trackId)}?userId=${encodeURIComponent(userId)}`,
    { cache: "no-store" },
  );
  return json<SocialSnapshot>(res);
}

export async function getFeed(userId: string): Promise<FeedResponse> {
  const res = await fetch(`/api/feed?userId=${encodeURIComponent(userId)}`, { cache: "no-store" });
  return json<FeedResponse>(res);
}

export async function getLibrary(
  userId: string,
  kind: "like" | "save" | "history",
): Promise<Track[]> {
  const res = await fetch(
    `/api/library?userId=${encodeURIComponent(userId)}&kind=${kind}`,
    { cache: "no-store" },
  );
  const data = await json<{ tracks: Track[] }>(res);
  return data.tracks;
}

type SocialPayload = Record<string, unknown>;

export async function postSocial<T = unknown>(payload: SocialPayload): Promise<T> {
  const res = await fetch("/api/social", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return json<T>(res);
}

export function trackMeta(track: Track) {
  return {
    id: track.id,
    source: track.source,
    remoteId: track.remoteId,
    title: track.title,
    artist: track.artist,
    artwork: track.artwork,
    genre: track.genre,
    duration: track.duration,
  };
}
