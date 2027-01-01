import { makeAutoObservable, runInAction, toJS } from "mobx";
import {
  blocksOf,
  canToggleSet,
  levelOf,
  localDateKey,
  medalsFor,
  nextCycleExercises,
  normalizeChecks,
  orderedExercises,
  recordMedals,
  reorderExercisesByIds,
  sessionScheduleOf,
  withExerciseOrder,
  sessionsOf,
  softResetState,
  streakWeeksFrom,
  tonnageForSession,
  xpForSession,
  formatWeight,
  BUMP_UPPER,
  BUMP_LOWER,
  type Block,
  type Medal,
  type Session,
} from "../lib/hst";
import type { QuestState } from "../lib/types";
import i18n from "../i18n";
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
  /** Fotos de progreso actuales (medalla Archivo vivo). */
  photoCount?: () => number;
}

/**
 * Estado tal como puede llegar de clientes o servidores antiguos:
 * sin registro de medallas ni estadísticas. Se completa con los
 * defectos del DTO sin inventar fechas ni tonelaje.
 */
export function normalizeQuestState(state: QuestState): QuestState {
  return {
    ...state,
    // Migración del orden (v1.9.0): estados anteriores no traen
    // `order`; manda su posición en el array y queda reindexado.
    exercises: withExerciseOrder(orderedExercises(state.exercises)),
    weightUnit: state.weightUnit ?? "kg",
    medals: state.medals ?? {},
    stats: state.stats ?? { tonnageKg: 0 },
    progress: { ...state.progress, checks: normalizeChecks(state.progress.checks) },
  };
}

export class QuestStore {
  state: QuestState | null = null;
  saving = false;
  resetting = false;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingToast: string | undefined;
  private savePromise: Promise<void> | null = null;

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
    if (!this.state) return [];
    return medalsFor(this.state.profile, this.state.progress.completed, this.streak, {
      xp: this.state.xp,
      photoCount: this.deps.photoCount?.() ?? 0,
      tonnageKg: this.state.stats?.tonnageKg ?? 0,
      earned: this.state.medals ?? {},
    });
  }

  /**
   * Registra en el estado las medallas ya cumplidas que aún no
   * tienen registro. Al cargar (`backfill`) se registran sin fecha:
   * ya estaban ganadas y no se inventa cuándo. Tras una acción del
   * usuario se sellan con la fecha de hoy. Devuelve el estado con
   * el registro al día (el mismo si no había nada nuevo).
   */
  private withMedalsRecorded(state: QuestState, earnedAt: string | null): QuestState {
    const normalized = normalizeQuestState(state);
    const medals = medalsFor(
      normalized.profile,
      normalized.progress.completed,
      streakWeeksFrom(normalized.progress.completed),
      {
        xp: normalized.xp,
        photoCount: this.deps.photoCount?.() ?? 0,
        tonnageKg: normalized.stats.tonnageKg,
        earned: normalized.medals,
      }
    );
    const recorded = recordMedals(medals, normalized.medals, earnedAt);
    return recorded === normalized.medals ? normalized : { ...normalized, medals: recorded };
  }

  /**
   * Reevalúa las medallas sin cambiar el progreso: tras cargar las
   * fotos (relleno sin fecha) o subir una (sello con fecha). Solo
   * guarda si el registro cambió.
   */
  syncMedals(earnedAt: string | null): void {
    if (!this.state || this.resetting) return;
    const next = this.withMedalsRecorded(toJS(this.state), earnedAt);
    if (next.medals !== this.state.medals) this.apply(next);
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
      // Estados guardados por clientes antiguos pueden traer nulls en los
      // checks y no traer medallas ni estadísticas; se recuperan con
      // los defectos del DTO, sin romper la carga. Las medallas ya
      // ganadas se registran sin fecha: no se inventa cuándo se ganaron.
      this.state = state ? this.withMedalsRecorded(state, null) : state;
    });
  }

  /** Sustituye el estado y programa la sincronización con el servidor. */
  apply(next: QuestState, toastMsg?: string): void {
    // Durante un reinicio no se aceptan cambios: un guardado tardío
    // podría resucitar el progreso que se está borrando.
    if (this.resetting) return;
    // Toda acción que cumple una medalla la sella con su fecha en
    // el mismo guardado: completar, subir de ciclo o de nivel.
    this.state = this.withMedalsRecorded(next, new Date().toISOString());
    this.pendingToast = toastMsg;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), 350);
  }

  /** Envía ya el estado pendiente (también lo usan los tests). */
  async flush(): Promise<void> {
    if (this.savePromise) return this.savePromise;
    if (!this.state) return;
    this.savePromise = this.doFlush();
    try {
      await this.savePromise;
    } finally {
      this.savePromise = null;
    }
  }

  private async doFlush(): Promise<void> {
    if (!this.state) return;
    const raw = toJS(this.state);
    // Nunca se envía un null donde el DTO espera boolean.
    const snapshot: QuestState = normalizeQuestState(raw);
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
          e instanceof ApiClientError ? e.message : i18n.t("stores.saveError", { ns: "app" })
        );
      }
    } finally {
      runInAction(() => {
        this.saving = false;
      });
    }
  }

  /**
   * Antes de reiniciar se cancela el guardado coalescido y se espera
   * al PUT que ya viaje: si confirmara después del reinicio,
   * resucitaría en el servidor el progreso borrado.
   */
  private async prepareReset(): Promise<boolean> {
    if (this.resetting) return false;
    this.resetting = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.pendingToast = undefined;
    try {
      await this.savePromise;
    } catch {
      // flush ya avisa del fallo; el reinicio sigue con el estado
      // que haya en memoria (o ninguno si la sesión caducó).
    }
    return true;
  }

  private finishReset(): void {
    runInAction(() => {
      this.resetting = false;
      this.saving = false;
    });
  }

  /**
   * Soft reset: bloque 1 prístino conservando configuración,
   * ejercicios y máximos. El estado limpio se guarda con el mismo
   * PUT de siempre; las fotos de progreso las borra RootStore.
   */
  async softReset(now = new Date()): Promise<QuestState | null> {
    if (!(await this.prepareReset())) return null;
    try {
      if (!this.state) return null;
      const next = softResetState(normalizeQuestState(toJS(this.state)), now);
      const { state: saved } = await api.saveState(next);
      runInAction(() => {
        this.state = saved ? normalizeQuestState(saved) : next;
      });
      return this.state;
    } finally {
      this.finishReset();
    }
  }

  /**
   * Hard reset: día 0. El servidor borra estado y fotos de
   * progreso; la cuenta vuelve a la configuración inicial.
   */
  async hardReset(): Promise<void> {
    if (!(await this.prepareReset())) return;
    try {
      await api.deleteState();
      runInAction(() => {
        this.state = null;
      });
    } finally {
      this.finishReset();
    }
  }

  /** Compatibilidad: el reinicio histórico era el hard reset. */
  async reset(): Promise<void> {
    return this.hardReset();
  }

  clear(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.pendingToast = undefined;
    this.state = null;
  }

  /* ---------- Acciones de juego ---------- */

  toggleSet(exerciseId: string, setIndex: number, now: Date = new Date()): void {
    const state = this.state;
    const current = this.currentSession;
    if (!state || !current) return;
    const exercise = state.exercises.find((e) => e.id === exerciseId);
    if (!exercise) return;
    // Bloqueo por día planeado también en la store: antes de ese
    // día no se marca ninguna Hecha; atrasada, disponible.
    if (sessionScheduleOf(toJS(state), now)?.locked) return;
    const checks = normalizeChecks(toJS(state.progress.checks));
    const prev = checks[current.idx]?.[exerciseId] || [];
    // Secuencial inverso también en la store, no solo en el
    // botón: deshacer solo la última marcada (3→2→1) y marcar
    // solo la primera pendiente. Ningún toggle crea huecos;
    // deshacer todas de golpe es «Reiniciar ejercicio».
    if (!canToggleSet(prev, exercise.sets, setIndex)) return;
    // Array denso siempre: marcar la serie 3 sin las anteriores no debe
    // crear huecos, que JSON convertiría en null y el DTO rechazaría.
    const arr = Array.from({ length: Math.max(prev.length, setIndex + 1) }, (_, i) => prev[i] === true);
    arr[setIndex] = !arr[setIndex];
    this.apply({
      ...toJS(state),
      progress: {
        ...toJS(state.progress),
        checks: { ...checks, [current.idx]: { ...checks[current.idx], [exerciseId]: arr } },
      },
    });
  }

  /**
   * Reset por ejercicio: deselecciona todas las series Hecha de
   * ese ejercicio en la misión actual y lo vuelve al estado 0,
   * sin tocar otros ejercicios, kilos ni orden.
   */
  resetExercise(exerciseId: string, now: Date = new Date()): void {
    const state = this.state;
    const current = this.currentSession;
    if (!state || !current) return;
    const exercise = state.exercises.find((e) => e.id === exerciseId);
    if (!exercise) return;
    if (sessionScheduleOf(toJS(state), now)?.locked) return;
    const checks = normalizeChecks(toJS(state.progress.checks));
    this.apply({
      ...toJS(state),
      progress: {
        ...toJS(state.progress),
        checks: {
          ...checks,
          [current.idx]: {
            ...checks[current.idx],
            [exerciseId]: Array.from({ length: exercise.sets }, () => false),
          },
        },
      },
    });
  }

  /** Completa la misión actual; devuelve el XP ganado o null si no hay misión. */
  completeCurrentSession(now = new Date()): { xp: number; isBoss: boolean; isLast: boolean } | null {
    const state = this.state;
    const current = this.currentSession;
    if (!state || !current) return null;
    // Ni completar antes del día planeado; atrasada, se completa
    // y su fecha real recalcula el futuro.
    if (sessionScheduleOf(toJS(state), now)?.locked) return null;
    const xp = xpForSession(current);
    const isLast = current.idx === this.sessions.length - 1;
    this.apply({
      ...toJS(state),
      xp: state.xp + xp,
      // Tonelaje de por vida: series × repeticiones × kilos de la
      // sesión, acumulado entre ciclos para su medalla.
      stats: {
        tonnageKg:
          (state.stats?.tonnageKg ?? 0) + tonnageForSession(toJS(state.exercises), current),
      },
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
        profile: { ...toJS(state.profile), cycle: state.profile.cycle + 1, cycleStartDate: localDateKey(new Date()) },
        phase: "training",
        regenStart: null,
        progress: { current: 0, completed: {}, checks: {} },
      },
      i18n.t("stores.nextCycle", {
        ns: "app",
        cycle: state.profile.cycle + 1,
        upper: formatWeight(BUMP_UPPER, state.weightUnit ?? "kg", i18n.language),
        lower: formatWeight(BUMP_LOWER, state.weightUnit ?? "kg", i18n.language),
        unit: state.weightUnit ?? "kg",
      })
    );
  }

  /**
   * Reordena los ejercicios de la sesión por ids estables. Vale
   * en plena sesión (máquina ocupada: saltas a otro ejercicio) y
   * el orden que dejas persiste como nuevo orden base para el
   * día siguiente; se puede volver a cambiar cuando quieras.
   * Las series marcadas van por id: no se pierde ninguna.
   */
  reorderExercises(ids: string[]): void {
    const state = this.state;
    if (!state) return;
    const exercises = reorderExercisesByIds(toJS(state.exercises), ids);
    const before = orderedExercises(toJS(state.exercises)).map((e) => e.id).join(",");
    if (exercises.map((e) => e.id).join(",") === before) return;
    this.apply({ ...toJS(state), exercises });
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

  /** Switch kg/libras: inmediato y sincronizado en la cuenta. */
  setWeightUnit(weightUnit: QuestState["weightUnit"]): void {
    const state = this.state;
    if (!state || state.weightUnit === weightUnit) return;
    this.apply({ ...toJS(state), weightUnit });
  }
}
