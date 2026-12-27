import { createHash } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { AVATAR_MAX_BYTES, processAvatarUpload } from "./avatar.js";
import {
  clearSessionCookie,
  demoEnabled,
  googleClientId,
  requireAuth,
  setSessionCookie,
  verifyGoogleCredential,
} from "./auth.js";
import {
  DemoLoginDto,
  GoogleLoginDto,
  QuestStateDto,
  type AuthConfigDto,
  type AvatarDto,
  type UserDto,
} from "./dtos.js";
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

  /** URL versionada de la foto: al cambiarla, el navegador no sirve la vieja. */
  const avatarUrl = (meta: AvatarDto | null): string | null =>
    meta ? `/api/avatar?v=${Date.parse(meta.updatedAt)}` : null;

  /** Usuario de respuesta con la foto del héroe resuelta desde el repo. */
  const withAvatar = async (user: UserDto): Promise<UserDto> => ({
    ...user,
    avatarUrl: avatarUrl(await repo.getAvatarMeta(user.id)),
  });

  /*
   * Subida de la foto: multipart en memoria con límite duro de tamaño.
   * El nombre y el tipo declarados por el cliente se ignoran; la
   * validación real (magic bytes + re-codificación) vive en avatar.ts.
   */
  const uploadAvatar = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
  }).single("avatar");

  const avatarUpload: express.RequestHandler = (req, res, next) => {
    uploadAvatar(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return next(new ApiError(413, "AVATAR_TOO_LARGE", "La foto supera el tamaño máximo de 5 MB"));
      }
      if (err) {
        return next(new ApiError(400, "AVATAR_UPLOAD_ERROR", "No se pudo leer la foto subida"));
      }
      next();
    });
  };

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
      res.json({ user: await withAvatar(user) });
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
      const user: UserDto = { id, name: dto.name, email: null, picture: null, avatarUrl: null, provider: "demo" };
      await repo.upsertUser(user);
      setSessionCookie(res, user);
      // La foto también funciona en demo: misma cuenta, misma foto.
      res.json({ user: await withAvatar(user) });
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
        ({
          id: s.sub,
          name: s.name,
          email: s.email,
          picture: s.picture,
          avatarUrl: null,
          provider: s.provider,
        } as UserDto);
      res.json({ user: await withAvatar(user) });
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

  /* ---------- Foto del héroe (subida securizada y optimizada) ---------- */

  api.post(
    "/avatar",
    requireAuth,
    avatarUpload,
    wrap(async (req, res) => {
      if (!req.file) {
        throw new ApiError(400, "AVATAR_MISSING", "Falta la foto: envíala en el campo «avatar»");
      }
      const processed = await processAvatarUpload(req.file.buffer);
      const meta: AvatarDto = {
        url: "",
        contentType: processed.contentType,
        width: processed.width,
        height: processed.height,
        size: processed.size,
        updatedAt: new Date().toISOString(),
      };
      meta.url = avatarUrl(meta)!;
      const saved = await repo.saveAvatar(req.session!.sub, { meta, data: processed.data });
      res.json({ avatar: saved });
    })
  );

  api.get(
    "/avatar",
    requireAuth,
    wrap(async (req, res) => {
      // Solo su dueño autenticado: la foto no tiene URL pública.
      const avatar = await repo.getAvatar(req.session!.sub);
      if (!avatar) throw notFound("Aún no has subido una foto");
      const etag = `"${createHash("sha256").update(avatar.data).digest("hex").slice(0, 32)}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", "inline");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.type(avatar.meta.contentType).send(avatar.data);
    })
  );

  api.delete(
    "/avatar",
    requireAuth,
    wrap(async (req, res) => {
      await repo.deleteAvatar(req.session!.sub);
      res.json({ ok: true, avatar: null });
    })
  );

  api.use((_req, _res, next) => next(notFound("Endpoint no encontrado")));
  app.use("/api", api);
  app.use(errorHandler);
  return app;
}

export default createApp();
