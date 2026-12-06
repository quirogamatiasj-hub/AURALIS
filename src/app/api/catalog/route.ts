import { NextResponse } from "next/server";
import { getSearch, getTrending } from "@/lib/catalog.server";
import type { Source } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseSource(value: string | null): Source {
  return value === "deezer" ? "deezer" : "audius";
}

function clamp(value: string | null, fallback: number, max: number) {
  const n = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(max, n));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();
  const source = parseSource(url.searchParams.get("source"));
  const genre = url.searchParams.get("genre") || "Todo";
  const limit = clamp(url.searchParams.get("limit"), q ? 24 : 30, 60);

  try {
    const result = q
      ? await getSearch(source, q, limit)
      : await getTrending(source, genre, limit);
    return NextResponse.json(
      { tracks: result.tracks, source: result.source, query: q, genre },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "catálogo no disponible";
    return NextResponse.json({ tracks: [], error: message }, { status: 502 });
  }
}
