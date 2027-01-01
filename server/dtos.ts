import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

/** DTOs de entrada/salida. Todo lo que cruza la API se valida aquí. */

export const GoogleLoginDto = z.object({
  credential: z.string().min(10, "Falta el token de Google"),
});
export type GoogleLoginDto = z.infer<typeof GoogleLoginDto>;

export const ExerciseDto = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  group: z.enum(["upper", "lower"]),
  sets: z.number().int().min(1).max(3),
  rm15: z.number().min(0).max(1000),
  rm10: z.number().min(0).max(1000),
  rm5: z.number().min(0).max(1000),
  // Posición en la sesión, separada del id estable (las series
  // marcadas van por id). Opcional para estados anteriores a
  // v1.9.0: sin el campo manda la posición en el array y el
  // cliente lo rellena al cargar. Entero reindexado 0..n-1.
  order: z.number().int().min(0).max(1000).optional(),
});

export const ProfileDto = z.object({
  name: z.string().trim().min(1).max(60),
  variant: z.enum(["full", "short"]),
  negatives: z.boolean(),
  decond: z.number().int().min(9).max(14),
  cycle: z.number().int().min(1).max(999),
  // Boost Performance 10/20; 0/ausente = Desarrollo. Tope sano 20%.
  boostPercent: z.union([z.literal(0), z.literal(10), z.literal(20)]).default(0),
  // Fecha local de inicio del ciclo (YYYY-MM-DD): ancla el
  // calendario lun/mié/vie del Mapa. Opcional en estados
  // anteriores; sin ella el cliente la deriva sin reescribir
  // historia.
  cycleStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const QuestStateDto = z.object({
  profile: ProfileDto,
  exercises: z.array(ExerciseDto).min(1).max(30),
  progress: z.object({
    current: z.number().int().min(0).max(100),
    completed: z.record(
      z.string().regex(/^\d+$/),
      z.object({ date: z.iso.datetime(), xp: z.number().int().min(0).max(10000) })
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
    .array(z.object({ date: z.iso.datetime(), kg: z.number().positive().max(500) }))
    .max(5000),
  phase: z.enum(["training", "regen"]),
  regenStart: z.iso.datetime().nullable(),
  theme: z.enum(["auto", "light", "dark"]),
  // Unidad de peso del switch de Ajustes (kg por defecto,
  // independiente del idioma). Solo presentación/entrada: los
  // pesos guardados siguen en kg. Defecto para estados y
  // clientes anteriores, como medals/stats.
  weightUnit: z.enum(["kg", "lb"]).default("kg"),
  createdAt: z.iso.datetime(),
  // Medallas ganadas con su fecha (null = ganada antes de que
  // existiera el registro; nunca se inventa la fecha). Opcional
  // con defecto para estados y clientes anteriores a las medallas
  // 3D: sin el campo, el estado sigue siendo válido.
  medals: z
    .record(
      z.string().regex(/^[a-z0-9-]{1,40}$/),
      z.object({ earnedAt: z.iso.datetime().nullable() })
    )
    .default({}),
  // Estadísticas de por vida entre ciclos (tonelaje acumulado para
  // su medalla). Mismo criterio de compatibilidad que `medals`.
  stats: z
    .object({ tonnageKg: z.number().min(0).max(1_000_000_000) })
    .default({ tonnageKg: 0 }),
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
  updatedAt: z.iso.datetime(),
});
export type AvatarDto = z.infer<typeof AvatarDto>;

export interface AuthConfigDto {
  googleClientId: string | null;
  /** Cliente OAuth iOS para la app SwiftUI (identificador público). */
  googleIosClientId: string | null;
  /** Confirmación por correo tras borrar la cuenta: activa solo
   *  si hay proveedor configurado (RESEND_API_KEY + EMAIL_FROM). */
  emailConfirmation: boolean;
}

/**
 * Foto de progreso de cuerpo completo asociada a una sesión concreta
 * del ciclo. Una foto por hueco (ciclo + sesión): subir otra para el
 * mismo hueco la sustituye. El id lo genera el servidor a partir del
 * hueco (`c<ciclo>-s<sesión>`), nunca el nombre del archivo.
 */
export const ProgressPhotoDto = z.object({
  id: z.string().regex(/^c\d{1,3}-s\d{1,2}$/),
  cycle: z.number().int().min(1).max(999),
  block: z.number().int().min(0).max(3),
  session: z.number().int().min(0).max(23),
  url: z.string(),
  contentType: z.literal("image/webp"),
  width: z.number().int(),
  height: z.number().int(),
  size: z.number().int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ProgressPhotoDto = z.infer<typeof ProgressPhotoDto>;

/**
 * Campos de texto del multipart de subida. Llegan como strings y se
 * fuerzan a entero; el bloque debe casar con la sesión (6 por bloque).
 */
export const ProgressPhotoUploadDto = z
  .object({
    cycle: z.coerce.number().int().min(1).max(999),
    block: z.coerce.number().int().min(0).max(3),
    session: z.coerce.number().int().min(0).max(23),
  })
  .refine((v) => Math.floor(v.session / 6) === v.block, {
    message: "El bloque no corresponde a la sesión",
    path: ["block"],
  });
export type ProgressPhotoUploadDto = z.infer<typeof ProgressPhotoUploadDto>;

/** Id de foto de progreso válido, tal como lo genera el servidor. */
export const ProgressPhotoIdDto = z.string().regex(/^c\d{1,3}-s\d{1,2}$/);

/** Id determinista del hueco ciclo+sesión. */
export function progressPhotoId(cycle: number, session: number): string {
  return `c${cycle}-s${session}`;
}

/**
 * Rutina compartida usuario a usuario (v1.9.0): estructura sin
 * pesos. Quien la recibe pone sus kilos según su capacidad; los
 * máximos de quien comparte nunca viajan en el enlace.
 */
export const SharedExerciseDto = z.object({
  name: z.string().trim().min(1).max(80),
  group: z.enum(["upper", "lower"]),
  sets: z.number().int().min(1).max(3),
  order: z.number().int().min(0).max(1000),
});
export type SharedExerciseDto = z.infer<typeof SharedExerciseDto>;

/** Lo que ve quien abre el enlace: sin email ni id de la cuenta. */
export const RoutineShareDto = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{12,32}$/),
  sharedBy: z.string().min(1).max(60),
  variant: z.enum(["full", "short"]),
  negatives: z.boolean(),
  decond: z.number().int().min(9).max(14),
  exercises: z.array(SharedExerciseDto).min(1).max(30),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type RoutineShareDto = z.infer<typeof RoutineShareDto>;

/** Código de enlace válido, tal como lo genera el servidor. */
export const RoutineShareCodeDto = z.string().regex(/^[A-Za-z0-9_-]{12,32}$/);

/**
 * Importación: los pesos de quien recibe, alineados por posición
 * con los ejercicios compartidos. Nombre de héroe solo si aún no
 * tiene quest (si ya tiene, conserva el suyo).
 */
export const ImportRoutineDto = z.object({
  heroName: z.string().trim().min(1).max(60).optional(),
  // Fecha local del receptor al cargar la rutina: su ciclo
  // empieza ese día en su zona horaria, no en la del servidor.
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  // Unidad elegida por quien recibe (los pesos de abajo ya viajan
  // convertidos a kg canónicos); se guarda en su estado.
  weightUnit: z.enum(["kg", "lb"]).default("kg"),
  weights: z
    .array(
      z.object({
        rm15: z.number().min(0).max(1000),
        rm10: z.number().min(0).max(1000),
        rm5: z.number().min(0).max(1000),
      })
    )
    .min(1)
    .max(30),
});
export type ImportRoutineDto = z.infer<typeof ImportRoutineDto>;
