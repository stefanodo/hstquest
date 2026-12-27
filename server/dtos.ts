import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

/** DTOs de entrada/salida. Todo lo que cruza la API se valida aquí. */

export const GoogleLoginDto = z.object({
  credential: z.string().min(10, "Falta el token de Google"),
});
export type GoogleLoginDto = z.infer<typeof GoogleLoginDto>;

export const DemoLoginDto = z.object({
  name: z.string().trim().min(1, "Escribe un nombre").max(60),
});
export type DemoLoginDto = z.infer<typeof DemoLoginDto>;

export const ExerciseDto = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  group: z.enum(["upper", "lower"]),
  sets: z.number().int().min(1).max(3),
  rm15: z.number().min(0).max(1000),
  rm10: z.number().min(0).max(1000),
  rm5: z.number().min(0).max(1000),
});

export const ProfileDto = z.object({
  name: z.string().trim().min(1).max(60),
  variant: z.enum(["full", "short"]),
  negatives: z.boolean(),
  decond: z.number().int().min(9).max(14),
  cycle: z.number().int().min(1).max(999),
});

export const QuestStateDto = z.object({
  profile: ProfileDto,
  exercises: z.array(ExerciseDto).min(1).max(30),
  progress: z.object({
    current: z.number().int().min(0).max(100),
    completed: z.record(
      z.string().regex(/^\d+$/),
      z.object({ date: z.string().datetime(), xp: z.number().int().min(0).max(10000) })
    ),
    // Lector tolerante: clientes antiguos enviaban null en las series no
    // marcadas ([null, null, true]); se normaliza a false en vez de 400.
    // El cliente actual siempre envía booleanos densos.
    checks: z.record(
      z.string().regex(/^\d+$/),
      z.record(
        z.string().max(64),
        z.array(z.boolean().nullable().transform((v) => v ?? false)).max(3)
      )
    ),
  }),
  xp: z.number().int().min(0).max(10_000_000),
  weightLogs: z
    .array(z.object({ date: z.string().datetime(), kg: z.number().positive().max(500) }))
    .max(5000),
  phase: z.enum(["training", "regen"]),
  regenStart: z.string().datetime().nullable(),
  theme: z.enum(["auto", "light", "dark"]),
  createdAt: z.string().datetime(),
});
export type QuestStateDto = z.infer<typeof QuestStateDto>;

export interface UserDto {
  id: string;
  name: string;
  email: string | null;
  /** Foto de Google (solo cuentas Google); la foto del héroe manda. */
  picture: string | null;
  /**
   * URL de la foto del héroe subida por el usuario
   * (/api/avatar?v=<versión>, solo para su dueño autenticado) o null.
   */
  avatarUrl: string | null;
  provider: "google" | "demo";
}

/** Metadatos de la foto del héroe ya optimizada y guardada. */
export const AvatarDto = z.object({
  url: z.string(),
  contentType: z.literal("image/webp"),
  width: z.number().int(),
  height: z.number().int(),
  size: z.number().int(),
  updatedAt: z.string().datetime(),
});
export type AvatarDto = z.infer<typeof AvatarDto>;

export interface AuthConfigDto {
  googleClientId: string | null;
  demoEnabled: boolean;
}
