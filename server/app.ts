import { createHash } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import {
  clearSessionCookie,
  demoEnabled,
  googleClientId,
  requireAuth,
  setSessionCookie,
  verifyGoogleCredential,
} from "./auth.js";
import { DemoLoginDto, GoogleLoginDto, QuestStateDto, type AuthConfigDto, type UserDto } from "./dtos.js";
import { ApiError, errorHandler, notFound, unauthorized } from "./errors.js";
import { openApiDocument, swaggerUiHtml } from "./openapi.js";
import { createRepository, type Repository } from "./repository.js";

/*
 * API HST Quest. El mismo `app` se sirve como función serverless en
 * Vercel (api/[...path].ts) y como servidor Node en Docker
 * (server/index.ts). Endpoints REST con DTOs validados (Zod) y errores
 * uniformes { error: { code, message } }.
 */

type Handler = (req: Request, res: Response) => Promise<void>;
const wrap =
  (fn: Handler) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res).catch(next);
  };

export function createApp(repo: Repository = createRepository()): express.Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  const api = express.Router();

  api.get("/openapi.json", (_req, res) => {
    res.json(openApiDocument());
  });

  api.get("/docs", (_req, res) => {
    res.type("html").send(swaggerUiHtml);
  });

  api.get("/health", (_req, res) => {
    res.json({ ok: true, service: "hst-quest-api", time: new Date().toISOString() });
  });

  api.get("/auth/config", (_req, res) => {
    const dto: AuthConfigDto = { googleClientId: googleClientId(), demoEnabled: demoEnabled() };
    res.json(dto);
  });

  api.post(
    "/auth/google",
    wrap(async (req, res) => {
      const dto = GoogleLoginDto.parse(req.body);
      const user = await verifyGoogleCredential(dto.credential);
      await repo.upsertUser(user);
      setSessionCookie(res, user);
      res.json({ user });
    })
  );

  api.post(
    "/auth/demo",
    wrap(async (req, res) => {
      if (!demoEnabled()) {
        throw new ApiError(403, "DEMO_DISABLED", "El modo demo está desactivado; entra con Google");
      }
      const dto = DemoLoginDto.parse(req.body);
      // Identidad demo estable por nombre: mismo nombre, misma cuenta demo.
      const id = "demo:" + createHash("sha256").update(dto.name.toLowerCase()).digest("hex").slice(0, 24);
      const user: UserDto = { id, name: dto.name, email: null, picture: null, provider: "demo" };
      await repo.upsertUser(user);
      setSessionCookie(res, user);
      res.json({ user });
    })
  );

  api.post("/auth/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  api.get(
    "/auth/me",
    requireAuth,
    wrap(async (req, res) => {
      const s = req.session!;
      const user =
        (await repo.getUser(s.sub)) ??
        ({ id: s.sub, name: s.name, email: s.email, picture: s.picture, provider: s.provider } as UserDto);
      res.json({ user });
    })
  );

  /* ---------- Estado de la quest por cuenta ---------- */

  api.get(
    "/state",
    requireAuth,
    wrap(async (req, res) => {
      const state = await repo.getState(req.session!.sub);
      res.json({ state });
    })
  );

  api.put(
    "/state",
    requireAuth,
    wrap(async (req, res) => {
      const dto = QuestStateDto.parse(req.body);
      const saved = await repo.saveState(req.session!.sub, dto);
      res.json({ state: saved });
    })
  );

  api.delete(
    "/state",
    requireAuth,
    wrap(async (req, res) => {
      await repo.deleteState(req.session!.sub);
      res.json({ ok: true });
    })
  );

  api.use((_req, _res, next) => next(notFound("Endpoint no encontrado")));
  app.use("/api", api);
  app.use(errorHandler);
  return app;
}

export default createApp();
