/*
 * Matemáticas del recorte cuadrado de la foto del héroe.
 *
 * Como en las apps profesionales: el usuario encuadra en un cuadrado
 * (arrastrar para mover, zoom para acercar) y el navegador renderiza
 * el resultado a 512×512 comprimido antes de subir; el original
 * gigante nunca sale del dispositivo. Estas funciones puras calculan
 * qué rectángulo de la imagen original se recorta.
 */

export interface CropRect {
  /** Esquina superior izquierda en píxeles de la imagen original. */
  x: number;
  y: number;
  /** Lado del cuadrado en píxeles de la imagen original. */
  size: number;
}

export const AVATAR_OUTPUT_SIZE = 512;
export const AVATAR_MAX_ORIGINAL_BYTES = 12 * 1024 * 1024; // 12 MB en cliente

/**
 * Rectángulo cuadrado a recortar según zoom y desplazamiento.
 *
 * - zoom = 1: el cuadrado más grande que cabe (lado = min(ancho, alto)).
 * - zoom > 1: cuadrado más pequeño (acercar), hasta 4×.
 * - offsetX/offsetY en [-1, 1]: posición del cuadrado entre los
 *   extremos posibles (0 = centrado). Se satura a ese rango.
 */
export function cropRect(
  imgW: number,
  imgH: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): CropRect {
  const z = Math.min(4, Math.max(1, zoom));
  const size = Math.min(imgW, imgH) / z;
  const clamp = (v: number) => Math.min(1, Math.max(-1, v));
  const maxX = imgW - size;
  const maxY = imgH - size;
  return {
    x: (maxX / 2) * (1 + clamp(offsetX)),
    y: (maxY / 2) * (1 + clamp(offsetY)),
    size,
  };
}

/** Iniciales para el placeholder cuando aún no hay foto. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
