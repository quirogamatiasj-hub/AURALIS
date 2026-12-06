import type { Source, Track } from "./types";

export const APP_NAME = "AURALIS";
const AUDIUS_HOST = "https://api.audius.co";
const UA = `${APP_NAME}/1.0 (music discovery app)`;

const timeout = (ms: number) => AbortSignal.timeout(ms);

export async function fetchJson<T>(url: string, ms = 14000): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: timeout(ms),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`upstream ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */
/* Audius — full length, freely streamable tracks                      */
/* ------------------------------------------------------------------ */

interface AudiusTrack {
  id: string;
  title: string;
  duration: number;
  genre?: string | null;
  mood?: string | null;
  release_date?: string | null;
  play_count?: number;
  favorite_count?: number;
  repost_count?: number;
  comment_count?: number;
  is_streamable?: boolean;
  artwork?: Record<string, string> | null;
  user?: { name?: string; handle?: string } | null;
}

function mapAudius(t: AudiusTrack): Track {
  const art = t.artwork ?? {};
  return {
    id: `audius:${t.id}`,
    source: "audius",
    remoteId: t.id,
    title: t.title || "Sin título",
    artist: t.user?.name || t.user?.handle || "Artista desconocido",
    artwork: art["480x480"] || art["150x150"] || art["1000x1000"] || "",
    genre: t.genre || "—",
    duration: Math.round(t.duration ?? 0),
    plays: t.play_count ?? 0,
    likes: t.favorite_count ?? 0,
    released: (t.release_date || "").slice(0, 10) || undefined,
    explicit: false,
  };
}

export async function audiusTrending(genre: string, limit: number): Promise<Track[]> {
  const params = new URLSearchParams({ app_name: APP_NAME, limit: String(limit), time: "week" });
  if (genre && genre !== "Todo") params.set("genre", genre);
  const json = await fetchJson<{ data: AudiusTrack[] }>(
    `${AUDIUS_HOST}/v1/tracks/trending?${params}`,
  );
  return (json.data || []).filter((t) => t.is_streamable !== false).map(mapAudius);
}

export async function audiusSearch(query: string, limit: number): Promise<Track[]> {
  const params = new URLSearchParams({ app_name: APP_NAME, query, limit: String(limit) });
  const json = await fetchJson<{ data: AudiusTrack[] }>(
    `${AUDIUS_HOST}/v1/tracks/search?${params}`,
  );
  return (json.data || []).filter((t) => t.is_streamable !== false).map(mapAudius);
}

/* ------------------------------------------------------------------ */
/* Deezer — official 30s previews + global charts                      */
/* ------------------------------------------------------------------ */

interface DeezerTrack {
  id: number;
  title: string;
  title_short?: string;
  duration: number;
  preview?: string;
  explicit_lyrics?: boolean;
  rank?: number;
  album?: { title?: string; cover_medium?: string; cover_big?: string; cover?: string };
  artist?: { name?: string };
}

function mapDeezer(t: DeezerTrack): Track {
  const cover = t.album?.cover_medium || t.album?.cover_big || t.album?.cover || "";
  return {
    id: `deezer:${t.id}`,
    source: "deezer",
    remoteId: String(t.id),
    title: t.title || t.title_short || "Sin título",
    artist: t.artist?.name || "Artista desconocido",
    artwork: cover.replace(/^http:\/\//, "https://"),
    genre: t.album?.title ? t.album.title : "Chart",
    duration: Math.round(t.duration ?? 30),
    album: t.album?.title,
    plays: t.rank ?? 0,
    explicit: Boolean(t.explicit_lyrics),
  };
}

export async function deezerChart(limit: number): Promise<Track[]> {
  const json = await fetchJson<{ tracks?: { data?: DeezerTrack[] } }>(
    `https://api.deezer.com/chart?limit=${limit}`,
  );
  return (json.tracks?.data || []).filter((t) => t.preview).map(mapDeezer);
}

export async function deezerSearch(query: string, limit: number): Promise<Track[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  const json = await fetchJson<{ data?: DeezerTrack[] }>(
    `https://api.deezer.com/search?${params}`,
  );
  return (json.data || []).filter((t) => t.preview).map(mapDeezer);
}

/* ------------------------------------------------------------------ */
/* Unified helpers                                                     */
/* ------------------------------------------------------------------ */

const trendingCache = new Map<string, { at: number; value: { tracks: Track[]; source: Source } }>();
const TRENDING_TTL = 90_000;

export async function getTrending(
  source: Source,
  genre: string,
  limit: number,
): Promise<{ tracks: Track[]; source: Source }> {
  const key = `${source}|${genre}|${limit}`;
  const cached = trendingCache.get(key);
  if (cached && Date.now() - cached.at < TRENDING_TTL) return cached.value;

  const value = await loadTrending(source, genre, limit);
  trendingCache.set(key, { at: Date.now(), value });
  return value;
}

async function loadTrending(
  source: Source,
  genre: string,
  limit: number,
): Promise<{ tracks: Track[]; source: Source }> {
  if (source === "deezer") {
    const chart = await deezerChart(limit);
    if (chart.length) return { tracks: chart, source };
    throw new Error("deezer chart empty");
  }
  const list = await audiusTrending(genre, limit);
  if (list.length) return { tracks: list, source };
  // graceful fallback so the app never shows an empty catalogue
  return { tracks: await deezerChart(limit), source: "deezer" };
}

export async function getSearch(
  source: Source,
  query: string,
  limit: number,
): Promise<{ tracks: Track[]; source: Source }> {
  if (source === "deezer") return { tracks: await deezerSearch(query, limit), source };
  const list = await audiusSearch(query, limit);
  if (list.length) return { tracks: list, source };
  return { tracks: await deezerSearch(query, limit), source: "deezer" };
}

/** Resolves a playable byte URL for a track, following every redirect. */
const previewCache = new Map<string, { url: string; at: number }>();

export async function resolveStreamUrl(source: Source, remoteId: string): Promise<string> {
  if (source === "deezer") {
    const cached = previewCache.get(remoteId);
    if (cached && Date.now() - cached.at < 240_000) return cached.url;
    const json = await fetchJson<DeezerTrack>(`https://api.deezer.com/track/${remoteId}`);
    if (!json.preview) throw new Error("no preview available");
    const url = json.preview.replace(/^http:\/\//, "https://");
    previewCache.set(remoteId, { url, at: Date.now() });
    return url;
  }
  const params = new URLSearchParams({ app_name: APP_NAME });
  const url = `${AUDIUS_HOST}/v1/tracks/${encodeURIComponent(remoteId)}/stream?${params}`;
  return followRedirects(url);
}

export async function followRedirects(start: string, max = 5): Promise<string> {
  let current = start;
  for (let i = 0; i < max; i++) {
    const res = await fetch(current, {
      redirect: "manual",
      headers: { "User-Agent": UA },
      signal: timeout(15000),
    });
    const location = res.headers.get("location");
    res.body?.cancel().catch(() => {});
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    return current;
  }
  return current;
}
