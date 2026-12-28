import i18n from "../i18n";
import { AuthStore } from "./AuthStore";
import { ProgressPhotosStore } from "./ProgressPhotosStore";
import { QuestStore } from "./QuestStore";
import { ToastStore } from "./ToastStore";
import { UiStore } from "./UiStore";

/*
 * RootStore — raíz de stores MobX por dominio.
 *
 * - auth:  sesión, configuración de acceso (Google/demo), usuario.
 * - quest: estado de la aventura, derivados computed y sincronización.
 * - progress: fotos de progreso de cuerpo completo por sesión.
 * - ui:    pestaña, tema, gráfico, hoja de sesión y celebración.
 * - toast: notificaciones flotantes.
 *
 * Las stores se comunican por callbacks inyectados aquí (la quest avisa
 * a toast y a auth si la sesión caduca), sin importarse entre sí.
 */
export class RootStore {
  readonly toast = new ToastStore();
  readonly ui = new UiStore();
  readonly auth = new AuthStore();
  readonly progress = new ProgressPhotosStore();
  readonly quest = new QuestStore({
    onSaved: (msg) => this.toast.push("ok", msg),
    onSaveError: (msg) => this.toast.push("err", msg),
    photoCount: () => this.progress.photos.length,
    onSessionExpired: () => {
      this.auth.expireSession();
      this.quest.clear();
      this.progress.clear();
      this.toast.push("err", i18n.t("stores.sessionExpired", { ns: "app" }));
    },
  });

  constructor() {
    // Archivo vivo depende de las fotos: al cargarlas se registra
    // sin fecha si ya estaba ganada; al subir la sexta se sella hoy.
    this.progress.onLoaded = () => this.quest.syncMedals(null);
    this.progress.onUpsert = () => this.quest.syncMedals(new Date().toISOString());
  }

  /**
   * Soft reset: vuelta prístina al bloque 1 conservando héroe,
   * configuración, ejercicios y máximos, apariencia y foto de
   * perfil. Se guarda el estado limpio y se borran las fotos de
   * progreso en el servidor y en memoria, en el mismo gesto.
   */
  async softResetQuest(): Promise<void> {
    const state = await this.quest.softReset();
    if (!state) return;
    await this.progress.deleteAll();
    this.ui.closeSheet();
    this.ui.hideCelebrate();
  }

  /**
   * Hard reset («día 0»): el servidor borra el estado —también
   * ejercicios y máximos— y las fotos de progreso, así que la
   * store de fotos se limpia en el mismo gesto. Sin esto la
   * interfaz seguía mostrando fotos fantasma ya borradas en el
   * servidor, y al intentar borrarlas respondía que ya no
   * existían. La cuenta vuelve a la configuración inicial.
   */
  async hardResetQuest(): Promise<void> {
    await this.quest.hardReset();
    this.progress.clear();
    this.ui.closeSheet();
    this.ui.hideCelebrate();
  }

  /** Compatibilidad: el reinicio histórico era el hard reset. */
  async resetQuest(): Promise<void> {
    return this.hardResetQuest();
  }

  /**
   * Supresión de la cuenta: servidor primero; si borra, la quest y
   * las fotos en memoria se limpian en el mismo gesto y se vuelve
   * a la landing como al salir.
   */
  async deleteAccount(): Promise<void> {
    await this.auth.deleteAccount();
    this.quest.clear();
    this.progress.clear();
    this.ui.setTab("mapa");
    this.ui.closeSheet();
    this.ui.hideCelebrate();
  }

  /** Cierre de sesión completo: servidor, quest en memoria y pestaña. */
  async logout(): Promise<void> {
    await this.auth.logout();
    this.quest.clear();
    this.progress.clear();
    this.ui.setTab("mapa");
    this.ui.closeSheet();
    this.ui.hideCelebrate();
  }
}
