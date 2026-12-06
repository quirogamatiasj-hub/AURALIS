import { resolveStreamUrl } from "@/lib/catalog.server";
import type { Source } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ source: string; id: string }> };

/**
 * Streams a track through our own origin.
 * Being same-origin is what lets the Web Audio analyser feed the 3D visualiser.
 * Range requests are forwarded so seeking works instantly.
 * `?mode=redirect` returns the resolved CDN url instead (used as a fallback).
 */
export async function GET(request: Request, ctx: Ctx) {
  const { source, id } = await ctx.params;
  const src: Source = source === "deezer" ? "deezer" : "audius";
  const url = new URL(request.url);

  try {
    const upstream = await resolveStreamUrl(src, decodeURIComponent(id));

    if (url.searchParams.get("mode") === "redirect") {
      return new Response(null, { status: 302, headers: { Location: upstream } });
    }

    const range = request.headers.get("range");
    const res = await fetch(upstream, {
      redirect: "follow",
      headers: {
        ...(range ? { Range: range } : {}),
        "User-Agent": "AURALIS/1.0",
      },
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok && res.status !== 206) {
      res.body?.cancel().catch(() => {});
      return Response.json({ error: `stream no disponible (${res.status})` }, { status: 502 });
    }

    const headers = new Headers();
    headers.set("Content-Type", res.headers.get("content-type") || "audio/mpeg");
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "no-store");
    const length = res.headers.get("content-length");
    if (length) headers.set("Content-Length", length);
    const contentRange = res.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    return new Response(res.body, { status: res.status, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error de stream";
    return Response.json({ error: message }, { status: 502 });
  }
}
