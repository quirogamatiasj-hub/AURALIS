import { profiles } from "@/db/schema";
import { db } from "@/db";
import {
  appleConfig,
  clearedOauthCookie,
  exchangeAppleCode,
  exchangeGoogleCode,
  googleConfig,
  newSessionToken,
  originOf,
  readCookie,
  sessionCookie,
  upsertAccount,
  verifyToken,
  OAUTH_COOKIE,
  type IdTokenClaims,
} from "@/lib/auth.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ provider: string }> };

interface StateToken {
  state: string;
  nonce: string;
  provider: string;
  guestId?: string;
}

export const GET = (request: Request, ctx: Ctx) => handle(request, ctx);
export const POST = (request: Request, ctx: Ctx) => handle(request, ctx);

async function handle(request: Request, ctx: Ctx) {
  const { provider } = await ctx.params;
  const origin = originOf(request);

  if (provider !== "google" && provider !== "apple") {
    return Response.json({ error: "Proveedor no soportado" }, { status: 404 });
  }

  const params = await readParams(request);
  const failure = (reason: string, status = 400) =>
    Response.json(
      { error: reason, provider },
      {
        status,
        headers: { "Set-Cookie": clearedOauthCookie() },
      },
    );

  if (params.get("error")) {
    return redirect(origin, `/?cuenta=${provider}&auth=cancelado`);
  }

  const code = params.get("code");
  const state = params.get("state");
  if (!code) return failure("Falta el código de autorización");

  const stored = verifyToken<StateToken>(readCookie(request, OAUTH_COOKIE));
  if (!stored || stored.provider !== provider) return failure("Sesión de OAuth caducada", 401);
  if (state && stored.state !== state) return failure("El state no coincide (posible CSRF)", 401);

  try {
    let claims: IdTokenClaims;
    let appleName: { firstName?: string; lastName?: string } | null = null;

    if (provider === "google") {
      const config = googleConfig(origin);
      if (!config) return failure("Google no está configurado en este servidor", 501);
      claims = (await exchangeGoogleCode(code, config)).claims;
    } else {
      const config = appleConfig(origin);
      if (!config) return failure("Apple no está configurado en este servidor", 501);
      claims = (await exchangeAppleCode(code, config)).claims;
      const rawUser = params.get("user");
      if (rawUser) {
        try {
          const parsed = JSON.parse(rawUser) as { name?: { firstName?: string; lastName?: string } };
          appleName = parsed.name ?? null;
        } catch {
          appleName = null;
        }
      }
    }

    const email = claims.email ?? null;
    const nickname =
      claims.name ||
      [appleName?.firstName, appleName?.lastName].filter(Boolean).join(" ") ||
      (email ? email.split("@")[0] : provider === "apple" ? "Usuario de Apple" : "Oyente");

    const { account, merged } = await upsertAccount({
      provider,
      providerUserId: claims.sub ?? null,
      email,
      emailVerified: claims.email_verified === true || claims.email_verified === "true",
      nickname: nickname.slice(0, 28),
      avatarUrl: claims.picture ?? null,
      hue: hashHue(claims.sub || email || nickname),
      guestId: stored.guestId ?? null,
    });

    await db
      .insert(profiles)
      .values({ id: account.id, nickname: account.nickname, hue: account.hue })
      .onConflictDoUpdate({
        target: profiles.id,
        set: { nickname: account.nickname, hue: account.hue, lastSeenAt: new Date() },
      })
      .catch(() => {});

    const headers = new Headers();
    headers.append("Set-Cookie", sessionCookie(newSessionToken(account)));
    headers.append("Set-Cookie", clearedOauthCookie());
    headers.set("Location", `${origin}/?cuenta=${provider}&fusion=${merged}`);
    headers.set("Cache-Control", "no-store");
    return new Response(null, { status: 302, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "fallo de autenticación";
    return redirect(
      origin,
      `/?cuenta=${provider}&auth=${encodeURIComponent(message.slice(0, 90))}`,
    );
  }
}

async function readParams(request: Request): Promise<URLSearchParams> {
  if (request.method === "POST") {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      return new URLSearchParams(await request.text());
    }
    try {
      const form = await request.formData();
      const params = new URLSearchParams();
      form.forEach((value, key) => params.set(key, String(value)));
      return params;
    } catch {
      return new URLSearchParams();
    }
  }
  return new URL(request.url).searchParams;
}

function redirect(origin: string, path: string) {
  return new Response(null, {
    status: 302,
    headers: { Location: `${origin}${path}`, "Set-Cookie": clearedOauthCookie() },
  });
}

function hashHue(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) % 360;
  return hash;
}
