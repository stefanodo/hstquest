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

/*
 * Orígenes de la app nativa Capacitor. En iOS el paquete local corre en
 * capacitor://localhost; en Android sería https://localhost. Solo estos
 * orígenes reciben CORS con credenciales: la web sigue same-origin y
 * ningún sitio web de terceros puede leer la API con la cookie del usuario.
 */
export const NATIVE_APP_ORIGINS = new Set([
  "capacitor://localhost",
  "https://localhost",
]);

export function isNativeAppOrigin(origin: string | undefined): boolean {
  return !!origin && NATIVE_APP_ORIGINS.has(origin);
}

/** CORS acotado a la app nativa; para el resto, sin cabeceras CORS. */
export function nativeAppCors(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (isNativeAppOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin!);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "86400");
      res.status(204).end();
      return;
    }
  }
  next();
}
const MAX_AGE_S = 60 * 60 * 24 * 30;

// Sin AUTH_SECRET se genera uno efímero: las sesiones no sobreviven a un
// reinicio/cold start. En producción hay que definir AUTH_SECRET.
const SECRET = process.env.AUTH_SECRET || randomBytes(32).toString("hex");

export function googleClientId(): string | null {
  return process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || null;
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

export function setSessionCookie(res: Response, user: UserDto, req?: Request): void {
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
  /*
   * Web: SameSite=Lax same-origin, como siempre. App nativa: la petición
   * es cross-site desde capacitor://localhost, así que la cookie necesita
   * SameSite=None; Secure para viajar en fetch e <img> a la API.
   */
  const native = isNativeAppOrigin(req?.headers.origin);
  const secure = native || process.env.NODE_ENV === "production" ? "; Secure" : "";
  const sameSite = native ? "None" : "Lax";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${MAX_AGE_S}${secure}`
  );
}

export function clearSessionCookie(res: Response, req?: Request): void {
  const native = isNativeAppOrigin(req?.headers.origin);
  const secure = native || process.env.NODE_ENV === "production" ? "; Secure" : "";
  const sameSite = native ? "None" : "Lax";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=0${secure}`
  );
}

function readCookie(req: Request): string | null {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === COOKIE) return rest.join("=");
  }
  return null;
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
  const clientId = googleClientId();
  if (!clientId) {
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
  if (!ok || !issOk || claims.aud !== clientId || claims.exp < Math.floor(Date.now() / 1000)) {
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
