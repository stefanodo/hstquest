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
    onSessionExpired: () => {
      this.auth.expireSession();
      this.quest.clear();
      this.progress.clear();
      this.toast.push("err", "Tu sesión ha caducado. Entra otra vez.");
    },
  });

  /**
   * Reinicio de la quest («empezar de cero»): el servidor borra el
   * estado y también las fotos de progreso, así que la store de
   * fotos se limpia en el mismo gesto. Sin esto la interfaz seguía
   * mostrando fotos fantasma ya borradas en el servidor, y al
   * intentar borrarlas respondía que ya no existían.
   */
  async resetQuest(): Promise<void> {
    await this.quest.reset();
    this.progress.clear();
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
