import { OpenAPIRegistry, OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  AvatarDto,
  GoogleLoginDto,
  ImportRoutineDto,
  ProgressPhotoDto,
  QuestStateDto,
  RoutineShareDto,
} from "./dtos.js";

/*
 * Especificación OpenAPI generada desde los mismos DTOs Zod que validan
 * la API: la documentación no se desincroniza del código.
 * UI de Swagger en /api/docs, especificación en /api/openapi.json.
 */

const registry = new OpenAPIRegistry();

const ErrorDto = registry.register(
  "Error",
  z.object({
    error: z.object({
      code: z.string().openapi({ example: "VALIDATION_ERROR" }),
      message: z.string().openapi({ example: "profile.decond: Too big: expected number to be <=14" }),
    }),
  })
);

const UserDto = registry.register(
  "User",
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().nullable(),
    picture: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    provider: z.enum(["google", "demo"]),
  })
);

const AuthConfigDto = registry.register(
  "AuthConfig",
  z.object({
    googleClientId: z.string().nullable(),
    googleIosClientId: z.string().nullable(),
    emailConfirmation: z.boolean(),
  })
);

registry.register("Avatar", AvatarDto);
registry.register("GoogleLogin", GoogleLoginDto);
registry.register("QuestState", QuestStateDto);
registry.register("ProgressPhoto", ProgressPhotoDto);
const RoutineShareDtoRegistered = registry.register("RoutineShare", RoutineShareDto);
registry.register("ImportRoutine", ImportRoutineDto);

registry.registerComponent("securitySchemes", "sessionCookie", {
  type: "apiKey",
  in: "cookie",
  name: "hst_session",
  description: "JWT de sesión (HS256) en cookie httpOnly, emitido al entrar con Google.",
});

const json = (schema: z.ZodType) => ({ content: { "application/json": { schema } } });
const errors = {
  400: { description: "DTO de entrada no válido", ...json(ErrorDto) },
  401: { description: "Sin sesión o sesión caducada", ...json(ErrorDto) },
  500: { description: "Error interno", ...json(ErrorDto) },
};
const secured = [{ sessionCookie: [] }];

registry.registerPath({
  method: "get",
  path: "/api/health",
  tags: ["Sistema"],
  summary: "Estado del servicio",
  responses: { 200: { description: "OK", ...json(z.object({ ok: z.boolean(), service: z.string(), time: z.string() })) } },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/config",
  tags: ["Auth"],
  summary: "Configuración pública de acceso (Client ID de Google)",
  responses: { 200: { description: "Configuración", ...json(AuthConfigDto) } },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/google",
  tags: ["Auth"],
  summary: "Entrar con Google, web o app iOS (verifica el ID token contra las claves públicas de Google; audiencia cliente web o iOS)",
  request: { body: json(GoogleLoginDto) },
  responses: {
    200: { description: "Sesión creada (cookie hst_session)", ...json(z.object({ user: UserDto })) },
    ...errors,
    501: { description: "Google no configurado en el servidor", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/logout",
  tags: ["Auth"],
  summary: "Cerrar sesión",
  responses: { 200: { description: "Sesión cerrada", ...json(z.object({ ok: z.boolean() })) } },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/me",
  tags: ["Auth"],
  summary: "Usuario de la sesión actual (null si es visitante)",
  responses: {
    200: {
      description: "Usuario actual o null sin sesión",
      ...json(z.object({ user: UserDto.nullable() })),
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/account",
  tags: ["Auth"],
  summary:
    "Eliminar la cuenta y todos sus datos (usuario, estado, foto del héroe y fotos de progreso) a petición de su titular; cierra la sesión",
  security: secured,
  responses: {
    200: {
      description:
        "Cuenta y datos eliminados; emailConfirmation dice si la confirmación por correo se envió, no hay proveedor configurado, la cuenta no tenía correo o el envío falló",
      ...json(
        z.object({
          ok: z.boolean(),
          emailConfirmation: z.enum(["sent", "not_configured", "no_email", "failed"]),
        })
      ),
    },
    401: errors[401],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/state",
  tags: ["Quest"],
  summary: "Estado de la quest de la cuenta (null si aún no se ha configurado)",
  security: secured,
  responses: {
    200: { description: "Estado guardado", ...json(z.object({ state: QuestStateDto.nullable() })) },
    401: errors[401],
  },
});

registry.registerPath({
  method: "put",
  path: "/api/state",
  tags: ["Quest"],
  summary: "Guardar el estado completo de la quest (validado por DTO)",
  security: secured,
  request: { body: json(QuestStateDto) },
  responses: {
    200: { description: "Estado guardado", ...json(z.object({ state: QuestStateDto })) },
    ...errors,
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/state",
  tags: ["Quest"],
  summary: "Borrar el estado de la quest (empezar de cero)",
  security: secured,
  responses: {
    200: { description: "Estado borrado", ...json(z.object({ ok: z.boolean() })) },
    401: errors[401],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/avatar",
  tags: ["Héroe"],
  summary:
    "Subir la foto del héroe (multipart, campo «avatar»). Se valida por magic bytes (JPEG/PNG/WebP, máx. 5 MB), se re-codifica a WebP 512×512 sin EXIF y se guarda en privado por cuenta",
  security: secured,
  request: {
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            avatar: z.string().openapi({ type: "string", format: "binary" }),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: "Foto optimizada y guardada", ...json(z.object({ avatar: AvatarDto })) },
    400: { description: "Falta la foto o la imagen no es válida", ...json(ErrorDto) },
    401: errors[401],
    413: { description: "Foto demasiado grande (máx. 5 MB / 40 MP)", ...json(ErrorDto) },
    415: { description: "Formato no admitido (solo JPEG, PNG o WebP reales)", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/avatar",
  tags: ["Héroe"],
  summary: "Foto del héroe de la cuenta (solo su dueño autenticado; sin URL pública)",
  security: secured,
  responses: {
    200: {
      description: "Imagen WebP 512×512",
      content: { "image/webp": { schema: z.string().openapi({ type: "string", format: "binary" }) } },
    },
    401: errors[401],
    404: { description: "Aún no hay foto subida", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/avatar",
  tags: ["Héroe"],
  summary: "Quitar la foto del héroe",
  security: secured,
  responses: {
    200: {
      description: "Foto borrada",
      ...json(z.object({ ok: z.boolean(), avatar: AvatarDto.nullable() })),
    },
    401: errors[401],
  },
});

registry.registerPath({
  method: "get",
  path: "/api/progress-photos",
  tags: ["Progreso"],
  summary:
    "Fotos de progreso de cuerpo completo de la cuenta, en orden cronológico (ciclo y sesión)",
  security: secured,
  responses: {
    200: {
      description: "Fotos de progreso (metadatos; los bytes van por su ruta)",
      ...json(z.object({ photos: z.array(ProgressPhotoDto) })),
    },
    401: errors[401],
  },
});

registry.registerPath({
  method: "post",
  path: "/api/progress-photos",
  tags: ["Progreso"],
  summary:
    "Subir la foto de progreso de una sesión (multipart, campo «photo» + cycle/block/session). Una por hueco ciclo+sesión: subir otra la sustituye. Se valida por magic bytes (JPEG/PNG/WebP, máx. 8 MB), se re-codifica a WebP sin EXIF encajada en 1080×1440 y se guarda en privado por cuenta",
  security: secured,
  request: {
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            photo: z.string().openapi({ type: "string", format: "binary" }),
            cycle: z.number().int().min(1).max(999),
            block: z.number().int().min(0).max(3),
            session: z.number().int().min(0).max(23),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: "Foto optimizada y guardada", ...json(z.object({ photo: ProgressPhotoDto })) },
    400: { description: "Falta la foto, la imagen no es válida o el hueco no casa", ...json(ErrorDto) },
    401: errors[401],
    409: { description: "Máximo de fotos por cuenta alcanzado", ...json(ErrorDto) },
    413: { description: "Foto demasiado grande (máx. 8 MB / 40 MP)", ...json(ErrorDto) },
    415: { description: "Formato no admitido (solo JPEG, PNG o WebP reales)", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/progress-photos/{id}",
  tags: ["Progreso"],
  summary: "Foto de progreso de la cuenta (solo su dueño autenticado; sin URL pública)",
  security: secured,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: {
      description: "Imagen WebP encajada en 1080×1440",
      content: { "image/webp": { schema: z.string().openapi({ type: "string", format: "binary" }) } },
    },
    401: errors[401],
    404: { description: "Esa foto no existe", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/progress-photos/{id}",
  tags: ["Progreso"],
  summary: "Borrar una foto de progreso",
  security: secured,
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: { description: "Foto borrada", ...json(z.object({ ok: z.boolean() })) },
    401: errors[401],
    404: { description: "Esa foto no existe", ...json(ErrorDto) },
  },
});


registry.registerPath({
  method: "post",
  path: "/api/routine-shares",
  tags: ["Rutina compartida"],
  summary:
    "Crear un enlace para compartir mi rutina (ejercicios, grupos, orden y series, sin pesos) con otra cuenta; caduca en 30 días y se puede revocar",
  security: secured,
  responses: {
    200: { description: "Enlace creado", ...json(z.object({ share: RoutineShareDtoRegistered })) },
    401: errors[401],
    409: { description: "Aún no hay rutina configurada que compartir", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/routine-shares/{code}",
  tags: ["Rutina compartida"],
  summary:
    "Ver la rutina de un enlace compartido (público: solo estructura y nombre de quien comparte, nunca pesos ni progreso)",
  request: { params: z.object({ code: z.string() }) },
  responses: {
    200: { description: "Rutina compartida", ...json(z.object({ share: RoutineShareDtoRegistered })) },
    404: { description: "Ese enlace no existe", ...json(ErrorDto) },
    410: { description: "Ese enlace ha caducado", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "post",
  path: "/api/routine-shares/{code}/import",
  tags: ["Rutina compartida"],
  summary:
    "Cargar la rutina compartida en mi cuenta con mis propios pesos (conserva XP, medallas y peso corporal; reinicia el progreso del ciclo)",
  security: secured,
  request: {
    params: z.object({ code: z.string() }),
    body: json(ImportRoutineDto),
  },
  responses: {
    200: { description: "Rutina cargada", ...json(z.object({ state: QuestStateDto })) },
    ...errors,
    404: { description: "Ese enlace no existe", ...json(ErrorDto) },
    410: { description: "Ese enlace ha caducado", ...json(ErrorDto) },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/routine-shares/{code}",
  tags: ["Rutina compartida"],
  summary: "Revocar un enlace de rutina propio",
  security: secured,
  request: { params: z.object({ code: z.string() }) },
  responses: {
    200: { description: "Enlace revocado", ...json(z.object({ ok: z.boolean() })) },
    401: errors[401],
    404: { description: "Ese enlace no existe o no es tuyo", ...json(ErrorDto) },
  },
});

export function openApiDocument(): Record<string, unknown> {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: "HST Quest API",
      version: "1.11.10",
      contact: { name: "HST Quest Support", email: "support@hstquest.com" },
      description:
        "Backend de HST Quest: autenticación con Google, estado de la quest por cuenta, DTOs validados con Zod y errores uniformes { error: { code, message } }.",
    },
    servers: [{ url: "/", description: "Mismo origen (Vercel o Docker)" }],
  }) as unknown as Record<string, unknown>;
}

/** Página de Swagger UI (assets desde CDN oficial de Swagger). */
export const swaggerUiHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HST Quest API — Swagger</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin></script>
<script>
  window.onload = () => {
    window.ui = SwaggerUIBundle({
      url: "/api/openapi.json",
      dom_id: "#swagger-ui",
      deepLinking: true,
      presets: [SwaggerUIBundle.presets.apis],
    });
  };
</script>
</body>
</html>`;
