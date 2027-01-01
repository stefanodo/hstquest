/*
 * HST Quest — lógica pura del método HST (Hypertrophy-Specific Training).
 * No toca DOM ni red: solo calcula. La usan el frontend, el backend
 * (validación) y la suite de tests.
 */

export type Variant = "full" | "short";
/** Boost Performance: 0 = Desarrollo (meta→inicio); 10/20 = inicio→meta. */
export type BoostPercent = 0 | 10 | 20;
export type Group = "upper" | "lower";

export interface Profile {
  name: string;
  variant: Variant;
  negatives: boolean;
  decond: number;
  cycle: number;
  /** Opcional en estados anteriores: sin campo, modo Desarrollo. */
  boostPercent?: BoostPercent;
  /**
   * Fecha local (YYYY-MM-DD) en que empezó el ciclo actual: ancla
   * el calendario del Mapa (lun/mié/vie entreno). Opcional en
   * estados anteriores; sin ella se deriva sin reescribir historia
   * (ver cycleStartDateOf).
   */
  cycleStartDate?: string;
}

export interface Exercise {
  id: string;
  name: string;
  group: Group;
  sets: number;
  rm15: number;
  rm10: number;
  rm5: number;
  /**
   * Posición en la sesión (0, 1, 2…), separada del id estable:
   * las series marcadas van por id, así reordenar en plena sesión
   * o al día siguiente nunca rompe el progreso. Opcional solo
   * para estados anteriores a v1.9.0, que se migran por su
   * posición en el array al cargar.
   */
  order?: number;
}

/**
 * Ejercicios en orden de sesión. Ordena por `order` y, en estados
 * antiguos sin el campo, por la posición que ya traían en el
 * array (migración sin pérdida). Empates: posición original.
 */
export function orderedExercises<T extends { order?: number }>(exercises: T[] | null | undefined): T[] {
  return (exercises || [])
    .map((exercise, index) => ({ exercise, index }))
    .sort((a, b) => (a.exercise.order ?? a.index) - (b.exercise.order ?? b.index) || a.index - b.index)
    .map(({ exercise }) => exercise);
}

/**
 * Reindexa `order` a 0..n-1 siguiendo la secuencia dada. Enteros
 * reindexados en vez de fraccionarios: la rutina entera vive en
 * un solo documento JSON por cuenta (Blob/archivo/memoria), así
 * que reescribirla es una sola escritura atómica del estado y no
 * hacen falta claves fraccionarias pensadas para filas sueltas.
 */
export function withExerciseOrder<T extends { order?: number }>(exercises: T[]): T[] {
  return exercises.map((exercise, order) => ({ ...exercise, order }));
}

/**
 * Reordena por ids estables: la secuencia de ids manda y cualquier
 * ejercicio no citado conserva su sitio relativo al final. Los ids
 * no cambian, luego los checks por id quedan intactos.
 */
export function reorderExercisesByIds<T extends { id: string; order?: number }>(
  exercises: T[] | null | undefined,
  ids: string[]
): T[] {
  const current = orderedExercises(exercises || []);
  const byId = new Map(current.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const next: T[] = [];
  for (const id of ids) {
    const exercise = byId.get(id);
    if (exercise && !seen.has(id)) {
      seen.add(id);
      next.push(exercise);
    }
  }
  for (const exercise of current) if (!seen.has(exercise.id)) next.push(exercise);
  return withExerciseOrder(next);
}

/**
 * Soltar un ejercicio sobre otra tarjeta: si viene de arriba se
 * inserta DESPUÉS del destino y si viene de abajo, ANTES. Insertar
 * siempre antes hacía imposible mover de arriba hacia abajo
 * (soltar el primero sobre el segundo devolvía el mismo orden).
 */
export function reorderByDrop<T extends { id: string; order?: number }>(
  exercises: T[] | null | undefined,
  dragId: string,
  targetId: string
): T[] {
  const current = orderedExercises(exercises || []);
  const from = current.findIndex((e) => e.id === dragId);
  const to = current.findIndex((e) => e.id === targetId);
  if (from < 0 || to < 0 || from === to) return withExerciseOrder(current);
  const next = [...current];
  const [moved] = next.splice(from, 1);
  next.splice(from < to ? to : to, 0, moved);
  return withExerciseOrder(next);
}

/**
 * Inserción entre tarjetas (el método verdadero, no intercambio
 * 1:1): el ejercicio arrastrado cae en el hueco antes o después
 * de la tarjeta destino y el resto se desplaza manteniendo su
 * orden relativo. Funciona arriba→abajo, abajo→arriba, primera
 * y última posición.
 */
export function reorderByInsertion<T extends { id: string; order?: number }>(
  exercises: T[] | null | undefined,
  dragId: string,
  targetId: string,
  position: "before" | "after"
): T[] {
  const current = orderedExercises(exercises || []);
  const from = current.findIndex((e) => e.id === dragId);
  if (from < 0 || !current.some((e) => e.id === targetId)) return withExerciseOrder(current);
  const next = [...current];
  const [moved] = next.splice(from, 1);
  const target = next.findIndex((e) => e.id === targetId);
  next.splice(position === "after" ? target + 1 : target, 0, moved);
  return withExerciseOrder(next);
}

export interface InsertionTarget {
  id: string;
  position: "before" | "after";
}

export interface DragCardRect {
  id: string;
  top: number;
  bottom: number;
}

/**
 * Destino de inserción sin flickering en el borde entre cajas.
 *
 * Dos causas del parpadeo: «después de B» y «antes de C» son el
 * mismo hueco pero se pintaban con clases distintas al cruzar el
 * borde, y el margen que abre el hueco desplaza la caja bajo el
 * dedo, con lo que el punto medio se mueve y el destino oscila.
 *
 * Aquí el destino es canónico por hueco (siempre «antes de la
 * siguiente», salvo el final), se calcula sobre la geometría
 * congelada al empezar el arrastre (el llamador pasa rects que no
 * se mueven con el indicador) y con histéresis: para cambiar de
 * hueco hay que cruzar el punto medio por más de `hysteresis` px,
 * así el temblor del dedo en el borde no repinta la lista.
 * Los huecos que dejan la caja donde estaba devuelven null.
 */
export function dragTargetAt(
  cards: DragCardRect[],
  dragId: string,
  y: number,
  prev: InsertionTarget | null,
  hysteresis = 14
): InsertionTarget | null {
  const from = cards.findIndex((c) => c.id === dragId);
  if (from < 0 || !cards.length) return null;
  const midpoints = cards.map((c) => (c.top + c.bottom) / 2);
  const slotOf = (t: InsertionTarget | null): number | null => {
    if (!t) return null;
    const i = cards.findIndex((c) => c.id === t.id);
    return i < 0 ? null : t.position === "before" ? i : i + 1;
  };
  // Dentro de la zona muerta de un punto medio se conserva el
  // destino anterior (o ninguno): nada de aparecer/desaparecer.
  if (midpoints.some((m) => Math.abs(y - m) <= hysteresis)) return prev;
  let slot = midpoints.filter((m) => y > m).length;
  const prevSlot = slotOf(prev);
  if (prevSlot !== null && slot !== prevSlot) {
    // Zona muerta en el borde: el cambio solo se confirma al
    // cruzar de verdad el punto medio que separa ambos huecos.
    if (slot > prevSlot && y <= midpoints[prevSlot] + hysteresis) slot = prevSlot;
    if (slot < prevSlot && y >= midpoints[prevSlot - 1] - hysteresis) slot = prevSlot;
  }
  if (slot === from || slot === from + 1) return null;
  return slot >= cards.length
    ? { id: cards[cards.length - 1].id, position: "after" }
    : { id: cards[slot].id, position: "before" };
}

/**
 * Resuelve el drop de Misión solo si la caja intermedia (hueco de
 * inserción) llegó a aparecer en pantalla para ese destino exacto.
 * Sin indicador mostrado no hay reordenamiento: soltar a ciegas por
 * coordenadas devuelve null y la caja se queda donde estaba.
 */
export function resolveInsertionDrop<T extends { id: string; order?: number }>(
  exercises: T[] | null | undefined,
  dragId: string,
  target: InsertionTarget | null,
  shownTarget: InsertionTarget | null
): T[] | null {
  if (!target || !shownTarget) return null;
  if (target.id !== shownTarget.id || target.position !== shownTarget.position) return null;
  if (target.id === dragId) return null;
  return reorderByInsertion(exercises, dragId, target.id, target.position);
}

/** Mueve un ejercicio una posición arriba/abajo (teclado y accesibilidad). */
export function moveExercise<T extends { id: string; order?: number }>(
  exercises: T[] | null | undefined,
  id: string,
  delta: -1 | 1
): T[] {
  const current = orderedExercises(exercises || []);
  const from = current.findIndex((e) => e.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= current.length) return withExerciseOrder(current);
  const next = [...current];
  [next[from], next[to]] = [next[to], next[from]];
  return withExerciseOrder(next);
}

export interface Block {
  reps: number;
  label: string;
  boss: string;
  neg: boolean;
}

export interface Session {
  idx: number;
  block: number;
  reps: number;
  label: string;
  boss: string;
  neg: boolean;
  step: number;
  pct: number;
  isBoss: boolean;
}

export type CompletedMap = Record<string, { date: string; xp: number }>;

/** Series marcadas por sesión y ejercicio: siempre booleanos densos. */
export type ChecksMap = Record<string, Record<string, boolean[]>>;

/**
 * Normaliza los checks a booleanos densos. Un cliente antiguo podía
 * generar arrays dispersos al marcar la serie 3 sin las anteriores, que
 * JSON serializa como [null, null, true]; aquí todo lo que no sea
 * exactamente `true` pasa a `false` y los huecos desaparecen.
 */
export function normalizeChecks(checks: unknown): ChecksMap {
  if (!checks || typeof checks !== "object") return {};
  const out: ChecksMap = {};
  for (const [session, perExercise] of Object.entries(checks as Record<string, unknown>)) {
    if (!perExercise || typeof perExercise !== "object") continue;
    out[session] = {};
    for (const [exerciseId, arr] of Object.entries(perExercise as Record<string, unknown>)) {
      out[session][exerciseId] = Array.isArray(arr)
        ? Array.from({ length: arr.length }, (_, i) => arr[i] === true)
        : [];
    }
  }
  return out;
}

export const LADDER = [70, 76, 82, 88, 94, 100];
export const SESSIONS_PER_BLOCK = 6;
export const DECOND_MIN = 9;
export const DECOND_MAX = 14;
export const DECOND_DEFAULT = 12;
export const XP_SESSION = 100;
export const XP_BOSS = 250;
export const BUMP_UPPER = 2.5;
export const BUMP_LOWER = 5;

/** Redondeo a discos de 0,5 kg. */
export function roundKg(n: number): number {
  return Math.round(n * 2) / 2;
}

/** Formato español con coma decimal: 62.5 -> "62,5". */
export function fmt(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

/*
 * Unidad de peso elegida por el usuario con el switch de Ajustes
 * (kg por defecto, independiente del idioma: en inglés NO se
 * fuerzan libras). Internamente todo sigue en kg —cálculos HST,
 * redondeo a discos de 0,5 kg, máximos guardados y peso corporal—;
 * la conversión es solo de presentación y de entrada.
 */
export type WeightUnit = "kg" | "lb";
/** 1 kg = 2,20462 lb. */
export const LB_PER_KG = 2.20462;

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === "lb" ? kg * LB_PER_KG : kg;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? value / LB_PER_KG : value;
}

function decimalFor(text: string, language?: string | null): string {
  return language?.startsWith("en") ? text.replace(",", ".") : text;
}

/**
 * Peso listo para pintar (sin unidad): en libras redondeado a la
 * media libra, como los discos; en kg, el formato de siempre.
 */
export function formatWeight(kg: number, unit: WeightUnit, language?: string | null): string {
  const value = kgToUnit(kg, unit);
  return decimalFor(fmt(unit === "lb" ? Math.round(value * 2) / 2 : value), language);
}

/** Peso para un campo editable: un decimal exacto, sin redondeo a discos. */
export function formatWeightInput(kg: number, unit: WeightUnit, language?: string | null): string {
  if (!kg) return "";
  return decimalFor(fmt(kgToUnit(kg, unit)), language);
}

/**
 * Texto tecleado en la unidad elegida -> kg canónicos (2 decimales,
 * sin ruido de coma flotante en el estado). NaN si no es un número.
 */
export function parseWeightInput(text: string, unit: WeightUnit): number {
  const value = parseFloat(String(text).replace(",", "."));
  if (!Number.isFinite(value)) return NaN;
  return Math.round(unitToKg(value, unit) * 100) / 100;
}

/** Bloques del ciclo según la variante; con negativas, bloque excéntrico final. */
export function blocksOf(profile: Pick<Profile, "variant" | "negatives"> | null | undefined): Block[] {
  const reps = profile && profile.variant === "short" ? [10, 5] : [15, 10, 5];
  const out: Block[] = reps.map((r) => ({
    reps: r,
    label: r + " repeticiones",
    boss: "Jefe " + r + "RM",
    neg: false,
  }));
  if (profile && profile.negatives) {
    out.push({ reps: 5, label: "Negativas excéntricas", boss: "Jefe Negativas", neg: true });
  }
  return out;
}

/** Porcentaje de la sesión 1 para el mensaje de inicio: Boost
 * Performance (+10/+20) empieza en el peso habitual (100%); el
 * método Pro/desarrollo empieza la escalera en el 70%. */
export function firstSessionPercent(boostPercent: BoostPercent | number | null | undefined): number {
  return boostPercent === 10 || boostPercent === 20 ? 100 : 70;
}

/** Etiqueta del modo activo para Mapa/Misión (igual en ES y EN). */
export function modeLabel(boostPercent: BoostPercent | number | null | undefined): string {
  return boostPercent === 10 ? "Boost 10%" : boostPercent === 20 ? "Boost 20%" : "Pro";
}

/** Todas las sesiones del ciclo en orden; la sexta de cada bloque es el jefe RM. */
export function sessionsOf(
  profile: Pick<Profile, "variant" | "negatives" | "boostPercent"> | null | undefined
): Session[] {
  const blocks = blocksOf(profile);
  const total = blocks.length * SESSIONS_PER_BLOCK;
  const boost = profile?.boostPercent === 10 || profile?.boostPercent === 20 ? profile.boostPercent : 0;
  const out: Session[] = [];
  blocks.forEach((block, blockIndex) => {
    for (let step = 0; step < SESSIONS_PER_BLOCK; step++) {
      const idx = out.length;
      out.push({
        idx,
        block: blockIndex,
        reps: block.reps,
        label: block.label,
        boss: block.boss,
        neg: block.neg,
        step,
        // Desarrollo (habitual): meta→inicio, escalera 70→100% del RM
        // final de cada bloque. Boost Performance: inicio→meta, del
        // peso habitual (100%) el día 1 al +10/+20% al final del ciclo,
        // repartido linealmente entre todas las sesiones. Nunca >20%.
        pct: boost ? Math.round((100 + (boost * idx) / Math.max(1, total - 1)) * 10) / 10 : LADDER[step],
        isBoss: step === SESSIONS_PER_BLOCK - 1,
      });
    }
  });
  return out;
}

/**
 * Calendario real del Mapa y bloqueo de la siguiente sesión.
 * Entreno fijo lunes, miércoles y viernes; martes y jueves
 * descanso; sábado y domingo fin de semana. La primera sesión
 * cae el primer lun/mié/vie desde la fecha de inicio del ciclo:
 * si se empieza en descanso o fin de semana, queda deshabilitada
 * hasta ese día planeado.
 *
 * La siguiente sesión está deshabilitada hasta su día planeado
 * (fecha local). Si ese día pasa sin realizarla, queda
 * disponible/atrasada: no se pierde ni se salta. Al terminarla,
 * el futuro se recalcula desde la última sesión completada y su
 * fecha real de finalización: la siguiente se planea en el
 * primer lunes/miércoles/viernes que deje al menos un día
 * calendario de descanso entre sesiones. Ejemplos: lunes →
 * miércoles; miércoles → viernes; viernes → lunes; la de lunes
 * terminada martes → viernes (miércoles no dejaría descanso);
 * jueves → lunes; sábado → lunes; domingo → miércoles.
 *
 * Las sesiones completadas conservan su fecha real histórica y
 * nunca se reescriben; descansos y fines de semana se mueven con
 * el nuevo plan. Descansos no son sesiones, no dan XP y no se
 * marcan. Fechas como YYYY-MM-DD locales, sin desplazamiento por
 * UTC (se construyen a mediodía local).
 */
export type MapPathItem =
  | { kind: "session"; session: Session; date: string }
  | { kind: "rest" | "weekend"; block: number; afterStep: number; days: 1 | 2; date: string; endDate: string };

const TRAINING_WEEKDAYS = new Set([1, 3, 5]); // lun, mié, vie (getDay)

/** Fecha local YYYY-MM-DD de un Date, en la zona del usuario. */
export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** YYYY-MM-DD válido a Date local a mediodía (sin salto por DST/UTC). */
export function parseLocalDateKey(key: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return localDateKey(date) === key ? date : null;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Primer lun/mié/vie en o después de la fecha dada. */
export function firstPlannedSessionDate(startDateKey: string): string {
  let day = parseLocalDateKey(startDateKey) ?? parseLocalDateKey(localDateKey(new Date()))!;
  while (!TRAINING_WEEKDAYS.has(day.getDay())) day = addDays(day, 1);
  return localDateKey(day);
}

/**
 * Siguiente día planeado tras completar una sesión en la fecha
 * real dada: primer lun/mié/vie dejando al menos un día
 * calendario de descanso (nunca al día siguiente ni el mismo día).
 */
export function nextPlannedSessionDate(completedDateKey: string): string {
  const completed = parseLocalDateKey(completedDateKey) ?? parseLocalDateKey(localDateKey(new Date()))!;
  return firstPlannedSessionDate(localDateKey(addDays(completed, 2)));
}

/** Fecha local real de una sesión completada, o null si no es válida. */
export function completedDateKeyOf(entry: { date: string } | null | undefined): string | null {
  if (!entry?.date) return null;
  // Una clave YYYY-MM-DD ya es fecha local; un timestamp ISO se
  // convierte a la fecha local del usuario, nunca a UTC.
  if (parseLocalDateKey(entry.date)) return entry.date;
  const date = new Date(entry.date);
  return Number.isNaN(date.getTime()) ? null : localDateKey(date);
}

export interface SchedulableState {
  profile: Profile;
  progress: { current: number; completed: CompletedMap };
  createdAt: string;
  phase?: string;
}

/**
 * Fecha de cada sesión del ciclo: las completadas, su fecha real
 * histórica; las futuras, recalculadas en cadena desde la última
 * completada (o desde el inicio del ciclo si aún no hay ninguna).
 * Una completada antigua sin fecha válida conserva su sitio con
 * la fecha planeada derivada, sin reescribir su registro.
 */
export function plannedSessionDatesOf(state: SchedulableState): string[] {
  const sessions = sessionsOf(state.profile);
  const dates: string[] = [];
  let previous: string | null = null;
  for (const session of sessions) {
    const completed = state.progress.completed?.[session.idx];
    const realDate = completed ? completedDateKeyOf(completed) : null;
    const date: string =
      realDate ??
      (previous === null
        ? firstPlannedSessionDate(cycleStartDateOf(state))
        : nextPlannedSessionDate(previous));
    dates.push(date);
    previous = date;
  }
  return dates;
}

export interface SessionSchedule {
  currentIdx: number;
  /** Día planeado (YYYY-MM-DD local) de la sesión actual. */
  plannedDate: string;
  today: string;
  /** Deshabilitada hasta el día planeado. */
  locked: boolean;
  /** El día planeado ya pasó y sigue sin realizarse: disponible. */
  overdue: boolean;
}

/**
 * Bloqueo de la sesión actual según el reloj dado (inyectable en
 * tests). Null en regeneración, sin sesión actual o si la actual
 * ya está completada. Atrasada nunca bloquea: queda disponible
 * hasta terminarla y entonces el futuro se recalcula.
 */
export function sessionScheduleOf(
  state: SchedulableState,
  now: Date = new Date()
): SessionSchedule | null {
  if (state.phase && state.phase !== "training") return null;
  const sessions = sessionsOf(state.profile);
  const current = sessions[state.progress.current];
  if (!current || state.progress.completed?.[current.idx]) return null;
  const plannedDate = plannedSessionDatesOf(state)[current.idx];
  const today = localDateKey(now);
  return {
    currentIdx: current.idx,
    plannedDate,
    today,
    locked: today < plannedDate,
    overdue: today > plannedDate,
  };
}

export function mapPathOf(
  profile: Pick<Profile, "variant" | "negatives" | "boostPercent"> | null | undefined,
  startDateKey: string = localDateKey(new Date()),
  completed: CompletedMap = {}
): MapPathItem[] {
  const sessions = sessionsOf(profile);
  if (!sessions.length) return [];
  const dates = plannedSessionDatesOf({
    profile: { ...(profile as Profile), cycleStartDate: startDateKey },
    progress: { current: 0, completed },
    createdAt: startDateKey,
  });
  const byDate = new Map<string, Session[]>();
  sessions.forEach((session, i) => {
    const list = byDate.get(dates[i]) || [];
    list.push(session);
    byDate.set(dates[i], list);
  });
  const start = parseLocalDateKey(startDateKey) ?? parseLocalDateKey(dates[0])!;
  const first = parseLocalDateKey(dates[0])!;
  let day = start < first ? start : first;
  const lastDate = dates.reduce((max, date) => (date > max ? date : max), dates[0]);
  const out: MapPathItem[] = [];
  let lastBlock = 0;
  let lastStep = -1;
  let seenSession = false;
  while (localDateKey(day) <= lastDate) {
    const key = localDateKey(day);
    const todays = byDate.get(key);
    if (todays?.length) {
      seenSession = true;
      for (const session of todays) {
        out.push({ kind: "session", session, date: key });
        lastBlock = session.block;
        lastStep = session.step;
      }
      day = addDays(day, 1);
    } else if (day.getDay() === 6) {
      const sunday = addDays(day, 1);
      const sundayHasSession = (byDate.get(localDateKey(sunday)) || []).length > 0;
      out.push({
        kind: "weekend", block: lastBlock, afterStep: lastStep, days: 2,
        date: key, endDate: sundayHasSession ? key : localDateKey(sunday),
      });
      day = addDays(day, sundayHasSession ? 1 : 2);
    } else if (day.getDay() === 0) {
      out.push({ kind: "weekend", block: lastBlock, afterStep: lastStep, days: 2, date: key, endDate: key });
      day = addDays(day, 1);
    } else if (seenSession || !TRAINING_WEEKDAYS.has(day.getDay())) {
      // Un lun/mié/vie anterior a la primera sesión real no es
      // descanso: era el día planeado que se hizo tarde.
      out.push({ kind: "rest", block: lastBlock, afterStep: lastStep, days: 1, date: key, endDate: key });
      day = addDays(day, 1);
    } else {
      day = addDays(day, 1);
    }
  }
  return out;
}

/**
 * Fecha de inicio del ciclo para el calendario del Mapa.
 * Persistida en el perfil en ciclos nuevos; en cuentas
 * existentes sin el campo se deriva sin reescribir historia:
 * desde la primera sesión completada (retrocediendo sus días de
 * entreno) o, si no hay ninguna, desde la creación del estado.
 */
export function cycleStartDateOf(state: {
  profile: Profile;
  progress: { completed: CompletedMap };
  createdAt: string;
}): string {
  if (parseLocalDateKey(state.profile.cycleStartDate)) return state.profile.cycleStartDate!;
  const completed = Object.entries(state.progress.completed || {})
    .map(([idx, entry]) => ({ idx: Number(idx), date: new Date(entry.date) }))
    .filter((entry) => Number.isFinite(entry.idx) && !Number.isNaN(entry.date.getTime()))
    .sort((a, b) => a.idx - b.idx);
  if (completed.length) {
    let day = parseLocalDateKey(localDateKey(completed[0].date))!;
    // La sesión completada manda: se retrocede hasta la sesión 1
    // contando solo días de entreno lun/mié/vie.
    let remaining = completed[0].idx;
    while (remaining > 0) {
      day = addDays(day, -1);
      if (TRAINING_WEEKDAYS.has(day.getDay())) remaining--;
    }
    return localDateKey(day);
  }
  const created = new Date(state.createdAt);
  return localDateKey(Number.isNaN(created.getTime()) ? new Date() : created);
}

/** Máximo (RM) del ejercicio para el bloque de repeticiones dado. */
export function rmOf(exercise: Exercise, reps: number): number {
  return reps === 15 ? exercise.rm15 : reps === 10 ? exercise.rm10 : exercise.rm5;
}

/** Kilos de un ejercicio en una sesión: % del RM redondeado a 0,5 kg. */
export function kgFor(exercise: Exercise, session: Session): number {
  return roundKg((rmOf(exercise, session.reps) * session.pct) / 100);
}

/**
 * Secuencial en ambos sentidos (regla de Stefano): marcar solo la
 * primera serie pendiente y deshacer solo la última marcada. Con
 * 3 Hecha se deshace la 3, luego la 2, luego la 1; una Hecha con
 * otra posterior marcada queda bloqueada para deshacer. Deshacer
 * todas de golpe es solo con «Reiniciar ejercicio». Así ningún
 * toggle crea huecos en los checks.
 */
export function canToggleSet(
  checks: readonly (boolean | null | undefined)[] | null | undefined,
  sets: number,
  setIndex: number
): boolean {
  if (setIndex < 0 || setIndex >= sets) return false;
  const done = (i: number) => checks?.[i] === true;
  if (done(setIndex)) {
    // Deshacer: solo si ninguna serie posterior está marcada.
    for (let i = setIndex + 1; i < sets; i++) if (done(i)) return false;
    return true;
  }
  // Marcar: solo la primera pendiente.
  for (let i = 0; i < setIndex; i++) if (!done(i)) return false;
  return true;
}

/** XP de una sesión: el jefe RM vale más que una sesión normal. */
export function xpForSession(session: Session | null | undefined): number {
  return session && session.isBoss ? XP_BOSS : XP_SESSION;
}

/** Nivel a partir del XP total; cada nivel pide un 35% más que el anterior. */
export function levelOf(xp: number): { level: number; into: number; need: number; pct: number } {
  let level = 1;
  let need = 300;
  let acc = 0;
  while (xp >= acc + need) {
    acc += need;
    level++;
    need = Math.round(need * 1.35);
  }
  return { level, into: xp - acc, need, pct: Math.min(100, ((xp - acc) / need) * 100) };
}

/** Lunes de la semana de una fecha, en formato YYYY-MM-DD local. */
export function weekKey(date: string | number | Date): string {
  const x = new Date(date);
  const day = (x.getDay() + 6) % 7; // 0 = lunes
  x.setDate(x.getDate() - day);
  const month = String(x.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(x.getDate()).padStart(2, "0");
  return x.getFullYear() + "-" + month + "-" + dayOfMonth;
}

/** Columnas del gráfico «Semana»: últimos 7 días locales, hoy
 * incluido, con las sesiones completadas de cada día y la fracción
 * de la sesión en curso sumada a hoy. Claves locales (nunca UTC):
 * de madrugada, `toISOString()` desplaza el día y la barra cae
 * bajo la inicial equivocada. Espejo iOS: weekChartValues. */
export function weekChartValues(
  completed: CompletedMap | null | undefined,
  currentFraction: number,
  now: Date = new Date()
): { dateKey: string; weekday: number; value: number; kind: "session" | "rest" | "weekend" | "pending"; barValue: number }[] {
  const counts = new Map<string, number>();
  for (const entry of Object.values(completed || {})) {
    const key = completedDateKeyOf(entry);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (6 - i));
    const dateKey = localDateKey(day);
    const weekday = day.getDay();
    const value = (counts.get(dateKey) || 0) + (i === 6 ? currentFraction : 0);
    // Calendario HST lun/mié/vie: mar/jue descanso, sáb/dom fin
    // de semana. Una sesión completada manda sobre el calendario.
    const kind = value > 0 ? "session" : weekday === 0 || weekday === 6 ? "weekend" : weekday === 2 || weekday === 4 ? "rest" : "pending";
    return { dateKey, weekday, value, kind, barValue: kind === "session" ? value : kind === "pending" ? 0 : 0.35 };
  });
}

/** Racha de semanas seguidas con al menos una sesión completada. */
export function streakWeeksFrom(completed: CompletedMap | null | undefined, now?: number | Date): number {
  const weeks = new Set(Object.values(completed || {}).map((c) => weekKey(c.date)));
  let n = 0;
  const d = new Date(now || Date.now());
  if (!weeks.has(weekKey(d))) d.setDate(d.getDate() - 7);
  while (weeks.has(weekKey(d))) {
    n++;
    d.setDate(d.getDate() - 7);
  }
  return n;
}

/** Días de desacondicionamiento dentro del rango del método: 9–14. */
export function clampDecond(days: unknown): number {
  const n = Math.round(Number(days));
  if (!Number.isFinite(n)) return DECOND_DEFAULT;
  return Math.min(DECOND_MAX, Math.max(DECOND_MIN, n));
}

/** Estado de la fase de regeneración: días restantes y % transcurrido. */
export function regenStatus(
  regenStart: string,
  totalDays: number,
  now?: number | string | Date | null
): { total: number; left: number; pct: number; done: boolean } {
  const total = clampDecond(totalDays);
  const start = new Date(regenStart).getTime();
  const end = start + total * 864e5;
  const at = now == null ? Date.now() : new Date(now).getTime();
  const left = Math.max(0, Math.min(total, Math.ceil((end - at) / 864e5)));
  const pct = Math.min(100, Math.max(0, (1 - (end - at) / (total * 864e5)) * 100));
  return { total, left, pct, done: left === 0 };
}

/**
 * Máximos del ciclo siguiente: +2,5 kg tren superior, +5 kg tren inferior.
 * Un máximo a 0 es peso corporal y no sube. No muta el original.
 */
export function bumpExercise(exercise: Exercise): Exercise {
  const up = exercise.group === "upper" ? BUMP_UPPER : BUMP_LOWER;
  const bump = (rm: number) => (rm > 0 ? rm + up : rm);
  return { ...exercise, rm15: bump(exercise.rm15), rm10: bump(exercise.rm10), rm5: bump(exercise.rm5) };
}

export function nextCycleExercises(exercises: Exercise[] | null | undefined): Exercise[] {
  return (exercises || []).map(bumpExercise);
}

export interface SoftResettableState {
  profile: Profile;
  exercises: Exercise[];
  progress: {
    current: number;
    completed: CompletedMap;
    // El DTO admite nulls de clientes antiguos; el soft reset los
    // descarta igualmente al vaciar los checks.
    checks: Record<string, Record<string, (boolean | null)[]>>;
  };
  xp: number;
  weightLogs: { date: string; kg: number }[];
  phase: "training" | "regen";
  regenStart: string | null;
  theme: "auto" | "light" | "dark";
  /** Unidad de peso del switch de Ajustes; ausente en estados antiguos = kg. */
  weightUnit?: WeightUnit;
  createdAt: string;
  /** Medallas ganadas (permanentes entre ciclos); opcionales en estados antiguos. */
  medals?: MedalRecord;
  /** Estadísticas de por vida entre ciclos; opcionales en estados antiguos. */
  stats?: { tonnageKg: number };
}

/**
 * Soft reset: vuelta prístina al bloque 1 sin perder la configuración.
 * Conserva héroe, variante, negativas, días de regeneración,
 * ejercicios con series y máximos exactos y apariencia. Limpia todo
 * el progreso: ciclo a 1, sesiones y series, XP (y con él nivel,
 * medallas y racha, que se derivan), peso corporal e historial y
 * fase de regeneración. Las fotos de progreso se borran aparte en
 * el servidor, porque no viven en este estado. No muta el original.
 */
export function softResetState<T extends SoftResettableState>(
  state: T,
  now: Date = new Date()
): T {
  return {
    ...state,
    profile: { ...state.profile, cycle: 1, cycleStartDate: localDateKey(now) },
    exercises: state.exercises.map((exercise) => ({ ...exercise })),
    progress: { current: 0, completed: {}, checks: {} },
    xp: 0,
    weightLogs: [],
    phase: "training",
    regenStart: null,
    createdAt: now.toISOString(),
    // Las medallas y el tonelaje son progreso: el soft reset los
    // borra igual que XP y sesiones (el hard reset borra el estado).
    medals: {},
    stats: { tonnageKg: 0 },
  };
}

export interface ExerciseDraft {
  id?: string;
  name: string;
  group: Group;
  sets: number | string;
  rm15: number | string;
  rm10: number | string;
  rm5: number | string;
}

/**
 * Boost Performance: solo se introduce el 15RM habitual; 10RM y 5RM
 * se intuyen según las proporciones HST de la app (60→75→90,
 * 40→50→62,5): 10RM = 15RM × 1,25 y 5RM = 15RM × 1,5.
 */
export function inferredBoostRms(rm15: number): { rm10: number; rm5: number } {
  return { rm10: roundKg(rm15 * 1.25), rm5: roundKg(rm15 * 1.5) };
}

/** Valida y normaliza el borrador; en Boost basta el 15RM. */
export function normalizeExercises(
  draftExercises: ExerciseDraft[] | null | undefined,
  makeId?: () => string,
  boostPercent: BoostPercent = 0
): Exercise[] {
  const boost = boostPercent === 10 || boostPercent === 20;
  return (draftExercises || [])
    .filter((e) => e.name && e.name.trim() && +e.rm15 > 0 && (boost || (+e.rm10 > 0 && +e.rm5 > 0)))
    .map((e, order) => ({
      order,
      id: e.id || (makeId ? makeId() : ""),
      name: e.name.trim(),
      group: e.group,
      sets: +e.sets || 2,
      rm15: +e.rm15,
      ...(boost ? inferredBoostRms(+e.rm15) : { rm10: +e.rm10, rm5: +e.rm5 }),
    }));
}

export type MedalId =
  | "primera-mision"
  | "cazajefes"
  | "escalera-perfecta"
  | "en-racha"
  | "ciclo-completo"
  | "renacido"
  | "semana-perfecta"
  | "negativas-superadas"
  | "tonelaje"
  | "archivo-vivo"
  | "nivel-10"
  | "veterano";

/**
 * Registro permanente de medallas ganadas, por id. `earnedAt` es la
 * fecha ISO en que se ganó; `null` significa «ya estaba ganada
 * antes de que existiera el registro»: se muestra sin fecha, nunca
 * se inventa una. La presencia en el registro hace la medalla
 * permanente entre ciclos aunque su condición deje de cumplirse
 * (p. ej. Primera misión al empezar el ciclo 2).
 */
export type MedalRecord = Record<string, { earnedAt: string | null }>;

export interface Medal {
  id: MedalId;
  name: string;
  desc: string;
  got: boolean;
  /** Fecha ISO en que se ganó, o null si no se conoce / no se tiene. */
  earnedAt: string | null;
}

export interface MedalContext {
  xp?: number;
  photoCount?: number;
  tonnageKg?: number;
  earned?: MedalRecord | null;
}

export const TONNAGE_MEDAL_KG = 10_000;
export const PHOTO_MEDAL_COUNT = 6;

/** Kilos movidos en una sesión: series × repeticiones × kilos. */
export function tonnageForSession(exercises: Exercise[], session: Session): number {
  return exercises.reduce(
    (acc, e) => acc + Math.max(0, e.sets) * session.reps * kgFor(e, session),
    0
  );
}

/**
 * Las doce medallas del héroe. Las seis primeras son las históricas;
 * las seis nuevas miran también fuera del ciclo actual (semana,
 * negativas, tonelaje acumulado, fotos, nivel y ciclos), por eso el
 * contexto trae XP, fotos y tonelaje. Una medalla registrada cuenta
 * como ganada para siempre (hasta un reinicio), con su fecha.
 */
export function medalsFor(
  profile: Profile,
  completed: CompletedMap | null | undefined,
  streak: number,
  context: MedalContext = {}
): Medal[] {
  const sessions = sessionsOf(profile);
  const done = Object.keys(completed || {}).length;
  const bosses = sessions.filter((s) => s.isBoss && completed && completed[s.idx]).length;
  const earned = context.earned || {};
  const perWeek = new Map<string, number>();
  for (const c of Object.values(completed || {})) {
    const key = weekKey(c.date);
    perWeek.set(key, (perWeek.get(key) || 0) + 1);
  }
  const negativesBlock = blocksOf(profile).findIndex((b) => b.neg);
  const defs: { id: MedalId; name: string; desc: string; condition: boolean }[] = [
    { id: "primera-mision", name: "Primera misión", desc: "Completa tu primera sesión", condition: done >= 1 },
    { id: "cazajefes", name: "Cazajefes", desc: "Derrota a tu primer jefe RM", condition: bosses >= 1 },
    {
      id: "escalera-perfecta",
      name: "Escalera perfecta",
      desc: "Completa un bloque entero de 6 sesiones",
      condition: blocksOf(profile).some((block, blockIndex) =>
        sessions
          .filter((s) => s.block === blockIndex)
          .every((s) => completed && completed[s.idx])
      ),
    },
    { id: "en-racha", name: "En racha", desc: "Entrena 3 semanas seguidas", condition: streak >= 3 },
    {
      id: "ciclo-completo",
      name: "Ciclo completo",
      desc: "Termina todas las sesiones del ciclo",
      condition: sessions.length > 0 && done >= sessions.length,
    },
    {
      id: "renacido",
      name: "Renacido",
      desc: "Empieza un segundo ciclo tras regenerar",
      condition: !!profile && profile.cycle >= 2,
    },
    {
      id: "semana-perfecta",
      name: "Semana perfecta",
      desc: "3 sesiones en una semana",
      condition: [...perWeek.values()].some((n) => n >= 3),
    },
    {
      id: "negativas-superadas",
      name: "Negativas superadas",
      desc: "Cierra el bloque excéntrico",
      condition:
        negativesBlock >= 0 &&
        sessions
          .filter((s) => s.block === negativesBlock)
          .every((s) => completed && completed[s.idx]),
    },
    {
      id: "tonelaje",
      name: "Tonelaje",
      desc: "10.000 kg movidos",
      condition: (context.tonnageKg || 0) >= TONNAGE_MEDAL_KG,
    },
    {
      id: "archivo-vivo",
      name: "Archivo vivo",
      desc: "6 fotos de progreso",
      condition: (context.photoCount || 0) >= PHOTO_MEDAL_COUNT,
    },
    {
      id: "nivel-10",
      name: "Nivel 10",
      desc: "Alcanza el nivel 10",
      condition: levelOf(context.xp || 0).level >= 10,
    },
    {
      id: "veterano",
      name: "Veterano",
      desc: "3 ciclos completados",
      condition:
        !!profile &&
        (profile.cycle >= 4 ||
          (profile.cycle === 3 && sessions.length > 0 && done >= sessions.length)),
    },
  ];
  return defs.map((d) => ({
    id: d.id,
    name: d.name,
    desc: d.desc,
    got: d.condition || d.id in earned,
    earnedAt: earned[d.id]?.earnedAt ?? null,
  }));
}

/**
 * Registra las medallas cuya condición ya se cumple y aún no están
 * en el registro, con la fecha dada. Con `earnedAt: null` es el
 * relleno al cargar un estado antiguo: la medalla ya estaba ganada
 * y no se inventa su fecha. No muta el registro original; devuelve
 * el mismo objeto si no hay nada nuevo que registrar.
 */
export function recordMedals(
  medals: Medal[],
  earned: MedalRecord | null | undefined,
  earnedAt: string | null
): MedalRecord {
  const current = earned || {};
  const fresh = medals.filter((m) => m.got && !(m.id in current));
  if (!fresh.length) return current;
  const next: MedalRecord = { ...current };
  for (const m of fresh) next[m.id] = { earnedAt };
  return next;
}

export interface ActivityProgress {
  /** Series marcadas de la sesión actual y total de esa sesión. */
  doneSets: number;
  totalSets: number;
  /** Fracción de la sesión actual ya marcada (0–1). */
  currentFraction: number;
  currentIdx: number | null;
  completed: number;
  totalSessions: number;
  thisWeek: number;
  level: { level: number; into: number; need: number; pct: number };
  /** Fracciones 0–1 de los tres anillos de Actividad. */
  cycleFraction: number;
  weekFraction: number;
  levelFraction: number;
}

/**
 * Progreso de los anillos de Actividad en tiempo real: cada serie
 * marcada («Hecha») mueve los anillos al instante, sin esperar a
 * completar la sesión. La sesión actual cuenta por la fracción de
 * series hechas en los anillos de ciclo y semana, y su XP se
 * anticipa en proporción en el anillo de nivel (tope en el nivel
 * actual: el XP real y el nivel solo cambian al completar, como
 * siempre). Solo la sesión actual en fase de entrenamiento suma
 * fracción: una sesión ya completada cuenta entera una sola vez,
 * aunque sus checks sigan guardados, y en regeneración no hay
 * fracción que anticipar. Es cálculo de presentación: no muta el
 * estado, no otorga XP y no toca el guardado.
 */
export function activityProgressOf(
  state: {
    profile: Profile;
    exercises: Exercise[];
    progress: {
      current: number;
      completed: CompletedMap;
      // El DTO admite nulls de clientes antiguos; solo true cuenta.
      checks: Record<string, Record<string, (boolean | null)[]>>;
    };
    xp: number;
    phase: string;
  },
  now: Date = new Date()
): ActivityProgress {
  const sessions = sessionsOf(state.profile);
  const completed = Object.keys(state.progress.completed).length;
  const wk = weekKey(now);
  const thisWeek = Object.values(state.progress.completed).filter(
    (c) => weekKey(c.date) === wk
  ).length;
  const level = levelOf(state.xp);
  const current =
    state.phase === "training" ? sessions[state.progress.current] : undefined;
  const inProgress = current && !state.progress.completed[current.idx] ? current : undefined;
  const totalSets = state.exercises.reduce((acc, e) => acc + Math.max(0, e.sets), 0);
  const checks = inProgress ? state.progress.checks[inProgress.idx] || {} : {};
  const doneSets = inProgress
    ? state.exercises.reduce(
        (acc, e) =>
          acc + (checks[e.id] || []).slice(0, Math.max(0, e.sets)).filter(Boolean).length,
        0
      )
    : 0;
  const currentFraction = totalSets > 0 ? Math.min(1, doneSets / totalSets) : 0;
  const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
  return {
    doneSets,
    totalSets,
    currentFraction,
    currentIdx: inProgress ? inProgress.idx : null,
    completed,
    totalSessions: sessions.length,
    thisWeek,
    level,
    cycleFraction: sessions.length
      ? clamp01((completed + currentFraction) / sessions.length)
      : 0,
    weekFraction: clamp01((thisWeek + currentFraction) / 3),
    levelFraction: clamp01(
      (level.into + currentFraction * xpForSession(inProgress)) / Math.max(1, level.need)
    ),
  };
}
