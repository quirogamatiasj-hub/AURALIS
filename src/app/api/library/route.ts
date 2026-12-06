import { getLibrary } from "@/lib/social.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const userId = url.searchParams.get("userId") || "";
  const raw = url.searchParams.get("kind") || "like";
  const kind = raw === "save" || raw === "history" ? raw : "like";
  if (!userId) return Response.json({ tracks: [] });

  try {
    const tracks = await getLibrary(userId, kind);
    return Response.json({ tracks, kind }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "biblioteca no disponible";
    return Response.json({ tracks: [], error: message }, { status: 500 });
  }
}
