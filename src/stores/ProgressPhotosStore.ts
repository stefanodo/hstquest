import { makeAutoObservable, runInAction } from "mobx";
import { sortProgressPhotos } from "../lib/progress-photos";
import type { ProgressPhoto } from "../lib/types";
import { api } from "../services/api";

/*
 * ProgressPhotosStore — fotos de progreso de cuerpo completo.
 *
 * Las leen dos pantallas (la celebración al completar sesión, para
 * saber si ese hueco ya tiene foto y poder sustituirla, y la página
 * Héroe, para el carrusel), así que viven en una
 * store MobX y no en useState de un componente. La carga es perezosa
 * y se comparte: la primera pantalla que la pide la trae y el resto
 * reutiliza; subir o borrar actualiza la lista sin recargar.
 */
export class ProgressPhotosStore {
  /** Tras cargar del servidor: medallas ya ganadas, sin fecha. */
  onLoaded?: () => void;
  /** Tras subir una foto: puede sellar Archivo vivo con fecha. */
  onUpsert?: () => void;

  photos: ProgressPhoto[] = [];
  loading = false;
  loaded = false;
  loadError: string | null = null;

  private loadPromise: Promise<void> | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  /** Fotos en orden cronológico (ciclo, sesión, fecha). */
  get sorted(): ProgressPhoto[] {
    return sortProgressPhotos(this.photos);
  }

  /** Foto de un hueco ciclo+sesión, si ya existe. */
  photoFor(cycle: number, session: number): ProgressPhoto | null {
    return this.photos.find((p) => p.cycle === cycle && p.session === session) ?? null;
  }

  /** Carga las fotos una vez; con force, recarga desde el servidor. */
  async load(force = false): Promise<void> {
    if (this.loadPromise && !force) return this.loadPromise;
    if (this.loaded && !force) return;
    this.loading = true;
    this.loadError = null;
    this.loadPromise = (async () => {
      try {
        const { photos } = await api.listProgressPhotos();
        runInAction(() => {
          this.photos = photos;
          this.loaded = true;
        });
        this.onLoaded?.();
      } catch (e) {
        runInAction(() => {
          this.loadError =
            e instanceof Error ? e.message : "No se pudieron cargar las fotos de progreso";
        });
      } finally {
        runInAction(() => {
          this.loading = false;
        });
        this.loadPromise = null;
      }
    })();
    return this.loadPromise;
  }

  /** Inserta o sustituye la foto de su hueco tras subirla. */
  upsert(photo: ProgressPhoto): void {
    this.photos = [...this.photos.filter((p) => p.id !== photo.id), photo];
    this.loaded = true;
    this.onUpsert?.();
  }

  /** Quita una foto de la lista tras borrarla en el servidor. */
  remove(id: string): void {
    this.photos = this.photos.filter((p) => p.id !== id);
  }

  /**
   * Borra todas las fotos de progreso en el servidor (soft reset).
   * Primero trae la lista autoritativa: puede haber fotos subidas
   * desde otro dispositivo que esta store aún no ha cargado. Si
   * alguna falla, las ya borradas salen de la lista y el error dice
   * que repitiendo el soft reset se termina el borrado.
   */
  async deleteAll(): Promise<void> {
    const { photos } = await api.listProgressPhotos();
    runInAction(() => {
      this.photos = photos;
      this.loaded = true;
      this.loadError = null;
    });
    let failures = 0;
    for (const photo of photos) {
      try {
        await api.deleteProgressPhoto(photo.id);
        runInAction(() => this.remove(photo.id));
      } catch {
        failures++;
      }
    }
    if (failures > 0) {
      throw new Error(
        `El progreso se reinició, pero ${failures} foto(s) de progreso no se pudieron borrar. Repite el soft reset para terminar de borrarlas.`
      );
    }
  }

  clear(): void {
    this.photos = [];
    this.loaded = false;
    this.loadError = null;
    this.loadPromise = null;
  }
}
