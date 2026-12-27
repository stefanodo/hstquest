import sharp, { type Metadata } from "sharp";
import { ApiError } from "./errors.js";

/*
 * Foto del héroe, como en las apps profesionales:
 *
 * 1. El cliente recorta en cuadrado y comprime antes de subir.
 * 2. El servidor NO se fía de la extensión ni del Content-Type: detecta
 *    el formato real por magic bytes y rechaza todo lo que no sea
 *    JPEG, PNG o WebP.
 * 3. Límite de tamaño de subida y de píxeles (anti bomba de
 *    descompresión) antes de decodificar.
 * 4. Re-codificación con sharp: auto-orienta desde EXIF, recorta a
 *    cuadrado 512×512 y emite WebP de calidad 82 SIN metadatos (sharp
 *    no copia EXIF/GPS salvo que se pida expresamente). Lo que se
 *    guarda nunca es el archivo original del usuario.
 * 5. Nombre de archivo generado por el servidor por cuenta; la foto
 *    vive en almacenamiento privado y solo se sirve a su dueño
 *    autenticado (ver endpoints en app.ts).
 */

export const AVATAR_SIZE = 512;
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // subida máxima: 5 MB
export const AVATAR_MAX_PIXELS = 40_000_000; // 40 MP: anti bomba de descompresión
export const AVATAR_MIN_SIDE = 64; // lado mínimo aceptado

export type AvatarInputFormat = "jpeg" | "png" | "webp";

/**
 * Detecta el formato real por los magic bytes del archivo.
 * Devuelve null si no es una imagen aceptada, diga lo que diga el
 * nombre del archivo o el Content-Type declarado.
 */
export function sniffImageFormat(buf: Buffer): AvatarInputFormat | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg"; // FF D8 FF
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png"; // 89 50 4E 47 0D 0A 1A 0A
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp"; // RIFF....WEBP
  }
  return null;
}

export interface ProcessedAvatar {
  data: Buffer;
  contentType: "image/webp";
  width: number;
  height: number;
  size: number;
}

/**
 * Valida y optimiza la foto subida. Lanza ApiError con el formato
 * uniforme si el archivo no es válido. El resultado es siempre un
 * WebP cuadrado de 512×512 sin metadatos EXIF.
 */
export async function processAvatarUpload(buf: Buffer): Promise<ProcessedAvatar> {
  if (buf.length === 0) {
    throw new ApiError(400, "AVATAR_EMPTY", "El archivo de la foto está vacío");
  }
  if (buf.length > AVATAR_MAX_BYTES) {
    throw new ApiError(413, "AVATAR_TOO_LARGE", "La foto supera el tamaño máximo de 5 MB");
  }
  const format = sniffImageFormat(buf);
  if (!format) {
    throw new ApiError(
      415,
      "AVATAR_UNSUPPORTED_TYPE",
      "Formato no admitido: sube una imagen JPEG, PNG o WebP"
    );
  }

  let meta: Metadata;
  try {
    meta = await sharp(buf, { limitInputPixels: AVATAR_MAX_PIXELS }).metadata();
  } catch {
    throw new ApiError(400, "AVATAR_INVALID_IMAGE", "La imagen está dañada o no se pudo leer");
  }
  // Doble comprobación: lo que sharp decodifica debe coincidir con los
  // magic bytes (un políglota que se declare JPEG y decodifique otra
  // cosa no pasa).
  if (meta.format !== format) {
    throw new ApiError(415, "AVATAR_UNSUPPORTED_TYPE", "El contenido no coincide con una imagen JPEG, PNG o WebP");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width < AVATAR_MIN_SIDE || height < AVATAR_MIN_SIDE) {
    throw new ApiError(
      400,
      "AVATAR_TOO_SMALL",
      `La foto es demasiado pequeña: mínimo ${AVATAR_MIN_SIDE}×${AVATAR_MIN_SIDE} píxeles`
    );
  }
  if (width * height > AVATAR_MAX_PIXELS) {
    throw new ApiError(413, "AVATAR_TOO_LARGE", "La foto tiene demasiados píxeles");
  }

  let data: Buffer;
  try {
    data = await sharp(buf, { limitInputPixels: AVATAR_MAX_PIXELS })
      .rotate() // auto-orienta con el EXIF y después lo descarta
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "centre" })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
  } catch {
    throw new ApiError(400, "AVATAR_INVALID_IMAGE", "La imagen está dañada o no se pudo procesar");
  }

  // Verificación final: lo guardado es WebP de verdad.
  if (sniffImageFormat(data) !== "webp") {
    throw new ApiError(500, "AVATAR_PROCESSING_ERROR", "No se pudo optimizar la foto");
  }

  return { data, contentType: "image/webp", width: AVATAR_SIZE, height: AVATAR_SIZE, size: data.length };
}
