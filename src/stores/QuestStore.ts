import { makeAutoObservable, runInAction, toJS } from "mobx";
import {
  blocksOf,
  levelOf,
  medalsFor,
  nextCycleExercises,
  sessionsOf,
  streakWeeksFrom,
  xpForSession,
  type Block,
  type Medal,
  type Session,
} from "../lib/hst";
import type { QuestState } from "../lib/types";
import { api, ApiClientError } from "../services/api";

/*
 * QuestStore — estado de la aventura y su sincronización con el servidor.
 *
 * Antes el estado vivía en useState de App.tsx y cada pantalla calculaba
 * sesiones, nivel, racha y medallas por su cuenta. Ahora:
 * - `state` es observable; `apply(next, toastMsg)` lo sustituye y programa
 *   el guardado con debounce (350 ms) igual que antes.
 * - Los derivados (sesiones, bloques, nivel, racha, medallas, misión
 *   actual) son `computed` de MobX: se recalculan solo cuando cambia
 *   lo que leen.
 * - Los errores de guardado se notifican vía callbacks inyectados
 *   (toast y expiración de sesión), sin acoplar la store a la UI.
 */
export interface QuestStoreDeps {
  onSaved?: (toastMsg: string) => void;
  onSaveError?: (message: string) => void;
  onSessionExpired?: () => void;
}

export class QuestStore {
  state: QuestState | null = null;
  saving = false;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingToast: string | undefined;

  constructor(private deps: QuestStoreDeps = {}) {
    makeAutoObservable(this);
  }

  /* ---------- Derivados (computed) ---------- */

  get hasQuest(): boolean {
    return this.state !== null;
  }

  get sessions(): Session[] {
    return this.state ? sessionsOf(this.state.profile) : [];
  }

  get blocks(): Block[] {
    return this.state ? blocksOf(this.state.profile) : [];
  }

  get level(): { level: number; into: number; need: number; pct: number } {
    return levelOf(this.state?.xp ?? 0);
  }

  get streak(): number {
    return this.state ? streakWeeksFrom(this.state.progress.completed) : 0;
  }

  get completedCount(): number {
    return this.state ? Object.keys(this.state.progress.completed).length : 0;
  }

  get medals(): Medal[] {
    return this.state ? medalsFor(this.state.profile, this.state.progress.completed, this.streak) : [];
  }

  get currentSession(): Session | null {
    if (!this.state || this.state.phase !== "training") return null;
    return this.sessions[this.state.progress.current] ?? null;
  }

  get cycleProgressPct(): number {
    return this.sessions.length ? (this.completedCount / this.sessions.length) * 100 : 0;
  }

  /* ---------- Carga y guardado ---------- */

  async load(): Promise<void> {
    const { state } = await api.getState();
    runInAction(() => {
      this.state = state;
    });
  }

  /** Sustituye el estado y programa la sincronización con el servidor. */
  apply(next: QuestState, toastMsg?: string): void {
    this.state = next;
    this.pendingToast = toastMsg;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), 350);
  }

  /** Envía ya el estado pendiente (también lo usan los tests). */
  async flush(): Promise<void> {
    if (!this.state) return;
    const snapshot = toJS(this.state);
    const toastMsg = this.pendingToast;
    this.pendingToast = undefined;
    runInAction(() => {
      this.saving = true;
    });
    try {
      await api.saveState(snapshot);
      if (toastMsg) this.deps.onSaved?.(toastMsg);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) {
        this.deps.onSessionExpired?.();
      } else {
        this.deps.onSaveError?.(
          e instanceof ApiClientError ? e.message : "No se pudo guardar en el servidor"
        );
      }
    } finally {
      runInAction(() => {
        this.saving = false;
      });
    }
  }

  async reset(): Promise<void> {
    await api.deleteState();
    runInAction(() => {
      this.state = null;
    });
  }

  clear(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.pendingToast = undefined;
    this.state = null;
  }

  /* ---------- Acciones de juego ---------- */

  toggleSet(exerciseId: string, setIndex: number): void {
    const state = this.state;
    const current = this.currentSession;
    if (!state || !current) return;
    const checks = state.progress.checks[current.idx] || {};
    const arr = [...(checks[exerciseId] || [])];
    arr[setIndex] = !arr[setIndex];
    this.apply({
      ...toJS(state),
      progress: {
        ...toJS(state.progress),
        checks: { ...toJS(state.progress.checks), [current.idx]: { ...checks, [exerciseId]: arr } },
      },
    });
  }

  /** Completa la misión actual; devuelve el XP ganado o null si no hay misión. */
  completeCurrentSession(now = new Date()): { xp: number; isBoss: boolean; isLast: boolean } | null {
    const state = this.state;
    const current = this.currentSession;
    if (!state || !current) return null;
    const xp = xpForSession(current);
    const isLast = current.idx === this.sessions.length - 1;
    this.apply({
      ...toJS(state),
      xp: state.xp + xp,
      phase: isLast ? "regen" : "training",
      regenStart: isLast ? now.toISOString() : state.regenStart,
      progress: {
        ...toJS(state.progress),
        current: isLast ? this.sessions.length : current.idx + 1,
        completed: {
          ...toJS(state.progress.completed),
          [current.idx]: { date: now.toISOString(), xp },
        },
      },
    });
    return { xp, isBoss: current.isBoss, isLast };
  }

  startNextCycle(): void {
    const state = this.state;
    if (!state) return;
    this.apply(
      {
        ...toJS(state),
        exercises: nextCycleExercises(toJS(state.exercises)),
        profile: { ...toJS(state.profile), cycle: state.profile.cycle + 1 },
        phase: "training",
        regenStart: null,
        progress: { current: 0, completed: {}, checks: {} },
      },
      `Ciclo ${state.profile.cycle + 1} en marcha: máximos +2,5/+5 kg.`
    );
  }

  addWeight(kg: number, now = new Date()): void {
    const state = this.state;
    if (!state || !(kg > 0)) return;
    this.apply(
      { ...toJS(state), weightLogs: [...toJS(state.weightLogs), { date: now.toISOString(), kg }] },
      undefined
    );
  }

  setTheme(theme: QuestState["theme"]): void {
    const state = this.state;
    if (!state) return;
    this.apply({ ...toJS(state), theme });
  }
}
