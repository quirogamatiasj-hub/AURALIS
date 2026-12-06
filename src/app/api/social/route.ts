import {
  addComment,
  deleteComment,
  recordPlay,
  setRating,
  toggleCommentLike,
  toggleReaction,
  upsertProfile,
  type TrackMeta,
} from "@/lib/social.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Payload = {
  action:
    | "react"
    | "rate"
    | "comment"
    | "commentLike"
    | "commentDelete"
    | "play"
    | "profile";
  userId?: string;
  trackId?: string;
  kind?: "like" | "save";
  stars?: number;
  body?: string;
  parentId?: string | null;
  commentId?: string;
  seconds?: number;
  nickname?: string;
  hue?: number;
  track?: TrackMeta;
};

function bad(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  let payload: Payload;
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return bad("JSON inválido");
  }

  const userId = (payload.userId || "").trim().slice(0, 64);
  if (!userId) return bad("Falta la identidad del oyente");

  try {
    switch (payload.action) {
      case "react": {
        if (!payload.trackId) return bad("Falta la pista");
        const kind = payload.kind === "save" ? "save" : "like";
        const result = await toggleReaction(userId, payload.trackId, kind, payload.track ?? { id: payload.trackId });
        return Response.json(result);
      }
      case "rate": {
        if (!payload.trackId) return bad("Falta la pista");
        const result = await setRating(
          userId,
          payload.trackId,
          Number(payload.stars ?? 0),
          payload.track ?? { id: payload.trackId },
        );
        return Response.json(result);
      }
      case "comment": {
        if (!payload.trackId) return bad("Falta la pista");
        const comment = await addComment({
          userId,
          nickname: (payload.nickname || "Oyente").slice(0, 28),
          hue: Number.isFinite(payload.hue) ? (payload.hue as number) : 18,
          trackId: payload.trackId,
          parentId: payload.parentId ?? null,
          body: payload.body || "",
          meta: payload.track ?? { id: payload.trackId },
        });
        return Response.json(comment, { status: 201 });
      }
      case "commentLike": {
        if (!payload.commentId) return bad("Falta el comentario");
        const result = await toggleCommentLike(payload.commentId, userId);
        return Response.json(result);
      }
      case "commentDelete": {
        if (!payload.commentId) return bad("Falta el comentario");
        const result = await deleteComment(payload.commentId, userId);
        return Response.json(result);
      }
      case "play": {
        if (!payload.trackId) return bad("Falta la pista");
        const result = await recordPlay(
          userId,
          payload.trackId,
          Number(payload.seconds ?? 0),
          payload.track ?? { id: payload.trackId },
        );
        return Response.json(result);
      }
      case "profile": {
        const result = await upsertProfile(
          userId,
          (payload.nickname || "Oyente").slice(0, 28),
          Number.isFinite(payload.hue) ? (payload.hue as number) : 18,
        );
        return Response.json(result);
      }
      default:
        return bad("Acción desconocida");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "error interno";
    return Response.json({ error: message }, { status: 400 });
  }
}
