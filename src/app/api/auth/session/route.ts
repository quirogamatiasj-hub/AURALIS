import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import {
  clearedSessionCookie,
  getAccountById,
  newSessionToken,
  originOf,
  providersStatus,
  readSession,
  saveAccountPrefs,
  sessionCookie,
  upsertAccount,
} from "@/lib/auth.server";
import type { AudioQuality } from "@/lib/quality";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = originOf(request);
  const session = readSession(request);
  const account = session ? await getAccountById(session.uid) : null;
  return Response.json(
    { account, providers: providersStatus(origin) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

interface PostBody {
  guestId?: string;
  nickname?: string;
  hue?: number;
  prefs?: AudioQuality;
}

export async function POST(request: Request) {
  let body: PostBody = {};
  try {
    body = (await request.json()) as PostBody;
  } catch {
    /* allow empty body */
  }

  const session = readSession(request);

  // Signed in: persist the sound-quality preferences for this account.
  if (session && body.prefs) {
    await saveAccountPrefs(session.uid, body.prefs);
    const account = await getAccountById(session.uid);
    return Response.json({ account });
  }

  const guestId = (body.guestId || "").trim().slice(0, 64);
  if (!guestId) {
    return Response.json({ error: "Falta la identidad local" }, { status: 400 });
  }

  const nickname = (body.nickname || "Oyente").trim().slice(0, 28) || "Oyente";
  const hue = Number.isFinite(body.hue) ? Math.round(Number(body.hue)) % 360 : 18;

  try {
    const { account, merged, isNew } = await upsertAccount({
      provider: "guest",
      providerUserId: guestId,
      nickname,
      hue,
      guestId,
    });

    // keep the legacy local profile row in sync
    await db
      .insert(profiles)
      .values({ id: account.id, nickname: account.nickname, hue: account.hue })
      .onConflictDoUpdate({
        target: profiles.id,
        set: { nickname: account.nickname, hue: account.hue, lastSeenAt: new Date() },
      })
      .catch(() => {});

    return Response.json(
      { account, merged, isNew },
      { headers: { "Set-Cookie": sessionCookie(newSessionToken(account)) } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "no se pudo crear la cuenta";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": clearedSessionCookie() } },
  );
}
