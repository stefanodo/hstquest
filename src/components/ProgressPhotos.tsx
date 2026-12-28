import * as Dialog from "@radix-ui/react-dialog";
import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { PROGRESS_MAX_ORIGINAL_BYTES, fitWithin } from "../lib/progress-photos";
import type { ProgressPhoto } from "../lib/types";
import { api, ApiClientError } from "../services/api";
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
 * - En Héroe, carrusel deslizable en orden cronológico con la
 *   primera foto fija al inicio para comparar contra ella; clic para
 *   ampliar en visor a pantalla completa con anterior/siguiente y
 *   borrado. Sin fotos, el mismo cuadro explica el archivo.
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
      image.onerror = () => reject(new Error(i18n.t("photoErrors.readImage", { ns: "app" })));
      image.src = url;
    });
    const size = fitWithin(img.naturalWidth, img.naturalHeight);
    if (size.width === 0) throw new Error(i18n.t("photoErrors.readImage", { ns: "app" }));
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(i18n.t("photoErrors.prepare", { ns: "app" }));
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const toBlob = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await toBlob("image/jpeg", 0.85);
    if (jpeg) return jpeg;
    throw new Error(i18n.t("photoErrors.compress", { ns: "app" }));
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
  const { t } = useTranslation("app");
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
      toast("err", t("photoErrors.chooseImage"));
      return;
    }
    if (file.size > PROGRESS_MAX_ORIGINAL_BYTES) {
      toast("err", t("progressPhotos.tooLarge"));
      return;
    }
    setBusy(true);
    try {
      const blob = await compressProgressPhoto(file);
      const { photo } = await api.uploadProgressPhoto(blob, slot);
      progress.upsert(photo);
      toast("ok", existing ? t("progressPhotos.replaced") : t("progressPhotos.saved"));
    } catch (e) {
      toast("err", e instanceof Error ? e.message : t("photoErrors.upload"));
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
          alt={t("progressPhotos.thumbAlt", { session: slot.session + 1 })}
        />
      )}
      <p className="small" style={{ margin: 0 }}>
        {existing
          ? t("progressPhotos.existingHelp")
          : origin === "sheet"
            ? t("progressPhotos.sheetHelp")
            : t("progressPhotos.celebrationHelp")}
      </p>
      <button
        type="button"
        className="btn ghost"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
      >
        <IconCamera />{" "}
        {busy ? t("progressPhotos.uploading") : existing ? t("progressPhotos.replace") : t("progressPhotos.take")}
      </button>
      {/*
        accept="image/*" SIN capture: la hoja nativa de iOS/Android
        ofrece Archivos, fototeca y cámara, igual que la foto del héroe.
      */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label={t("progressPhotos.chooseAria")}
        hidden
        onChange={(e) => {
          void onPick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
});

/*
 * Etiqueta traducida de una foto («Ciclo 1 · Bloque 2 · Sesión 8 ·
 * 27 dic 2026»): se construye aquí con el idioma activo en vez de
 * usar la etiqueta española de lib/progress-photos.
 */
function useProgressPhotoLabel(): (photo: ProgressPhoto) => string {
  const { t, i18n: i18nInstance } = useTranslation("app");
  return (photo) =>
    t("progressPhotos.label", {
      cycle: photo.cycle,
      block: photo.block + 1,
      session: photo.session + 1,
      date: new Date(photo.createdAt).toLocaleDateString(
        i18nInstance.language?.startsWith("en") ? "en-GB" : "es-ES",
        { day: "numeric", month: "short", year: "numeric" }
      ),
    });
}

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
  const { t } = useTranslation("app");
  const labelOf = useProgressPhotoLabel();
  const label = labelOf(photo);
  return (
    <figure className={`progress-figure${pinned ? " progress-first" : ""}`}>
      <button
        type="button"
        className="progress-photo-open"
        aria-label={t("progressPhotos.expandAria", { label })}
        onClick={onOpen}
      >
        <img src={photo.url} alt={t("progressPhotos.photoAlt", { label })} loading="lazy" />
      </button>
      <figcaption>
        <b>{caption}</b>
        <span>{label}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Sección de Héroe: carrusel cronológico deslizable con la primera
 * foto fija y visor al ampliar. La comparación antes/después la da
 * el propio carrusel, sin sección duplicada.
 */
export const ProgressPhotosSection = observer(function ProgressPhotosSection() {
  const { t } = useTranslation("app");
  const { t: tc } = useTranslation("common");
  const labelOf = useProgressPhotoLabel();
  const { progress } = useStores();
  const toast = useToast();
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void progress.load();
  }, [progress]);

  const photos = progress.sorted;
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
      toast("ok", t("progressPhotos.deleted"));
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 404) {
        // Ya no existe en el servidor (p. ej. la quest se reinició en
        // otra pestaña): se quita de la interfaz sin error fantasma.
        progress.remove(viewer.id);
        setViewerIdx(null);
        toast("ok", t("progressPhotos.deleted"));
      } else {
        toast("err", e instanceof Error ? e.message : t("progressPhotos.deleteError"));
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="block-head">
        <h2>{t("progressPhotos.title")}</h2>
        <span className="tag">{t(photos.length === 1 ? "progressPhotos.countOne" : "progressPhotos.countOther", { count: photos.length })}</span>
      </div>
      <section className="glass card progress-card">
        {progress.loading && photos.length === 0 ? (
          <p className="small" style={{ margin: 0 }}>{t("progressPhotos.loading")}</p>
        ) : progress.loadError && photos.length === 0 ? (
          <>
            <p className="small">{progress.loadError}</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => void progress.load(true)}
            >
              {tc("actions.retry")}
            </button>
          </>
        ) : photos.length === 0 ? (
          <div className="progress-empty">
            <div className="progress-empty-frame" aria-hidden="true">
              <IconCamera />
              <span>{t("progressPhotos.emptyFrame")}</span>
            </div>
            <div className="progress-empty-copy">
              <b>{t("progressPhotos.emptyTitle")}</b>
              <p className="small">{t("progressPhotos.emptyHelp")}</p>
            </div>
          </div>
        ) : (
          <div
            className="progress-carousel"
            aria-label={t("progressPhotos.carouselAria")}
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
              caption={t("progressPhotos.firstCaption", { session: photos[0].session + 1 })}
              pinned
              onOpen={() => openPhoto(photos[0])}
            />
            {photos.length > 1 && (
              <div className="progress-scroll">
                {photos.slice(1).map((photo) => (
                  <PhotoFigure
                    key={photo.id}
                    photo={photo}
                    caption={t("progressPhotos.sessionCaption", { session: photo.session + 1 })}
                    onOpen={() => openPhoto(photo)}
                  />
                ))}
              </div>
            )}
          </div>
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
                    {labelOf(viewer)}
                  </p>
                </Dialog.Title>
                <img
                  className="progress-viewer-img"
                  src={viewer.url}
                  alt={t("progressPhotos.viewerAlt", { label: labelOf(viewer) })}
                />
                <div className="progress-viewer-bar">
                  <button
                    type="button"
                    className="chip"
                    disabled={viewerIdx === 0}
                    onClick={() => step(-1)}
                  >
                    {tc("actions.previous")}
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
                    {tc("actions.next")}
                  </button>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn danger"
                    disabled={deleting}
                    onClick={() => void onDelete()}
                  >
                    {deleting ? t("progressPhotos.deleting") : t("progressPhotos.deletePhoto")}
                  </button>
                  <Dialog.Close asChild>
                    <button type="button" className="btn ghost">
                      {tc("actions.close")}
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
