import { getSnapshot } from "@/lib/social.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ trackId: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { trackId } = await ctx.params;
  const userId = new URL(request.url).searchParams.get("userId") || "anon";
  try {
    const snapshot = await getSnapshot(decodeURIComponent(trackId), userId);
    return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "no disponible";
    return Response.json({ error: message }, { status: 500 });
  }
}
