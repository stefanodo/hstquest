import type { NextFunction, Request, Response } from "express";
import { ApiError } from "./errors.js";

/*
 * Cabeceras de seguridad y límite de peticiones de la API.
 *
 * Cabeceras en cada respuesta de la API: sin olfateo de tipo, sin
 * marcos (clickjacking), referrer recortado, permisos del navegador
 * cerrados y CSP cerrada por defecto (la API sirve JSON; la única
 * página HTML es Swagger, con su CSP propia para su CDN). El sitio
 * estático lleva las suyas en vercel.json.
 *
 * Límite de peticiones por IP y ventana fija, en memoria de la
 * instancia: frena ráfagas y fuerza bruta sin infraestructura. En
 * serverless cada instancia cuenta lo suyo, así que es un freno,
 * no una cuota exacta; el límite serio de auth va aparte y más
 * bajo. Respuesta 429 en el formato uniforme de error, con
 * Retry-After.
 */

export const API_CSP =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export const DOCS_CSP =
  "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; " +
  "style-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; img-src 'self' data:; " +
  "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", req.path.endsWith("/docs") ? DOCS_CSP : API_CSP);
  next();
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
}

export function createRateLimiter({ windowMs, max }: RateLimitOptions) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function rateLimiter(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const key = req.ip ?? req.socket.remoteAddress ?? "unknown";
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
      /* Poda ocasional para que el mapa no crezca sin fin. */
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      }
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000))));
      return next(
        new ApiError(429, "RATE_LIMITED", "Demasiadas peticiones; espera un momento")
      );
    }
    next();
  };
}
