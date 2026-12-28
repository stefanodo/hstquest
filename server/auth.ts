import { createHmac, createPublicKey, randomBytes, timingSafeEqual, verify as cryptoVerify } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { ApiError, unauthorized } from "./errors.js";
import type { UserDto } from "./dtos.js";

/*
 * Sesión propia: JWT HS256 firmado con AUTH_SECRET en cookie httpOnly.
 * Login Google: se verifica el ID token contra las claves públicas de
 * Google (JWKS), comprobando firma, emisor, audiencia y caducidad.
 * Sin GOOGLE_CLIENT_ID no hay login Google real; queda el modo demo.
 */

const COOKIE = "hst_session";

const MAX_AGE_S = 60 * 60 * 24 * 30;

// Sin AUTH_SECRET se genera uno efímero: las sesiones no sobreviven a un
// reinicio/cold start. En producción hay que definir AUTH_SECRET.
const SECRET = process.env.AUTH_SECRET || randomBytes(32).toString("hex");

export function googleClientId(): string | null {
  return process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || null;
}

/** Cliente OAuth de tipo iOS (bundle ID com.stefanodo.hstquest). */
export function googleIosClientId(): string | null {
  return process.env.GOOGLE_IOS_CLIENT_ID || null;
}

/*
 * Audiencias válidas del ID token de Google. La web emite tokens con
 * audiencia = cliente web. La app iOS configura el SDK con
 * serverClientID = cliente web, así que su ID token también lleva esa
 * audiencia y entra por el mismo endpoint; se acepta además la del
 * cliente iOS por si algún día se emite sin serverClientID.
 */
export function googleAudiences(): string[] {
  return [googleClientId(), googleIosClientId()].filter(
    (v): v is string => Boolean(v)
  );
}

export function isGoogleAudience(aud: string): boolean {
  return googleAudiences().includes(aud);
}

export function demoEnabled(): boolean {
  return !googleClientId() || process.env.ALLOW_DEMO_AUTH === "true";
}

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString("base64url");

function sign(payload: Record<string, unknown>): string {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac("sha256", SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

export interface SessionPayload {
  sub: string;
  provider: "google" | "demo";
  name: string;
  email: string | null;
  picture: string | null;
  exp: number;
}

export function verifySession(token: string): SessionPayload | null {
  const [head, body, sig] = token.split(".");
  if (!head || !body || !sig) return null;
  const expected = createHmac("sha256", SECRET).update(`${head}.${body}`).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, user: UserDto): void {
  // La sesión lleva el perfil: en serverless cada función puede ser una
  // instancia distinta, así /api/auth/me no depende de memoria compartida.
  const token = sign({
    sub: user.id,
    provider: user.provider,
    name: user.name,
    email: user.email,
    picture: user.picture,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_S,
  });
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_S}${secure}`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function readCookieValue(req: Request, name: string): string | null {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

function readCookie(req: Request): string | null {
  return readCookieValue(req, COOKIE);
}

/*
 * Modo redirect de Google (iOS): Google hace POST form-encoded a
 * /api/auth/google/redirect con la credencial y un g_csrf_token que
 * también deja en cookie. Hay que comprobar que cuerpo y cookie
 * coinciden (doble envío) antes de aceptar la credencial: sin eso,
 * cualquier sitio podría plantar una sesión con un POST cruzado.
 */
export function googleRedirectCsrfOk(req: Request): boolean {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const fromBody = typeof body.g_csrf_token === "string" ? body.g_csrf_token : "";
  const fromCookie = readCookieValue(req, "g_csrf_token") ?? "";
  if (!fromBody || !fromCookie) return false;
  const a = Buffer.from(fromBody);
  const b = Buffer.from(fromCookie);
  return a.length === b.length && timingSafeEqual(a, b);
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: SessionPayload;
    }
  }
}

/** Middleware de rutas securizadas: sin sesión válida, 401 uniforme. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = readCookie(req);
  const session = token ? verifySession(token) : null;
  if (!session) return next(unauthorized());
  req.session = session;
  next();
}

/* ---------- Verificación del ID token de Google ---------- */

interface GoogleClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  iss: string;
  aud: string;
  exp: number;
}

let jwksCache: { keys: Record<string, unknown>[]; at: number } | null = null;

async function googleKeys(): Promise<Record<string, unknown>[]> {
  if (jwksCache && Date.now() - jwksCache.at < 60 * 60 * 1000) return jwksCache.keys;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new ApiError(502, "GOOGLE_KEYS_ERROR", "No se pudieron obtener las claves de Google");
  const data = (await res.json()) as { keys: Record<string, unknown>[] };
  jwksCache = { keys: data.keys, at: Date.now() };
  return data.keys;
}

export async function verifyGoogleCredential(credential: string): Promise<UserDto> {
  if (googleAudiences().length === 0) {
    throw new ApiError(501, "GOOGLE_NOT_CONFIGURED", "El login con Google aún no está configurado en el servidor");
  }
  const [head, body, sig] = credential.split(".");
  if (!head || !body || !sig) throw new ApiError(401, "INVALID_GOOGLE_TOKEN", "Token de Google no válido");
  let header: { kid?: string; alg?: string };
  let claims: GoogleClaims;
  try {
    header = JSON.parse(Buffer.from(head, "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    throw new ApiError(401, "INVALID_GOOGLE_TOKEN", "Token de Google no válido");
  }
  const keys = await googleKeys();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk || header.alg !== "RS256") {
    throw new ApiError(401, "INVALID_GOOGLE_TOKEN", "Token de Google no válido");
  }
  const key = createPublicKey({ key: jwk as never, format: "jwk" });
  const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${head}.${body}`), key, Buffer.from(sig, "base64url"));
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!ok || !issOk || !isGoogleAudience(claims.aud) || claims.exp < Math.floor(Date.now() / 1000)) {
    throw new ApiError(401, "INVALID_GOOGLE_TOKEN", "Token de Google no válido o caducado");
  }
  return {
    id: `google:${claims.sub}`,
    name: claims.name || claims.email || "Héroe",
    email: claims.email ?? null,
    picture: claims.picture ?? null,
    avatarUrl: null, // se rellena al responder, desde el repositorio
    provider: "google",
  };
}
