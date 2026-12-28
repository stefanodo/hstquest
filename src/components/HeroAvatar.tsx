import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import {
  AVATAR_MAX_ORIGINAL_BYTES,
  AVATAR_OUTPUT_SIZE,
  cropRect,
  initialsOf,
} from "../lib/avatar-crop";
import { isPlusMember } from "../lib/freemium";
import type { User } from "../lib/types";
import { api } from "../services/api";
import { useStores } from "../stores/context";
import { IconCamera } from "./Icons";
import { useToast } from "./Toasts";

/*
 * Foto del héroe, como en las apps profesionales.
 *
 * Precedencia de la foto mostrada:
 *   1. Foto propia subida por el usuario (manda siempre).
 *   2. Foto de perfil de Google (claim `picture` del ID token,
 *      guardada en el perfil al hacer login): es la foto por defecto
 *      al conectar la cuenta de Google.
 *   3. Placeholder con iniciales (demo sin foto, o Google sin foto).
 * Quitar la foto propia restaura la de Google, no el placeholder.
 *
 * Subida: selector de imagen, recorte cuadrado con arrastre y zoom, y
 * compresión en el navegador a 512×512 (WebP, o JPEG si el navegador
 * no codifica WebP) antes de subir. El original nunca sale del
 * dispositivo; el servidor vuelve a validar y re-codificar.
 */
export function resolveAvatarSrc(user: Pick<User, "avatarUrl" | "picture"> | null): string | null {
  if (!user) return null;
  return user.avatarUrl ?? user.picture ?? null;
}

/**
 * Avatar de solo lectura (cabeceras, cuenta): foto o iniciales.
 * Si el usuario es Plus (simulación activa en modo Plus), la foto
 * lleva el distintivo dorado «PLUS» sobre su borde inferior, en
 * Ajustes, Mapa y Héroe. El usuario gratuito no lleva distintivo.
 */
export const AvatarImage = observer(function AvatarImage({
  name,
  size = 44,
}: {
  name: string;
  size?: number;
}) {
  const { auth, ui } = useStores();
  const src = resolveAvatarSrc(auth.user);
  const plus = isPlusMember(ui.freemiumMode);
  return (
    <span className="avatar-wrap" style={{ width: size, height: size }}>
      {src ? (
        <img
          className="avatar-img"
          src={src}
          alt={`Foto de ${name}`}
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          style={{ width: size, height: size }}
        />
      ) : (
        <div
          className="avatar-fallback"
          role="img"
          aria-label={`Sin foto: iniciales de ${name}`}
          style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
        >
          {initialsOf(name)}
        </div>
      )}
      {plus && (
        <span
          className="plus-badge"
          role="img"
          aria-label="HST Quest Plus activo"
          style={{ fontSize: size >= 80 ? 11 : 9 }}
        >
          PLUS
        </span>
      )}
    </span>
  );
});

interface CropState {
  url: string;
  img: HTMLImageElement;
  width: number;
  height: number;
}

/** Renderiza el recorte a 512×512 y lo comprime en el navegador. */
async function renderCroppedBlob(crop: CropState, zoom: number, offset: { x: number; y: number }): Promise<Blob> {
  const rect = cropRect(crop.width, crop.height, zoom, offset.x, offset.y);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_OUTPUT_SIZE;
  canvas.height = AVATAR_OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no pudo preparar la foto");
  ctx.drawImage(crop.img, rect.x, rect.y, rect.size, rect.size, 0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE);
  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob("image/webp", 0.85);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob("image/jpeg", 0.88);
  if (jpeg) return jpeg;
  throw new Error("Tu navegador no pudo comprimir la foto");
}

/**
 * Avatar editable de la página Héroe: foto grande con botón de cámara,
 * recorte cuadrado en diálogo Radix y opción de quitar la foto propia.
 */
export const HeroAvatar = observer(function HeroAvatar({ name }: { name: string }) {
  const { auth } = useStores();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const [crop, setCrop] = useState<CropState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const user = auth.user;
  const hasOwn = !!user?.avatarUrl;
  const hasGoogle = !!user?.picture;

  useEffect(() => {
    return () => {
      if (crop) URL.revokeObjectURL(crop.url);
    };
  }, [crop]);

  const closeCrop = () => setCrop(null);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("err", "Elige una imagen: JPEG, PNG o WebP.");
      return;
    }
    if (file.size > AVATAR_MAX_ORIGINAL_BYTES) {
      toast("err", "La foto original supera los 12 MB. Elige una más ligera.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCrop({ url, img, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("err", "No se pudo leer esa imagen. Prueba con otra.");
    };
    img.src = url;
  };

  const onDrag = (e: React.PointerEvent) => {
    if (!crop) return;
    if (e.type === "pointerdown") {
      dragRef.current = { px: e.clientX, py: e.clientY, ox: offset.x, oy: offset.y };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    if (e.type === "pointerup" || e.type === "pointercancel") {
      dragRef.current = null;
      return;
    }
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame) return;
    const rect = cropRect(crop.width, crop.height, zoom, 0, 0);
    const scale = rect.size / frame.clientWidth; // px originales por px en pantalla
    const maxX = crop.width - rect.size;
    const maxY = crop.height - rect.size;
    const clamp = (v: number) => Math.min(1, Math.max(-1, v));
    setOffset({
      x: maxX > 0 ? clamp(drag.ox - ((e.clientX - drag.px) * scale) / (maxX / 2)) : 0,
      y: maxY > 0 ? clamp(drag.oy - ((e.clientY - drag.py) * scale) / (maxY / 2)) : 0,
    });
  };

  const onConfirm = async () => {
    if (!crop || busy) return;
    setBusy(true);
    try {
      const blob = await renderCroppedBlob(crop, zoom, offset);
      const { avatar } = await api.uploadAvatar(blob);
      auth.setAvatarUrl(avatar.url);
      closeCrop();
      toast("ok", "Foto del héroe actualizada.");
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo subir la foto");
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.deleteAvatar();
      auth.setAvatarUrl(null);
      toast(
        "ok",
        hasGoogle ? "Foto propia quitada: vuelves a tu foto de Google." : "Foto del héroe quitada."
      );
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo quitar la foto");
    } finally {
      setBusy(false);
    }
  };

  const rect = crop ? cropRect(crop.width, crop.height, zoom, offset.x, offset.y) : null;

  return (
    <div className="hero-avatar">
      <div className="hero-avatar-frame">
        <AvatarImage name={name} size={104} />
        <button
          type="button"
          className="hero-avatar-btn"
          aria-label={hasOwn || hasGoogle ? "Cambiar la foto del héroe" : "Añadir una foto del héroe"}
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <IconCamera />
        </button>
      </div>
      <div className="hero-avatar-actions">
        <button
          type="button"
          className="chip accent"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          {busy ? "Subiendo…" : hasOwn ? "Cambiar foto" : "Añadir foto"}
        </button>
        {hasOwn && (
          <button type="button" className="chip" disabled={busy} onClick={onRemove}>
            Quitar foto
          </button>
        )}
      </div>
      <p className="tiny hero-avatar-note">
        {hasOwn
          ? hasGoogle
            ? "Foto propia. Si la quitas, vuelves a tu foto de Google."
            : "Foto propia, guardada optimizada y solo visible para ti."
          : hasGoogle
            ? "Foto de tu cuenta de Google. Sube una propia cuando quieras."
            : "Sin foto todavía: sube una y se guarda optimizada, solo para ti."}
      </p>
      {/*
        accept="image/*" SIN atributo capture: así la hoja nativa de
        iOS/Android ofrece las tres opciones — Archivos, fototeca y
        cámara — en vez de forzar solo la cámara.
      */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Elegir foto del héroe"
        hidden
        onChange={(e) => {
          void onPick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <Dialog.Root open={!!crop} onOpenChange={(open) => !open && !busy && closeCrop()}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-back" />
          <Dialog.Content className="glass sheet radix-sheet" aria-describedby={undefined}>
            <div className="grab" />
            <Dialog.Title asChild>
              <h2>Encuadra tu foto</h2>
            </Dialog.Title>
            <p className="small">Arrastra para mover y acerca con el zoom. Se guarda en cuadrado, optimizada.</p>
            {crop && rect && (
              <div
                ref={frameRef}
                className="crop-frame"
                role="img"
                aria-label="Vista previa del recorte cuadrado"
                onPointerDown={onDrag}
                onPointerMove={onDrag}
                onPointerUp={onDrag}
                onPointerCancel={onDrag}
              >
                <img
                  src={crop.url}
                  alt=""
                  draggable={false}
                  style={{
                    width: `${(crop.width / rect.size) * 100}%`,
                    left: `${(-rect.x / rect.size) * 100}%`,
                    top: `${(-rect.y / rect.size) * 100}%`,
                  }}
                />
              </div>
            )}
            <div className="crop-zoom">
              <span className="small" id="crop-zoom-label">Zoom</span>
              <Slider.Root
                className="radix-slider"
                aria-labelledby="crop-zoom-label"
                min={1}
                max={3}
                step={0.01}
                value={[zoom]}
                onValueChange={([v]) => setZoom(v)}
              >
                <Slider.Track className="radix-slider-track">
                  <Slider.Range className="radix-slider-range" />
                </Slider.Track>
                <Slider.Thumb className="radix-slider-thumb" aria-label="Zoom del recorte" />
              </Slider.Root>
            </div>
            <div className="row" style={{ marginTop: 16 }}>
              <Dialog.Close asChild>
                <button type="button" className="btn ghost" disabled={busy}>
                  Cancelar
                </button>
              </Dialog.Close>
              <button type="button" className="btn" disabled={busy} onClick={() => void onConfirm()}>
                {busy ? "Subiendo…" : "Usar esta foto"}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
});
