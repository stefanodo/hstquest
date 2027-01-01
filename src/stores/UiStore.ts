import { autorun, makeAutoObservable } from "mobx";
import type { QuestState } from "../lib/types";

export type Tab = "mapa" | "mision" | "heroe" | "ajustes";
export type ThemePref = QuestState["theme"];
export type WeightUnitPref = QuestState["weightUnit"];
export type ChartKind = "semana" | "ciclo" | "peso";

const THEME_KEY = "hst-quest:theme";
const TAB_KEY = "hst-quest:tab";
const CHART_KEY = "hst-quest:chart";
const WEIGHT_UNIT_KEY = "hst-quest:weight-unit";

function readPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    const value = raw === null ? null : (JSON.parse(raw) as unknown);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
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
  /* Unidad de peso del switch de Ajustes: kg por defecto,
     independiente del idioma. La guardada en la cuenta manda
     cuando hay quest; esta local cubre setup e importación. */
  weightUnit: WeightUnitPref = readPref<WeightUnitPref>(WEIGHT_UNIT_KEY, ["kg", "lb"], "kg");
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
      autorun(() => writePref(WEIGHT_UNIT_KEY, this.weightUnit)),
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
    if (e.key === WEIGHT_UNIT_KEY) this.weightUnit = readPref(WEIGHT_UNIT_KEY, ["kg", "lb"], this.weightUnit);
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

  setWeightUnit(weightUnit: WeightUnitPref): void {
    this.weightUnit = weightUnit;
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
