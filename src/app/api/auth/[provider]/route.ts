import { randomUUID } from "node:crypto";
import {
  appleAuthUrl,
  appleConfig,
  googleAuthUrl,
  googleConfig,
  oauthCookie,
  originOf,
  providersStatus,
  readCookie,
  signToken,
} from "@/lib/auth.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ provider: string }> };

/** Starts the OAuth dance for `google` or `apple`. */
export async function GET(request: Request, ctx: Ctx) {
  const { provider } = await ctx.params;
  const origin = originOf(request);

  if (provider !== "google" && provider !== "apple") {
    return Response.json({ error: "Proveedor no soportado" }, { status: 404 });
  }

  const state = randomUUID();
  const nonce = randomUUID();
  const guestId =
    new URL(request.url).searchParams.get("guest")?.slice(0, 64) ||
    readCookie(request, "auralis_guest") ||
    undefined;
  const token = signToken({ state, nonce, provider, guestId }, 60 * 10);

  if (provider === "google") {
    const config = googleConfig(origin);
    if (!config) return notConfigured(origin, provider);
    return new Response(null, {
      status: 302,
      headers: {
        Location: googleAuthUrl(config, state, nonce),
        "Set-Cookie": oauthCookie(token),
        "Cache-Control": "no-store",
      },
    });
  }

  const config = appleConfig(origin);
  if (!config) return notConfigured(origin, provider);
  return new Response(null, {
    status: 302,
    headers: {
      Location: appleAuthUrl(config, state, nonce),
      "Set-Cookie": oauthCookie(token),
      "Cache-Control": "no-store",
    },
  });
}

function notConfigured(origin: string, provider: "google" | "apple") {
  const status = providersStatus(origin)[provider];
  return Response.json(
    {
      error: "provider-not-configured",
      provider,
      redirectUri: status.redirectUri,
      needs: status.needs,
      hint:
        provider === "google"
          ? "Crea credenciales OAuth 2.0 (Web) en Google Cloud Console y registra la redirect URI."
          : "Crea un Services ID + una clave .p8 en Apple Developer y registra la redirect URI.",
    },
    { status: 501, headers: { "Cache-Control": "no-store" } },
  );
}
