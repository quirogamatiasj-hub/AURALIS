import { audiusTrending, deezerChart } from "@/lib/catalog.server";
import type { Track } from "@/lib/types";
import { ensureSeed, getCommunityFeed, getStats, getTopRated } from "@/lib/social.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const userId = url.searchParams.get("userId") || "anon";

  try {
    // On a fresh database we seed a living community feed from the real chart.
    const existing = await getCommunityFeed(userId, 1);
    if (!existing.length) {
      try {
        // Seed on the very same tracks the catalogue shows, so the wall feels alive.
        const seedList: Track[] = [];
        try {
          seedList.push(...(await audiusTrending("Todo", 4)));
        } catch {
          /* keep going with the backup source */
        }
        try {
          seedList.push(...(await deezerChart(4)));
        } catch {
          /* keep going with the primary source */
        }
        if (seedList.length) await ensureSeed(seedList);
      } catch {
        /* seeding is best effort */
      }
    }

    const [feed, top, stats] = await Promise.all([
      getCommunityFeed(userId, 14),
      getTopRated(6),
      getStats(),
    ]);

    return Response.json(
      { feed, top, stats },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "feed no disponible";
    return Response.json({ feed: [], top: [], stats: null, error: message }, { status: 500 });
  }
}
