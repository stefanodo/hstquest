import type { ProgressPhoto } from "./types";

/*
 * Lógica pura de las fotos de progreso de cuerpo completo: orden
 * cronológico, etiquetas, selección antes/después de un ciclo y
 * matemáticas de compresión en cliente. Sin DOM ni red, testeable.
 */

export const PROGRESS_CLIENT_MAX_WIDTH = 1080;
export const PROGRESS_CLIENT_MAX_HEIGHT = 1440;
export const PROGRESS_MAX_ORIGINAL_BYTES = 20 * 1024 * 1024; // 20 MB en cliente

/** Orden cronológico: ciclo, sesión dentro del ciclo y fecha. */
export function sortProgressPhotos(photos: readonly ProgressPhoto[]): ProgressPhoto[] {
  return [...photos].sort(
    (a, b) =>
      a.cycle - b.cycle || a.session - b.session || a.createdAt.localeCompare(b.createdAt)
  );
}

/** Fecha corta en español: «27 dic 2026». */
export function progressDateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Etiqueta de una foto: «Ciclo 1 · Bloque 2 · Sesión 8 · 27 dic 2026». */
export function progressPhotoLabel(photo: ProgressPhoto): string {
  return (
    `Ciclo ${photo.cycle} · Bloque ${photo.block + 1} · Sesión ${photo.session + 1} · ` +
    progressDateLabel(photo.createdAt)
  );
}

export interface BeforeAfter {
  /** Ciclo al que se refiere la comparación. */
  cycle: number;
  /** Primera foto del ciclo, o null si aún no hay ninguna. */
  first: ProgressPhoto | null;
  /** Última foto del ciclo, o null si aún no hay ninguna. */
  last: ProgressPhoto | null;
  /** true si ese ciclo ya terminó y la comparación es definitiva. */
  finished: boolean;
}

/**
 * Antes/después: primera y última foto del ciclo finalizado más
 * reciente. Si el ciclo actual ya terminó (regeneración), es ese; si
 * ya empezó el siguiente, el último ciclo con fotos anteriores; si
 * ninguno terminó, el ciclo actual en curso, marcado sin finalizar
 * para que la UI explique qué falta en vez de fingir el resultado.
 */
export function beforeAfter(
  photos: readonly ProgressPhoto[],
  currentCycle: number,
  currentFinished: boolean
): BeforeAfter {
  const sorted = sortProgressPhotos(photos);
  let cycle = currentCycle;
  let finished = currentFinished;
  if (!currentFinished) {
    const previous = sorted.filter((p) => p.cycle < currentCycle);
    if (previous.length > 0) {
      cycle = previous[previous.length - 1].cycle;
      finished = true;
    }
  }
  const ofCycle = sorted.filter((p) => p.cycle === cycle);
  return {
    cycle,
    first: ofCycle[0] ?? null,
    last: ofCycle[ofCycle.length - 1] ?? null,
    finished,
  };
}

/**
 * Tamaño al que comprimir en el navegador: encaja dentro de
 * 1080×1440 conservando la proporción y sin ampliar fotos pequeñas.
 * El cuerpo entero nunca se recorta.
 */
export function fitWithin(
  width: number,
  height: number,
  maxWidth = PROGRESS_CLIENT_MAX_WIDTH,
  maxHeight = PROGRESS_CLIENT_MAX_HEIGHT
): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
