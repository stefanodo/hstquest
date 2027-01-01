import { randomBytes } from "node:crypto";
import type {
  ImportRoutineDto,
  QuestStateDto,
  RoutineShareDto,
} from "./dtos.js";

/*
 * Compartir rutina usuario a usuario (v1.9.0, idea de Ana Maria):
 * quien comparte genera un enlace con código; quien lo abre carga
 * la estructura (ejercicios, grupos, orden y series) en su cuenta
 * y pone sus propios pesos. Los máximos de quien comparte nunca
 * viajan: el enlace lleva solo la estructura.
 *
 * El orden viaja como campo `order` entero reindexado, separado
 * del id estable de cada ejercicio. Al importar se generan ids
 * nuevos para la cuenta receptora: sus series marcadas (por id)
 * jamás se mezclan con las de quien compartió.
 */

/** Días que vive un enlace de rutina compartida. */
export const ROUTINE_SHARE_TTL_DAYS = 30;

/** Registro guardado: el DTO público más el dueño (nunca se expone). */
export interface StoredRoutineShare extends RoutineShareDto {
  ownerId: string;
}

/** Código de enlace: 16 caracteres base64url de aleatoriedad real. */
export function newShareCode(): string {
  return randomBytes(12).toString("base64url");
}

/** Id de ejercicio nuevo para la cuenta que importa. */
export function newExerciseId(): string {
  return randomBytes(6).toString("base64url");
}

/**
 * Construye el enlace desde el estado de quien comparte, en su
 * orden de sesión actual y sin ningún peso.
 */
export function buildRoutineShare(
  ownerId: string,
  sharedBy: string,
  state: QuestStateDto,
  now: Date = new Date(),
  code: string = newShareCode()
): StoredRoutineShare {
  const ordered = state.exercises
    .map((exercise, index) => ({ exercise, index }))
    .sort(
      (a, b) =>
        (a.exercise.order ?? a.index) - (b.exercise.order ?? b.index) ||
        a.index - b.index
    )
    .map(({ exercise }) => exercise);
  return {
    code,
    ownerId,
    sharedBy,
    variant: state.profile.variant,
    negatives: state.profile.negatives,
    decond: state.profile.decond,
    exercises: ordered.map((exercise, order) => ({
      name: exercise.name,
      group: exercise.group,
      sets: exercise.sets,
      order,
    })),
    createdAt: now.toISOString(),
    expiresAt: new Date(
      now.getTime() + ROUTINE_SHARE_TTL_DAYS * 24 * 60 * 60 * 1000
    ).toISOString(),
  };
}

/** Vista pública del enlace: sin el id de la cuenta dueña. */
export function publicRoutineShare(share: StoredRoutineShare): RoutineShareDto {
  const { ownerId: _ownerId, ...rest } = share;
  return rest;
}

export function routineShareExpired(
  share: RoutineShareDto,
  now: Date = new Date()
): boolean {
  return Date.parse(share.expiresAt) <= now.getTime();
}

/**
 * Estado resultante de importar la rutina con los pesos de quien
 * recibe (alineados por posición).
 *
 * - Sin quest previa: aventura nueva, ciclo 1, con su nombre.
 * - Con quest: conserva héroe, ciclo, XP, medallas, estadísticas,
 *   peso corporal, apariencia y fecha de creación; sustituye
 *   ejercicios y configuración del ciclo y reinicia el progreso
 *   del ciclo en curso (las sesiones marcadas eran de otra
 *   rutina). Las fotos de progreso no se tocan.
 */
export function importRoutineState(
  existing: QuestStateDto | null,
  share: RoutineShareDto,
  dto: ImportRoutineDto,
  fallbackHeroName: string,
  now: Date = new Date(),
  makeId: () => string = newExerciseId
): QuestStateDto {
  const exercises = share.exercises.map((exercise, order) => ({
    id: makeId(),
    name: exercise.name,
    group: exercise.group,
    sets: exercise.sets,
    rm15: dto.weights[order]?.rm15 ?? 0,
    rm10: dto.weights[order]?.rm10 ?? 0,
    rm5: dto.weights[order]?.rm5 ?? 0,
    order,
  }));
  const profile = {
    name: existing?.profile.name ?? dto.heroName ?? fallbackHeroName,
    variant: share.variant,
    negatives: share.negatives,
    decond: share.decond,
    cycle: existing?.profile.cycle ?? 1,
    boostPercent: existing?.profile.boostPercent ?? 0,
    cycleStartDate: dto.startDate ?? now.toISOString().slice(0, 10),
  };
  return {
    profile,
    exercises,
    progress: { current: 0, completed: {}, checks: {} },
    xp: existing?.xp ?? 0,
    weightLogs: existing?.weightLogs ?? [],
    phase: "training",
    regenStart: null,
    theme: existing?.theme ?? "auto",
    weightUnit: existing?.weightUnit ?? dto.weightUnit ?? "kg",
    createdAt: existing?.createdAt ?? now.toISOString(),
    medals: existing?.medals ?? {},
    stats: existing?.stats ?? { tonnageKg: 0 },
  };
}
