import {
  constants as cryptoConstants,
  createHmac,
  createPrivateKey,
  createPublicKey,
  createSign,
  createVerify,
  randomUUID,
  timingSafeEqual,
  type JsonWebKey,
} from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import type { AudioQuality } from "./quality";

export const SESSION_COOKIE = "auralis_session";
export const OAUTH_COOKIE = "auralis_oauth";
const SESSION_TTL = 60 * 60 * 24 * 30;
const OAUTH_TTL = 60 * 10;

function secret() {
  return process.env.AUTH_SECRET || "auralis-dev-secret-change-me";
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");
const b64urlBuf = (input: string) =>
  Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/* ------------------------------------------------------------------ */
/* signed tokens (session + oauth state)                               */
/* ------------------------------------------------------------------ */

export function signToken(payload: Record<string, unknown>, ttl: number) {
  const body = { ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + ttl };
  const data = b64url(JSON.stringify(body));
  const mac = createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${mac}`;
}

export function verifyToken<T extends object>(token: string | undefined): T | null {
  if (!token) return null;
  const [data, mac] = token.split(".");
  if (!data || !mac) return null;
  const expected = createHmac("sha256", secret()).update(data).digest();
  const given = b64urlBuf(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T & { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function cookieHeader(name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export const sessionCookie = (token: string) => cookieHeader(SESSION_COOKIE, token, SESSION_TTL);
export const clearedSessionCookie = () => cookieHeader(SESSION_COOKIE, "", 0);
export const oauthCookie = (token: string) => cookieHeader(OAUTH_COOKIE, token, OAUTH_TTL);
export const clearedOauthCookie = () => cookieHeader(OAUTH_COOKIE, "", 0);

export function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function originOf(request: Request) {
  const forwarded = request.headers.get("x-forwarded-host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  if (forwarded) return `${proto}://${forwarded.split(",")[0].trim()}`;
  return new URL(request.url).origin;
}

/* ------------------------------------------------------------------ */
/* provider configuration                                              */
/* ------------------------------------------------------------------ */

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}
export interface AppleConfig {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  redirectUri: string;
}

export function googleConfig(origin: string): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: process.env.GOOGLE_REDIRECT_URI || `${origin}/api/auth/google/callback`,
  };
}

export function appleConfig(origin: string): AppleConfig | null {
  const clientId = process.env.APPLE_CLIENT_ID;
  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const privateKey = process.env.APPLE_PRIVATE_KEY;
  if (!clientId || !teamId || !keyId || !privateKey) return null;
  return {
    clientId,
    teamId,
    keyId,
    privateKey,
    redirectUri: process.env.APPLE_REDIRECT_URI || `${origin}/api/auth/apple/callback`,
  };
}

export function providersStatus(origin: string) {
  const google = googleConfig(origin);
  const apple = appleConfig(origin);
  return {
    google: {
      configured: Boolean(google),
      redirectUri: google?.redirectUri ?? `${origin}/api/auth/google/callback`,
      needs: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      hint: "Crea credenciales OAuth 2.0 de tipo web en Google Cloud Console, activa el flujo OpenID Connect y registra esta redirect URI.",
    },
    apple: {
      configured: Boolean(apple),
      redirectUri: apple?.redirectUri ?? `${origin}/api/auth/apple/callback`,
      needs: ["APPLE_CLIENT_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY"],
      hint: "Crea un Services ID en Apple Developer, una clave .p8 (Sign in with Apple) y pega la clave privada en base64. Generamos el client secret ES256 en el servidor.",
    },
  };
}

export function googleAuthUrl(config: GoogleConfig, state: string, nonce: string) {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
    include_granted_scopes: "true",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export function appleAuthUrl(config: AppleConfig, state: string, nonce: string) {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code id_token",
    scope: "name email",
    state,
    nonce,
    response_mode: "form_post",
  });
  return `https://appleid.apple.com/auth/authorize?${params}`;
}

/** Apple requires a short-lived ES256 JWT as its client secret. */
export function appleClientSecret(config: AppleConfig) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "ES256", kid: config.keyId };
  const claims = {
    iss: config.teamId,
    iat: now,
    exp: now + 60 * 60 * 24 * 180,
    aud: "https://appleid.apple.com",
    sub: config.clientId,
  };
  let pem = config.privateKey.trim();
  if (!pem.includes("BEGIN")) {
    // accepts a base64 / base64url encoded .p8
    const decoded = Buffer.from(pem.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    pem = decoded.includes("BEGIN") ? decoded : `-----BEGIN PRIVATE KEY-----\n${pem}\n-----END PRIVATE KEY-----`;
  }
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature = createSign("sha256")
    .update(data)
    .sign({ key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${data}.${signature.toString("base64url")}`;
}

/* ------------------------------------------------------------------ */
/* id_token verification (JWKS)                                        */
/* ------------------------------------------------------------------ */

interface Jwk {
  kid?: string;
  kty: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  crv?: string;
  x?: string;
  y?: string;
}

const jwksCache = new Map<string, { at: number; keys: Jwk[] }>();

async function getJwks(url: string): Promise<Jwk[]> {
  const cached = jwksCache.get(url);
  if (cached && Date.now() - cached.at < 3_600_000) return cached.keys;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000), cache: "no-store" });
  if (!res.ok) throw new Error(`JWKS ${res.status}`);
  const json = (await res.json()) as { keys?: Jwk[] };
  const keys = json.keys ?? [];
  jwksCache.set(url, { at: Date.now(), keys });
  return keys;
}

export interface IdTokenClaims {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  iat?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

export async function verifyIdToken(
  jwt: string,
  options: { jwksUrl: string; issuer: string; audience: string; nonce?: string },
): Promise<IdTokenClaims> {
  const [head, body, sig] = jwt.split(".");
  if (!head || !body || !sig) throw new Error("id_token mal formado");
  const header = JSON.parse(Buffer.from(head, "base64url").toString("utf8")) as {
    alg: string;
    kid?: string;
  };
  const keys = await getJwks(options.jwksUrl);
  const jwk = keys.find((k) => k.kid && k.kid === header.kid) ?? keys.find((k) => k.use === "sig");
  if (!jwk) throw new Error("no hay clave pública para este id_token");

  const key = createPublicKey({ key: jwk as unknown as JsonWebKey, format: "jwk" });
  const data = Buffer.from(`${head}.${body}`);
  const signature = b64urlBuf(sig);
  const isEc = header.alg.startsWith("ES");
  const ok = isEc
    ? createVerify("sha256").update(data).verify({ key, dsaEncoding: "ieee-p1363" }, signature)
    : createVerify("sha256").update(data).verify({ key, padding: cryptoConstants.RSA_PKCS1_PADDING }, signature);
  if (!ok) throw new Error("firma del id_token inválida");

  const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as IdTokenClaims;
  if (claims.iss !== options.issuer && claims.iss !== `${options.issuer}/`) {
    throw new Error(`emisor inesperado: ${claims.iss}`);
  }
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(options.audience)) throw new Error("audiencia inesperada");
  if (!claims.exp || claims.exp * 1000 < Date.now()) throw new Error("id_token expirado");
  if (options.nonce && claims.nonce !== options.nonce) throw new Error("nonce no coincide");
  return claims;
}

export async function exchangeGoogleCode(code: string, config: GoogleConfig) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google rechazó el código (${res.status})`);
  const json = (await res.json()) as { id_token?: string; access_token?: string };
  if (!json.id_token) throw new Error("Google no devolvió id_token");
  const claims = await verifyIdToken(json.id_token, {
    jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
    issuer: "https://accounts.google.com",
    audience: config.clientId,
  });
  return { claims, accessToken: json.access_token };
}

export async function exchangeAppleCode(code: string, config: AppleConfig) {
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: appleClientSecret(config),
      code,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Apple rechazó el código (${res.status})`);
  const json = (await res.json()) as { id_token?: string };
  if (!json.id_token) throw new Error("Apple no devolvió id_token");
  const claims = await verifyIdToken(json.id_token, {
    jwksUrl: "https://appleid.apple.com/auth/keys",
    issuer: "https://appleid.apple.com",
    audience: config.clientId,
  });
  return { claims };
}

/* ------------------------------------------------------------------ */
/* accounts                                                            */
/* ------------------------------------------------------------------ */

export type { AccountView } from "./types";
import type { AccountView } from "./types";

export function toView(row: typeof accounts.$inferSelect): AccountView {
  return {
    id: row.id,
    provider: row.provider,
    email: row.email,
    nickname: row.nickname,
    avatarUrl: row.avatarUrl,
    hue: row.hue,
    prefs: (row.prefs as AudioQuality | null) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getAccountById(id: string): Promise<AccountView | null> {
  const rows = await db.select().from(accounts).where(eq(accounts.id, id)).limit(1);
  return rows[0] ? toView(rows[0]) : null;
}

/** Moves every social row of a browser-local identity onto the signed account. */
export async function mergeIdentity(
  fromUserId: string,
  toAccountId: string,
  nickname: string,
  hue: number,
): Promise<number> {
  if (!fromUserId || fromUserId === toAccountId) return 0;
  const statements = [
    sql`delete from reactions r using reactions k where r.user_id = ${fromUserId} and k.user_id = ${toAccountId} and r.track_id = k.track_id and r.kind = k.kind`,
    sql`update reactions set user_id = ${toAccountId} where user_id = ${fromUserId}`,
    sql`delete from ratings r using ratings k where r.user_id = ${fromUserId} and k.user_id = ${toAccountId} and r.track_id = k.track_id`,
    sql`update ratings set user_id = ${toAccountId} where user_id = ${fromUserId}`,
    sql`delete from comment_likes c using comment_likes k where c.user_id = ${fromUserId} and k.user_id = ${toAccountId} and c.comment_id = k.comment_id`,
    sql`update comment_likes set user_id = ${toAccountId} where user_id = ${fromUserId}`,
    sql`update comments set user_id = ${toAccountId}, nickname = ${nickname}, hue = ${hue} where user_id = ${fromUserId}`,
    sql`update plays set user_id = ${toAccountId} where user_id = ${fromUserId}`,
    sql`delete from profiles where id = ${fromUserId}`,
  ];
  let moved = 0;
  for (const statement of statements) {
    try {
      const result = await db.execute(statement);
      const rowCount = (result as unknown as { rowCount?: number })?.rowCount ?? 0;
      moved += rowCount;
    } catch {
      /* keep going, each table is independent */
    }
  }
  return moved;
}

export async function upsertAccount(input: {
  provider: "google" | "apple" | "guest";
  providerUserId: string | null;
  email?: string | null;
  emailVerified?: boolean;
  nickname: string;
  avatarUrl?: string | null;
  hue?: number;
  guestId?: string | null;
}): Promise<{ account: AccountView; merged: number; isNew: boolean }> {
  const existing = await db
    .select()
    .from(accounts)
    .where(
      input.providerUserId
        ? and(eq(accounts.provider, input.provider), eq(accounts.providerUserId, input.providerUserId))
        : eq(accounts.id, input.guestId || randomUUID()),
    )
    .limit(1);

  const hue = input.hue ?? Math.floor(Math.random() * 360);

  if (existing[0]) {
    const row = existing[0];
    const updated = await db
      .update(accounts)
      .set({
        nickname: input.nickname?.trim() || row.nickname,
        email: input.email ?? row.email,
        emailVerified: input.emailVerified ? 1 : row.emailVerified,
        avatarUrl: input.avatarUrl ?? row.avatarUrl,
        hue,
        lastLoginAt: new Date(),
      })
      .where(eq(accounts.id, row.id))
      .returning();
    let merged = 0;
    if (input.guestId && input.guestId !== row.id) {
      merged = await mergeIdentity(input.guestId, row.id, updated[0].nickname, hue);
    }
    return { account: toView(updated[0]), merged, isNew: false };
  }

  const id = input.provider === "guest" && input.guestId ? input.guestId : randomUUID();
  const inserted = await db
    .insert(accounts)
    .values({
      id,
      provider: input.provider,
      providerUserId: input.providerUserId,
      email: input.email ?? null,
      emailVerified: input.emailVerified ? 1 : 0,
      nickname: input.nickname.trim() || "Oyente",
      avatarUrl: input.avatarUrl ?? null,
      hue,
      guestId: input.guestId ?? null,
    })
    .returning();

  let merged = 0;
  if (input.guestId && input.guestId !== id) {
    merged = await mergeIdentity(input.guestId, id, inserted[0].nickname, hue);
  }
  return { account: toView(inserted[0]), merged, isNew: true };
}

export async function saveAccountPrefs(id: string, prefs: AudioQuality) {
  await db.update(accounts).set({ prefs: prefs as unknown as Record<string, unknown> }).where(eq(accounts.id, id));
  return { ok: true };
}

export function newSessionToken(account: AccountView) {
  return signToken(
    {
      uid: account.id,
      provider: account.provider,
      nick: account.nickname,
      hue: account.hue,
      email: account.email ?? undefined,
      avatar: account.avatarUrl ?? undefined,
    },
    SESSION_TTL,
  );
}

export interface SessionPayload {
  uid: string;
  provider: string;
  nick: string;
  hue: number;
  email?: string;
  avatar?: string;
}

export function readSession(request: Request): SessionPayload | null {
  return verifyToken<SessionPayload>(readCookie(request, SESSION_COOKIE));
}
