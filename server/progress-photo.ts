import sharp, { type Metadata, type OutputInfo } from "sharp";
import { AVATAR_MAX_PIXELS, AVATAR_MIN_SIDE, sniffImageFormat } from "./avatar.js";
import { ApiError } from "./errors.js";

/*
 * Foto de progreso de cuerpo completo: mismo patrón securizado que la
 * foto del héroe (ver avatar.ts), adaptado a retrato de cuerpo entero.
 *
 * 1. El cliente comprime antes de subir (máx. 1080×1440); el original
 *    nunca sale del dispositivo.
 * 2. El servidor detecta el formato real por magic bytes y rechaza
 *    todo lo que no sea JPEG, PNG o WebP, diga lo que diga el cliente.
 * 3. Límites de tamaño y de píxeles antes de decodificar.
 * 4. Re-codificación con sharp: auto-orienta desde EXIF, encaja dentro
 *    de 1080×1440 sin recortar (el cuerpo entero se conserva) y emite
 *    WebP de calidad 82 SIN metadatos EXIF/GPS.
 * 5. Vive en almacenamiento privado por cuenta y solo se sirve a su
 *    dueño autenticado; no hay URL pública.
 */

export const PROGRESS_MAX_WIDTH = 1080;
export const PROGRESS_MAX_HEIGHT = 1440;
export const PROGRESS_MAX_BYTES = 8 * 1024 * 1024; // subida máxima: 8 MB
/** Tope de fotos por cuenta (una por sesión: ~8 ciclos completos). */
export const PROGRESS_MAX_PHOTOS = 200;

export interface ProcessedProgressPhoto {
  data: Buffer;
  contentType: "image/webp";
  width: number;
  height: number;
  size: number;
}

/**
 * Valida y optimiza la foto de progreso subida. Lanza ApiError con el
 * formato uniforme si el archivo no es válido. El resultado es siempre
 * un WebP sin metadatos, encajado en 1080×1440 y sin recortar.
 */
export async function processProgressPhotoUpload(
  buf: Buffer
): Promise<ProcessedProgressPhoto> {
  if (buf.length === 0) {
    throw new ApiError(400, "PROGRESS_PHOTO_EMPTY", "El archivo de la foto está vacío");
  }
  if (buf.length > PROGRESS_MAX_BYTES) {
    throw new ApiError(413, "PROGRESS_PHOTO_TOO_LARGE", "La foto supera el tamaño máximo de 8 MB");
  }
  const format = sniffImageFormat(buf);
  if (!format) {
    throw new ApiError(
      415,
      "PROGRESS_PHOTO_UNSUPPORTED_TYPE",
      "Formato no admitido: sube una imagen JPEG, PNG o WebP"
    );
  }

  let meta: Metadata;
  try {
    meta = await sharp(buf, { limitInputPixels: AVATAR_MAX_PIXELS }).metadata();
  } catch {
    throw new ApiError(400, "PROGRESS_PHOTO_INVALID_IMAGE", "La imagen está dañada o no se pudo leer");
  }
  if (meta.format !== format) {
    throw new ApiError(
      415,
      "PROGRESS_PHOTO_UNSUPPORTED_TYPE",
      "El contenido no coincide con una imagen JPEG, PNG o WebP"
    );
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width < AVATAR_MIN_SIDE || height < AVATAR_MIN_SIDE) {
    throw new ApiError(
      400,
      "PROGRESS_PHOTO_TOO_SMALL",
      `La foto es demasiado pequeña: mínimo ${AVATAR_MIN_SIDE}×${AVATAR_MIN_SIDE} píxeles`
    );
  }
  if (width * height > AVATAR_MAX_PIXELS) {
    throw new ApiError(413, "PROGRESS_PHOTO_TOO_LARGE", "La foto tiene demasiados píxeles");
  }

  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(buf, { limitInputPixels: AVATAR_MAX_PIXELS })
      .rotate() // auto-orienta con el EXIF y después lo descarta
      .resize(PROGRESS_MAX_WIDTH, PROGRESS_MAX_HEIGHT, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ApiError(400, "PROGRESS_PHOTO_INVALID_IMAGE", "La imagen está dañada o no se pudo procesar");
  }

  if (sniffImageFormat(out.data) !== "webp") {
    throw new ApiError(500, "PROGRESS_PHOTO_PROCESSING_ERROR", "No se pudo optimizar la foto");
  }

  return {
    data: out.data,
    contentType: "image/webp",
    width: out.info.width,
    height: out.info.height,
    size: out.data.length,
  };
}
