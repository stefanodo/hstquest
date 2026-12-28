import { autorun, makeAutoObservable } from "mobx";
import type { QuestState } from "../lib/types";
import {
  FREEMIUM_MODES,
  MEDAL_FRAME_IDS,
  PLUS_THEME_IDS,
  effectivePlusTheme,
  normalizeReminders,
  type FreemiumMode,
  type MedalFrame,
  type PlusTheme,
  type ReminderPrefs,
} from "../lib/freemium";

export type Tab = "mapa" | "mision" | "heroe" | "ajustes";
export type ThemePref = QuestState["theme"];
export type ChartKind = "semana" | "ciclo" | "peso";

const THEME_KEY = "hst-quest:theme";
const TAB_KEY = "hst-quest:tab";
const CHART_KEY = "hst-quest:chart";
const FREEMIUM_KEY = "hst-quest:freemium-simulation";
const PLUS_THEME_KEY = "hst-quest:plus-theme";
const MEDAL_FRAME_KEY = "hst-quest:plus-medal-frame";
const REMINDERS_KEY = "hst-quest:plus-reminders";
const REMINDED_KEY = "hst-quest:plus-reminded";

function readPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    const value = raw === null ? null : (JSON.parse(raw) as unknown);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function readJsonPref(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** Lee una preferencia JSON guardada con writePref (doble capa). */
function parseStoredJson(key: string): unknown {
  const raw = readJsonPref(key);
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento no disponible: la preferencia vive en memoria */
  }
}

/*
 * UiStore — estado de interfaz compartido entre pantallas.
 *
 * Pestaña activa, hoja de sesión, celebración, tema y gráfico del widget
 * «Actividad». Antes eran useState repartidos entre Quest.tsx y
 * ActivityWidget.tsx. Las preferencias (tema, pestaña, gráfico) se
 * persisten en localStorage con reacciones de MobX (`autorun`) y se
 * sincronizan entre pestañas del navegador con el evento `storage`.
 * El tema guardado en la cuenta (QuestState.theme) manda cuando hay
 * quest; esta preferencia local cubre el login y el primer pintado.
 */
export class UiStore {
  tab: Tab = readPref<Tab>(TAB_KEY, ["mapa", "mision", "heroe", "ajustes"], "mapa");
  theme: ThemePref = readPref<ThemePref>(THEME_KEY, ["auto", "light", "dark"], "auto");
  chart: ChartKind = readPref<ChartKind>(CHART_KEY, ["semana", "ciclo", "peso"], "semana");
  /** Simulación freemium local, apagada por defecto: con "off" la
   * app se comporta como siempre, sin ningún corte visible. */
  freemiumMode: FreemiumMode = readPref<FreemiumMode>(FREEMIUM_KEY, FREEMIUM_MODES, "off");
  /** Tema cosmético Plus elegido; solo se pinta con Plus activo. */
  plusTheme: PlusTheme = readPref<PlusTheme>(PLUS_THEME_KEY, PLUS_THEME_IDS, "amanecer");
  /** Marco de medalla Plus elegido; solo se pinta con Plus activo. */
  medalFrame: MedalFrame = readPref<MedalFrame>(MEDAL_FRAME_KEY, MEDAL_FRAME_IDS, "clasico");
  /** Recordatorios inteligentes Plus, configurables en Ajustes. */
  reminders: ReminderPrefs = normalizeReminders(parseStoredJson(REMINDERS_KEY));
  /** Claves de recordatorios ya avisados (un aviso por día y tipo). */
  remindedKeys: string[] = (() => {
    const raw = parseStoredJson(REMINDED_KEY);
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === "string") : [];
  })();
  sheetSessionIdx: number | null = null;
  celebrate: {
    xp: number;
    title: string;
    msg: string;
    /** Hueco de la foto de progreso de la sesión recién completada. */
    photo?: { cycle: number; block: number; session: number };
  } | null = null;

  private disposers: (() => void)[] = [];

  constructor() {
    makeAutoObservable(this);
    /* Reacciones: persistir preferencias y aplicar el tema al documento. */
    this.disposers.push(
      autorun(() => writePref(THEME_KEY, this.theme)),
      autorun(() => writePref(TAB_KEY, this.tab)),
      autorun(() => writePref(CHART_KEY, this.chart)),
      autorun(() => writePref(FREEMIUM_KEY, this.freemiumMode)),
      autorun(() => writePref(PLUS_THEME_KEY, this.plusTheme)),
      autorun(() => writePref(MEDAL_FRAME_KEY, this.medalFrame)),
      autorun(() => writePref(REMINDERS_KEY, JSON.stringify(this.reminders))),
      autorun(() => writePref(REMINDED_KEY, JSON.stringify(this.remindedKeys))),
      autorun(() => {
        /* Tema Plus solo cosmético y solo con Plus activo: al
           apagar la simulación o volver a gratuito, el aspecto de
           siempre vuelve solo. */
        const theme = effectivePlusTheme(this.freemiumMode, this.plusTheme);
        if (theme === "amanecer") delete document.documentElement.dataset.plusTheme;
        else document.documentElement.dataset.plusTheme = theme;
      }),
      autorun(() => {
        if (this.theme === "light" || this.theme === "dark") {
          document.documentElement.dataset.theme = this.theme;
        } else {
          delete document.documentElement.dataset.theme;
        }
      })
    );
    window.addEventListener("storage", this.onStorage);
  }

  private onStorage = (e: StorageEvent): void => {
    if (e.key === THEME_KEY) this.theme = readPref(THEME_KEY, ["auto", "light", "dark"], this.theme);
    if (e.key === TAB_KEY) this.tab = readPref(TAB_KEY, ["mapa", "mision", "heroe", "ajustes"], this.tab);
    if (e.key === CHART_KEY) this.chart = readPref(CHART_KEY, ["semana", "ciclo", "peso"], this.chart);
    if (e.key === FREEMIUM_KEY) this.freemiumMode = readPref(FREEMIUM_KEY, FREEMIUM_MODES, this.freemiumMode);
  };

  setTab(tab: Tab): void {
    this.tab = tab;
  }

  setTheme(theme: ThemePref): void {
    this.theme = theme;
  }

  setChart(chart: ChartKind): void {
    this.chart = chart;
  }

  setFreemiumMode(mode: FreemiumMode): void {
    this.freemiumMode = mode;
  }

  setPlusTheme(theme: PlusTheme): void {
    this.plusTheme = theme;
  }

  setMedalFrame(frame: MedalFrame): void {
    this.medalFrame = frame;
  }

  setReminders(prefs: ReminderPrefs): void {
    this.reminders = normalizeReminders(prefs);
  }

  markReminded(key: string): void {
    if (!this.remindedKeys.includes(key)) {
      // Solo importa hoy y ayer: la lista no crece sin fin.
      this.remindedKeys = [...this.remindedKeys.slice(-6), key];
    }
  }

  openSheet(sessionIdx: number): void {
    this.sheetSessionIdx = sessionIdx;
  }

  closeSheet(): void {
    this.sheetSessionIdx = null;
  }

  showCelebrate(celebrate: NonNullable<UiStore["celebrate"]>): void {
    this.celebrate = celebrate;
  }

  hideCelebrate(): void {
    this.celebrate = null;
  }

  dispose(): void {
    this.disposers.forEach((d) => d());
    this.disposers = [];
    window.removeEventListener("storage", this.onStorage);
  }
}
