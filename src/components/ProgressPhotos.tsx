import * as Dialog from "@radix-ui/react-dialog";
import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import {
  PROGRESS_MAX_ORIGINAL_BYTES,
  beforeAfter,
  fitWithin,
  progressPhotoLabel,
} from "../lib/progress-photos";
import type { ProgressPhoto } from "../lib/types";
import { api } from "../services/api";
import { useStores } from "../stores/context";
import { IconCamera } from "./Icons";
import { useToast } from "./Toasts";

/*
 * Fotos de progreso de cuerpo completo.
 *
 * - Al completar una sesión, la celebración ofrece tomar/subir la
 *   foto de esa sesión (omisible, sustituible si ya existe). El mismo
 *   botón vive en el detalle de sesión del Mapa, solo para sesiones
 *   ya completadas: así una foto borrada desde Héroe puede volver a
 *   añadirse desde su sesión pasada.
 * - En Héroe, carrusel deslizable en orden cronológico; clic para
 *   ampliar en visor a pantalla completa con anterior/siguiente y
 *   borrado.
 * - Sección antes/después con la primera y la última foto del ciclo
 *   al finalizarlo, con estado vacío honesto mientras tanto.
 *
 * Subida con el mismo patrón que la foto del héroe: selector móvil
 * accept="image/*" sin capture (Archivos, fototeca o cámara),
 * compresión en el navegador a máx. 1080×1440 sin recortar y
 * validación/re-codificación en el servidor sin EXIF. Las fotos son
 * privadas por cuenta: se sirven solo a su dueño autenticado.
 */

/** Comprime la foto en el navegador encajándola en 1080×1440. */
async function compressProgressPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("No se pudo leer esa imagen. Prueba con otra."));
      image.src = url;
    });
    const size = fitWithin(img.naturalWidth, img.naturalHeight);
    if (size.width === 0) throw new Error("No se pudo leer esa imagen. Prueba con otra.");
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no pudo preparar la foto");
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const toBlob = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await toBlob("image/jpeg", 0.85);
    if (jpeg) return jpeg;
    throw new Error("Tu navegador no pudo comprimir la foto");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface ProgressSlot {
  cycle: number;
  block: number;
  session: number;
}

/**
 * Botón de foto de progreso de una sesión completada. Vive en dos
 * sitios con el mismo flujo: la celebración al completarla (omisible:
 * cerrar no exige foto) y el detalle de sesión del Mapa, para añadir
 * la foto de una sesión pasada —p. ej. tras borrarla desde Héroe— o
 * sustituir la que ya tenga.
 */
export const ProgressPhotoButton = observer(function ProgressPhotoButton({
  slot,
  origin = "celebration",
}: {
  slot: ProgressSlot;
  origin?: "celebration" | "sheet";
}) {
  const { progress } = useStores();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const existing = progress.photoFor(slot.cycle, slot.session);

  useEffect(() => {
    void progress.load();
  }, [progress]);

  const onPick = async (file: File | undefined) => {
    if (!file || busy) return;
    if (!file.type.startsWith("image/")) {
      toast("err", "Elige una imagen: JPEG, PNG o WebP.");
      return;
    }
    if (file.size > PROGRESS_MAX_ORIGINAL_BYTES) {
      toast("err", "La foto original supera los 20 MB. Elige una más ligera.");
      return;
    }
    setBusy(true);
    try {
      const blob = await compressProgressPhoto(file);
      const { photo } = await api.uploadProgressPhoto(blob, slot);
      progress.upsert(photo);
      toast("ok", existing ? "Foto de progreso sustituida." : "Foto de progreso guardada.");
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo subir la foto");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="progress-photo-cta">
      {existing && (
        <img
          className="progress-photo-thumb"
          src={existing.url}
          alt={`Foto de progreso de la sesión ${slot.session + 1}`}
        />
      )}
      <p className="small" style={{ margin: 0 }}>
        {existing
          ? "Ya tienes foto de progreso de esta sesión. Puedes sustituirla."
          : origin === "sheet"
            ? "Esta sesión completada no tiene foto de progreso. Puedes añadirla ahora."
            : "Foto de progreso de cuerpo completo de esta sesión. Puedes omitirla."}
      </p>
      <button
        type="button"
        className="btn ghost"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
      >
        <IconCamera />{" "}
        {busy ? "Subiendo…" : existing ? "Sustituir foto de progreso" : "Tomar foto de progreso"}
      </button>
      {/*
        accept="image/*" SIN capture: la hoja nativa de iOS/Android
        ofrece Archivos, fototeca y cámara, igual que la foto del héroe.
      */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Elegir foto de progreso"
        hidden
        onChange={(e) => {
          void onPick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
});

function PhotoFigure({
  photo,
  caption,
  onOpen,
  pinned = false,
}: {
  photo: ProgressPhoto;
  caption: string;
  onOpen: () => void;
  pinned?: boolean;
}) {
  return (
    <figure className={`progress-figure${pinned ? " progress-first" : ""}`}>
      <button
        type="button"
        className="progress-photo-open"
        aria-label={`Ampliar foto de progreso: ${progressPhotoLabel(photo)}`}
        onClick={onOpen}
      >
        <img src={photo.url} alt={`Foto de progreso: ${progressPhotoLabel(photo)}`} loading="lazy" />
      </button>
      <figcaption>
        <b>{caption}</b>
        <span>{progressPhotoLabel(photo)}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Secciones de Héroe: carrusel cronológico deslizable, visor al
 * ampliar y antes/después del ciclo finalizado.
 */
export const ProgressPhotosSection = observer(function ProgressPhotosSection({
  cycle,
  cycleFinished,
}: {
  cycle: number;
  cycleFinished: boolean;
}) {
  const { progress } = useStores();
  const toast = useToast();
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void progress.load();
  }, [progress]);

  const photos = progress.sorted;
  const comparison = beforeAfter(photos, cycle, cycleFinished);
  const viewer = viewerIdx !== null ? photos[viewerIdx] : null;

  const openPhoto = (photo: ProgressPhoto) => {
    const idx = photos.findIndex((p) => p.id === photo.id);
    if (idx >= 0) setViewerIdx(idx);
  };
  const step = (delta: number) => {
    setViewerIdx((idx) =>
      idx === null ? idx : Math.min(photos.length - 1, Math.max(0, idx + delta))
    );
  };
  const onDelete = async () => {
    if (!viewer || deleting) return;
    setDeleting(true);
    try {
      await api.deleteProgressPhoto(viewer.id);
      progress.remove(viewer.id);
      setViewerIdx(null);
      toast("ok", "Foto de progreso borrada.");
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo borrar la foto");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="block-head">
        <h2>Fotos de progreso</h2>
        <span className="tag">{photos.length} {photos.length === 1 ? "foto" : "fotos"}</span>
      </div>
      <section className="glass card progress-card">
        {progress.loading && photos.length === 0 ? (
          <p className="small" style={{ margin: 0 }}>Cargando tus fotos de progreso…</p>
        ) : progress.loadError && photos.length === 0 ? (
          <>
            <p className="small">{progress.loadError}</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => void progress.load(true)}
            >
              Reintentar
            </button>
          </>
        ) : photos.length === 0 ? (
          <div className="progress-empty">
            <div className="progress-empty-frame" aria-hidden="true">
              <IconCamera />
              <span>Foto de fin de sesión</span>
            </div>
            <div className="progress-empty-copy">
              <b>Tu archivo fotográfico empieza aquí</b>
              <p className="small">
                Al finalizar tu sesión podrás agregar la foto de fin de sesión y mantener un
                archivo fotográfico de progreso, en orden, para ver tu evolución ciclo a ciclo.
                Solo las ves tú.
              </p>
            </div>
          </div>
        ) : (
          <div
            className="progress-carousel"
            aria-label="Carrusel de fotos de progreso, primera foto fija"
          >
            {/*
              La primera foto vive fuera del área desplazable, fija al
              inicio y alineada con el margen de la sección; las demás
              se desplazan en su propio carril junto a ella. Antes era
              sticky sobre el scroll y su fondo opaco se extendía
              sobre el padding de la tarjeta, cortándose como un área
              negra por dentro del cuadro.
            */}
            <PhotoFigure
              photo={photos[0]}
              caption={`Primera · Sesión ${photos[0].session + 1}`}
              pinned
              onOpen={() => openPhoto(photos[0])}
            />
            {photos.length > 1 && (
              <div className="progress-scroll">
                {photos.slice(1).map((photo) => (
                  <PhotoFigure
                    key={photo.id}
                    photo={photo}
                    caption={`Sesión ${photo.session + 1}`}
                    onOpen={() => openPhoto(photo)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="block-head">
        <h2>Antes y después</h2>
        <span className="tag">Ciclo {comparison.cycle}</span>
      </div>
      <section className="glass card progress-card">
        {comparison.finished && comparison.first && comparison.last ? (
          comparison.first.id === comparison.last.id ? (
            <>
              <div className="progress-compare single">
                <PhotoFigure
                  photo={comparison.first}
                  caption="Única foto del ciclo"
                  onOpen={() => openPhoto(comparison.first!)}
                />
              </div>
              <p className="small" style={{ margin: "12px 0 0" }}>
                Del ciclo {comparison.cycle} solo hay una foto, así que no hay antes y después
                que comparar. En el siguiente ciclo, foto al final de cada sesión y la
                comparación saldrá sola.
              </p>
            </>
          ) : (
            <div className="progress-compare">
              <PhotoFigure
                photo={comparison.first}
                caption="Primera del ciclo"
                onOpen={() => openPhoto(comparison.first!)}
              />
              <PhotoFigure
                photo={comparison.last}
                caption="Última del ciclo"
                onOpen={() => openPhoto(comparison.last!)}
              />
            </div>
          )
        ) : (
          <p className="small" style={{ margin: 0 }}>
            {comparison.first
              ? `El ciclo ${comparison.cycle} aún no ha terminado. Al finalizarlo, aquí verás la primera y la última foto lado a lado.`
              : `Al terminar el ciclo ${comparison.cycle}, aquí verás la primera y la última foto lado a lado.`}
          </p>
        )}
      </section>

      <Dialog.Root open={!!viewer} onOpenChange={(open) => !open && setViewerIdx(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-back progress-viewer-back" />
          <Dialog.Content
            className="glass progress-viewer"
            aria-describedby={undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") step(1);
              if (e.key === "ArrowLeft") step(-1);
            }}
          >
            {viewer && (
              <>
                <Dialog.Title asChild>
                  <p className="eyebrow" style={{ margin: 0 }}>
                    {progressPhotoLabel(viewer)}
                  </p>
                </Dialog.Title>
                <img
                  className="progress-viewer-img"
                  src={viewer.url}
                  alt={`Foto de progreso ampliada: ${progressPhotoLabel(viewer)}`}
                />
                <div className="progress-viewer-bar">
                  <button
                    type="button"
                    className="chip"
                    disabled={viewerIdx === 0}
                    onClick={() => step(-1)}
                  >
                    Anterior
                  </button>
                  <span className="small num">
                    {(viewerIdx ?? 0) + 1} / {photos.length}
                  </span>
                  <button
                    type="button"
                    className="chip"
                    disabled={viewerIdx === photos.length - 1}
                    onClick={() => step(1)}
                  >
                    Siguiente
                  </button>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn danger"
                    disabled={deleting}
                    onClick={() => void onDelete()}
                  >
                    {deleting ? "Borrando…" : "Borrar foto"}
                  </button>
                  <Dialog.Close asChild>
                    <button type="button" className="btn ghost">
                      Cerrar
                    </button>
                  </Dialog.Close>
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});
