import { createHash, timingSafeEqual } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { AVATAR_MAX_BYTES, processAvatarUpload } from "./avatar.js";
import {
  clearSessionCookie,
  googleClientId,
  googleIosClientId,
  optionalAuth,
  requireAuth,
  setSessionCookie,
  verifyGoogleCredential,
} from "./auth.js";
import {
  GoogleLoginDto,
  ImportRoutineDto,
  ProgressPhotoIdDto,
  RoutineShareCodeDto,
  ProgressPhotoUploadDto,
  QuestStateDto,
  progressPhotoId,
  type AuthConfigDto,
  type AvatarDto,
  type ProgressPhotoDto,
  type UserDto,
} from "./dtos.js";
import { ApiError, errorHandler, notFound, unauthorized } from "./errors.js";
import { openApiDocument, swaggerUiHtml } from "./openapi.js";
import {
  PROGRESS_MAX_BYTES,
  PROGRESS_MAX_PHOTOS,
  processProgressPhotoUpload,
} from "./progress-photo.js";
import {
  createDeletionEmailSender,
  emailConfirmationConfigured,
  type DeletionEmailSender,
} from "./email.js";
import { createRepository, type Repository } from "./repository.js";
import {
  buildRoutineShare,
  importRoutineState,
  publicRoutineShare,
  routineShareExpired,
} from "./routine-share.js";
import { runDailyBackup, vercelBackupClient, type BackupClient } from "./backup.js";
import { runHardReset } from "./hard-reset.js";
import { createRateLimiter, securityHeaders } from "./security.js";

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

/*
 * Documentación de la API protegida en producción, abierta en
 * desarrollo, automáticamente por entorno y sin tocar nada a mano:
 * Vercel declara VERCEL_ENV en cada despliegue (production en
 * main, preview en develop y en las ramas), así que en producción
 * /api/docs y /api/openapi.json exigen sesión iniciada y en el
 * Preview de develop quedan abiertos. Fuera de Vercel (Docker),
 * manda NODE_ENV: production protege, el resto abre. Ojo:
 * NODE_ENV vale "production" también en los Preview de Vercel,
 * por eso VERCEL_ENV tiene prioridad cuando existe.
 */
export function docsRequireAuth(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.VERCEL_ENV) return env.VERCEL_ENV === "production";
  return env.NODE_ENV === "production";
}

export function createApp(
  repo: Repository = createRepository(),
  emailSender: DeletionEmailSender = createDeletionEmailSender(),
  backupClient: BackupClient = vercelBackupClient
): express.Express {
  const app = express();
  app.disable("x-powered-by");
  /* Tras el proxy de Vercel, req.ip es la IP real del cliente:
     la usa el límite de peticiones por IP. */
  app.set("trust proxy", 1);
  app.use(securityHeaders);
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
  const makeUpload = (field: string, maxBytes: number, tooLarge: ApiError, readError: ApiError) => {
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: maxBytes, files: 1 },
    }).single(field);
    const handler: express.RequestHandler = (req, res, next) => {
      upload(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
          return next(tooLarge);
        }
        if (err) {
          return next(readError);
        }
        next();
      });
    };
    return handler;
  };

  const avatarUpload = makeUpload(
    "avatar",
    AVATAR_MAX_BYTES,
    new ApiError(413, "AVATAR_TOO_LARGE", "La foto supera el tamaño máximo de 5 MB"),
    new ApiError(400, "AVATAR_UPLOAD_ERROR", "No se pudo leer la foto subida")
  );

  const progressUpload = makeUpload(
    "photo",
    PROGRESS_MAX_BYTES,
    new ApiError(413, "PROGRESS_PHOTO_TOO_LARGE", "La foto supera el tamaño máximo de 8 MB"),
    new ApiError(400, "PROGRESS_PHOTO_UPLOAD_ERROR", "No se pudo leer la foto subida")
  );

  /** URL versionada de una foto de progreso (solo para su dueño). */
  const progressUrl = (meta: ProgressPhotoDto): string =>
    `/api/progress-photos/${meta.id}?v=${Date.parse(meta.updatedAt)}`;

  const withProgressUrl = (meta: ProgressPhotoDto): ProgressPhotoDto => ({
    ...meta,
    url: progressUrl(meta),
  });

  const sortProgress = (photos: ProgressPhotoDto[]): ProgressPhotoDto[] =>
    [...photos].sort(
      (a, b) => a.cycle - b.cycle || a.session - b.session || a.createdAt.localeCompare(b.createdAt)
    );

  const api = express.Router();
  /* Límite general por IP; el de auth, más bajo, frena la fuerza
     bruta contra el login. */
  api.use(createRateLimiter({ windowMs: 60_000, max: 300 }));
  const authRateLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });

  /* Puerta de la documentación: sesión en producción, abierta en
     develop/Preview y en local (ver docsRequireAuth). */
  const docsGate: express.RequestHandler = (req, res, next) =>
    docsRequireAuth() ? requireAuth(req, res, next) : next();

  api.get("/openapi.json", docsGate, (_req, res) => {
    res.json(openApiDocument());
  });

  api.get("/docs", docsGate, (_req, res) => {
    res.type("html").send(swaggerUiHtml);
  });

  api.get("/health", (_req, res) => {
    res.json({ ok: true, service: "hst-quest-api", time: new Date().toISOString() });
  });

  api.get("/auth/config", (_req, res) => {
    const dto: AuthConfigDto = {
      googleClientId: googleClientId(),
      googleIosClientId: googleIosClientId(),
      emailConfirmation: emailConfirmationConfigured(),
    };
    res.json(dto);
  });

  api.post(
    "/auth/google",
    authRateLimiter,
    wrap(async (req, res) => {
      const dto = GoogleLoginDto.parse(req.body);
      const user = await verifyGoogleCredential(dto.credential);
      await repo.upsertUser(user);
      setSessionCookie(res, user);
      res.json({ user: await withAvatar(user) });
    })
  );

  /*
   * Supresión de la cuenta a petición de su titular: borra usuario,
   * estado, foto del héroe y fotos de progreso del servidor y
   * cierra la sesión. Solo la propia sesión puede pedirlo; no hay
   * parámetro de cuenta que manipular.
   */
  api.delete(
    "/account",
    requireAuth,
    wrap(async (req, res) => {
      // El correo se lee antes de borrar y se usa solo para la
      // confirmación: no se guarda nada tras la supresión. Si el
      // envío falla o no hay proveedor, el borrado vale igual.
      const user = await repo.getUser(req.session!.sub);
      await repo.deleteAccount(req.session!.sub);
      clearSessionCookie(res);
      const emailConfirmation = user?.email
        ? await emailSender.sendDeletionConfirmation({
            to: user.email,
            name: user.name,
            language: req.query.lang === "en" ? "en" : "es",
            origin: req.get("origin") ?? undefined,
          })
        : "no_email";
      res.json({ ok: true, emailConfirmation });
    })
  );

  api.post("/auth/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  api.get(
    "/auth/me",
    optionalAuth,
    wrap(async (req, res) => {
      // Visitante sin sesión: 200 con user null, sin datos. El
      // 401 en cada visita pintaba un error rojo en consola; las
      // rutas con datos siguen exigiendo sesión con requireAuth.
      if (!req.session) { res.json({ user: null }); return; }
      const s = req.session;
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
      // Empezar de cero también borra las fotos de progreso: pertenecen
      // a la aventura reiniciada, no a la cuenta (la foto del héroe sí
      // se conserva).
      await repo.deleteAllProgressPhotos(req.session!.sub);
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

  /* ---------- Fotos de progreso de cuerpo completo ---------- */

  api.get(
    "/progress-photos",
    requireAuth,
    wrap(async (req, res) => {
      const photos = sortProgress(await repo.listProgressPhotos(req.session!.sub)).map(
        withProgressUrl
      );
      res.json({ photos });
    })
  );

  api.post(
    "/progress-photos",
    requireAuth,
    progressUpload,
    wrap(async (req, res) => {
      if (!req.file) {
        throw new ApiError(
          400,
          "PROGRESS_PHOTO_MISSING",
          "Falta la foto: envíala en el campo «photo»"
        );
      }
      const dto = ProgressPhotoUploadDto.parse(req.body);
      const userId = req.session!.sub;
      const id = progressPhotoId(dto.cycle, dto.session);
      const existing = await repo.listProgressPhotos(userId);
      const previous = existing.find((m) => m.id === id);
      if (!previous && existing.length >= PROGRESS_MAX_PHOTOS) {
        throw new ApiError(
          409,
          "PROGRESS_PHOTO_LIMIT",
          `Has alcanzado el máximo de ${PROGRESS_MAX_PHOTOS} fotos de progreso`
        );
      }
      const processed = await processProgressPhotoUpload(req.file.buffer);
      const now = new Date().toISOString();
      const meta: ProgressPhotoDto = {
        id,
        cycle: dto.cycle,
        block: dto.block,
        session: dto.session,
        url: "",
        contentType: processed.contentType,
        width: processed.width,
        height: processed.height,
        size: processed.size,
        // Sustituir la foto del hueco conserva la fecha original.
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      meta.url = progressUrl(meta);
      const saved = await repo.saveProgressPhoto(userId, { meta, data: processed.data });
      res.json({ photo: withProgressUrl(saved) });
    })
  );

  api.get(
    "/progress-photos/:id",
    requireAuth,
    wrap(async (req, res) => {
      // Solo su dueño autenticado: la foto no tiene URL pública.
      const id = ProgressPhotoIdDto.parse(req.params.id);
      const photo = await repo.getProgressPhoto(req.session!.sub, id);
      if (!photo) throw notFound("Esa foto de progreso no existe");
      const etag = `"${createHash("sha256").update(photo.data).digest("hex").slice(0, 32)}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "private, max-age=86400");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", "inline");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.type(photo.meta.contentType).send(photo.data);
    })
  );

  api.delete(
    "/progress-photos/:id",
    requireAuth,
    wrap(async (req, res) => {
      const id = ProgressPhotoIdDto.parse(req.params.id);
      const deleted = await repo.deleteProgressPhoto(req.session!.sub, id);
      if (!deleted) throw notFound("Esa foto de progreso no existe");
      res.json({ ok: true });
    })
  );


  /* ---------- Rutina compartida usuario a usuario ---------- */

  /*
   * Crear enlace: se construye desde el estado guardado de quien
   * comparte (estructura y orden, sin pesos). Sin quest no hay
   * rutina que compartir.
   */
  api.post(
    "/routine-shares",
    requireAuth,
    wrap(async (req, res) => {
      const state = await repo.getState(req.session!.sub);
      if (!state) {
        throw new ApiError(
          409,
          "ROUTINE_SHARE_NO_QUEST",
          "Configura primero tu rutina para poder compartirla"
        );
      }
      const share = buildRoutineShare(req.session!.sub, req.session!.name, state);
      await repo.saveRoutineShare(share);
      res.json({ share: publicRoutineShare(share) });
    })
  );

  /*
   * Ver el enlace: público a propósito, para que quien lo recibe
   * vea la rutina antes de entrar. Solo estructura y nombre de
   * quien comparte; nunca pesos, email ni progreso.
   */
  api.get(
    "/routine-shares/:code",
    wrap(async (req, res) => {
      const code = RoutineShareCodeDto.parse(req.params.code);
      const share = await repo.getRoutineShare(code);
      if (!share) throw notFound("Ese enlace de rutina no existe");
      if (routineShareExpired(share)) {
        throw new ApiError(410, "ROUTINE_SHARE_EXPIRED", "Ese enlace de rutina ha caducado");
      }
      res.json({ share: publicRoutineShare(share) });
    })
  );

  /*
   * Importar: con sesión, carga la estructura en la cuenta con
   * los pesos de quien recibe. Conserva XP/medallas/peso si ya
   * tenía quest y reinicia el progreso del ciclo (ver
   * importRoutineState).
   */
  api.post(
    "/routine-shares/:code/import",
    requireAuth,
    wrap(async (req, res) => {
      const code = RoutineShareCodeDto.parse(req.params.code);
      const dto = ImportRoutineDto.parse(req.body);
      const share = await repo.getRoutineShare(code);
      if (!share) throw notFound("Ese enlace de rutina no existe");
      if (routineShareExpired(share)) {
        throw new ApiError(410, "ROUTINE_SHARE_EXPIRED", "Ese enlace de rutina ha caducado");
      }
      if (dto.weights.length !== share.exercises.length) {
        throw new ApiError(
          400,
          "ROUTINE_SHARE_WEIGHTS_MISMATCH",
          "Faltan los pesos de algún ejercicio de la rutina"
        );
      }
      const existing = await repo.getState(req.session!.sub);
      const next = importRoutineState(
        existing,
        publicRoutineShare(share),
        dto,
        req.session!.name
      );
      const saved = await repo.saveState(req.session!.sub, next);
      res.json({ state: saved });
    })
  );

  /* Revocar un enlace propio: deja de funcionar al instante. */
  api.delete(
    "/routine-shares/:code",
    requireAuth,
    wrap(async (req, res) => {
      const code = RoutineShareCodeDto.parse(req.params.code);
      const deleted = await repo.deleteRoutineShare(code, req.session!.sub);
      if (!deleted) throw notFound("Ese enlace de rutina no existe");
      res.json({ ok: true });
    })
  );

  /*
   * Copia diaria automática: la llama el cron de Vercel
   * (vercel.json) con el Bearer de CRON_SECRET. Sin secreto
   * configurado no copia nada (503); con secreto erróneo, 401.
   */
  api.get(
    "/cron/backup",
    wrap(async (req, res) => {
      const secret = process.env.CRON_SECRET;
      if (!secret) {
        throw new ApiError(503, "BACKUP_NOT_CONFIGURED", "CRON_SECRET sin configurar");
      }
      const given = Buffer.from(req.headers.authorization ?? "");
      const expected = Buffer.from(`Bearer ${secret}`);
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw unauthorized();
      }
      res.json({ ok: true, ...(await runDailyBackup(backupClient)) });
    })
  );

  /*
   * Hard reset único ordenado por Stefano (2026-12-30): todos a
   * configuración inicial para escoger Boost/Pro. Protegido por
   * CRON_SECRET; dry-run por defecto y ejecución solo con
   * confirmación exacta. Copia previa verificada o no borra.
   */
  api.post(
    "/cron/hard-reset",
    wrap(async (req, res) => {
      const secret = process.env.CRON_SECRET;
      if (!secret) {
        throw new ApiError(503, "RESET_NOT_CONFIGURED", "CRON_SECRET sin configurar");
      }
      const given = Buffer.from(req.headers.authorization ?? "");
      const expected = Buffer.from(`Bearer ${secret}`);
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw unauthorized();
      }
      const body = (req.body ?? {}) as { dryRun?: unknown; confirm?: unknown };
      const dryRun = body.dryRun !== false;
      if (!dryRun && body.confirm !== "HARD-RESET-2026-12-30") {
        throw new ApiError(400, "RESET_CONFIRM_REQUIRED", "Falta la confirmación exacta");
      }
      res.json({ ok: true, ...(await runHardReset(backupClient, { dryRun })) });
    })
  );

  api.use((_req, _res, next) => next(notFound("Endpoint no encontrado")));
  app.use("/api", api);
  app.use(errorHandler);
  return app;
}

export default createApp();
