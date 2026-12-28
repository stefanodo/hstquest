import { makeAutoObservable, runInAction } from "mobx";
import type { AuthConfig, User } from "../lib/types";
import { api, ApiClientError } from "../services/api";

/*
 * AuthStore — sesión y configuración de acceso.
 *
 * Antes vivía en useState de App.tsx (config, user, loading). Ahora es
 * una store MobX: cualquier componente observa `auth.user` y reacciona
 * al entrar/salir sin prop drilling. Las llamadas a la API quedan aquí;
 * los avisos (toasts) los decide quien llama, devolviendo el error.
 */
export class AuthStore {
  config: AuthConfig | null = null;
  user: User | null = null;
  loading = true;
  /**
   * Pista local de que este navegador ya tuvo sesión: la raíz la usa
   * para no enseñar la landing un instante a quien sigue dentro.
   * No es la sesión (esa vive en la cookie httpOnly), solo un aviso.
   */
  /** Acaba de salir o caducar: el guard vuelve a la landing, no al login. */
  justLeft = false;
  hadSession =
    typeof window !== "undefined" &&
    window.localStorage.getItem("hst-quest:has-session") === "1";

  private rememberSession(has: boolean): void {
    this.hadSession = has;
    try {
      if (has) window.localStorage.setItem("hst-quest:has-session", "1");
      else window.localStorage.removeItem("hst-quest:has-session");
    } catch {
      /* localStorage no disponible: la pista es opcional. */
    }
  }

  constructor() {
    makeAutoObservable(this);
  }

  get isAuthenticated(): boolean {
    return this.user !== null;
  }

  get googleEnabled(): boolean {
    return !!this.config?.googleClientId;
  }

  get demoEnabled(): boolean {
    return !!this.config?.demoEnabled;
  }

  /** Arranque: configuración + sesión actual si la cookie sigue viva. */
  async bootstrap(): Promise<void> {
    try {
      const config = await api.authConfig();
      runInAction(() => {
        this.config = config;
      });
      const { user } = await api.me();
      runInAction(() => {
        this.user = user;
        this.justLeft = false;
        this.rememberSession(!!user);
      });
    } catch (e) {
      if (!(e instanceof ApiClientError && e.status === 401)) throw e;
      runInAction(() => {
        this.user = null;
        this.rememberSession(false);
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }

  setUser(user: User | null): void {
    this.user = user;
    if (user) this.justLeft = false;
    this.rememberSession(!!user);
  }

  /** Foto del héroe subida/quitada: actualiza la URL versionada. */
  setAvatarUrl(avatarUrl: string | null): void {
    if (this.user) this.user = { ...this.user, avatarUrl };
  }

  async loginDemo(name: string): Promise<User> {
    const { user } = await api.loginDemo(name);
    runInAction(() => {
      this.user = user;
      this.justLeft = false;
      this.rememberSession(true);
    });
    return user;
  }

  async loginGoogle(credential: string): Promise<User> {
    const { user } = await api.loginGoogle(credential);
    runInAction(() => {
      this.user = user;
      this.justLeft = false;
      this.rememberSession(true);
    });
    return user;
  }

  async logout(): Promise<void> {
    try {
      await api.logout();
    } finally {
      runInAction(() => {
        this.user = null;
        this.justLeft = true;
        this.rememberSession(false);
      });
    }
  }

  /**
   * Supresión de la cuenta: el servidor borra usuario y datos y
   * cierra la sesión; en local se sale igual que al cerrar sesión.
   * Si el servidor falla, la sesión sigue viva y el error sube.
   */
  async deleteAccount(): Promise<void> {
    await api.deleteAccount();
    runInAction(() => {
      this.user = null;
      this.justLeft = true;
      this.rememberSession(false);
    });
  }

  /** La sesión caducó en el servidor (401 al guardar): fuera en local. */
  expireSession(): void {
    this.user = null;
    this.justLeft = true;
    this.rememberSession(false);
  }
}
