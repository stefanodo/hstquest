import type { ProgressPhoto } from "./types";

/*
 * Lógica pura de las fotos de progreso de cuerpo completo: orden
 * cronológico, etiquetas y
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
