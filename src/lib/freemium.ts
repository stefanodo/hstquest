/*
 * HST Quest Plus — modelo freemium en simulación (rama feature).
 *
 * El método HST completo es gratis para siempre: ciclo 15/10/5,
 * negativas, regeneración, kilos calculados, misiones, XP, niveles,
 * las doce medallas, Apple Health y las fotos del ciclo en curso.
 * Plus guarda lo que rodea al entrenamiento y solo duele cuando ya
 * hay historia: archivo multiciclo con comparativa, planificador de
 * sesiones, Foto Lab lado a lado y estadísticas históricas.
 *
 * Sin cobro real: la simulación vive en local (localStorage en web,
 * UserDefaults en iOS), apagada por defecto. Apagada, la app se
 * comporta como hoy y no se ve ningún corte. Encendida, se prueba la
 * experiencia gratuita con el paywall y el botón «Simular Plus»
 * desbloquea sin pagar. Cuando se cobre de verdad, Paddle en web y
 * la compra de Apple en iOS sustituirán a esta simulación local.
 */

/** off: como hoy · free: paywall visible · plus: Plus simulado activo. */
export type FreemiumMode = "off" | "free" | "plus";

export const FREEMIUM_MODES: readonly FreemiumMode[] = ["off", "free", "plus"];

export const PLUS_MONTHLY_EUR = 5.99;
export const PLUS_YEARLY_EUR = 39.99;
export const PLUS_TRIAL_DAYS = 14;

export interface PlusFeature {
  id:
    | "archive"
    | "planner"
    | "photo-lab"
    | "stats"
    | "themes"
    | "report"
    | "reminders";
  name: string;
  desc: string;
}

export const PLUS_FEATURES: PlusFeature[] = [
  {
    id: "archive",
    name: "Archivo multiciclo",
    desc: "Tu historia ciclo a ciclo, con comparativa de kilos y sesiones entre ciclos.",
  },
  {
    id: "planner",
    name: "Planificador de sesiones",
    desc: "Las próximas sesiones del ciclo en tu calendario, con sus kilos ya calculados.",
  },
  {
    id: "photo-lab",
    name: "Foto Lab",
    desc: "Fotos de progreso lado a lado, primera contra última, para ver el cambio.",
  },
  {
    id: "stats",
    name: "Estadísticas históricas",
    desc: "Tonelaje, peso y medallas de toda tu trayectoria, no solo del ciclo en curso.",
  },
  {
    id: "themes",
    name: "Temas y marcos de medalla",
    desc: "Temas cosméticos exclusivos y marcos dorado o neón para tus medallas. Solo estética: el método no cambia.",
  },
  {
    id: "report",
    name: "Informe de ciclo en PDF",
    desc: "Tu ciclo en un PDF para compartir: sesiones, kilos, medallas, peso y máximos reales.",
  },
  {
    id: "reminders",
    name: "Recordatorios inteligentes",
    desc: "Aviso de la sesión pendiente a tu hora y del fin de la regeneración, configurables en Ajustes.",
  },
];

/** Lo que nunca se cobra: el método entero, gratis para siempre. */
export const FREE_FOREVER =
  "El método HST completo es gratis para siempre: ciclo 15/10/5, negativas, " +
  "regeneración, kilos calculados, misiones, XP, niveles, las doce medallas, " +
  "Apple Health y las fotos del ciclo en curso. Nadie paga por entrenar.";

/**
 * Hay historia que guardar cuando el primer ciclo ya terminó: estás
 * en regeneración tras completarlo o ya empezaste el ciclo 2. Antes
 * de eso el corte no duele y el paywall no se enseña como bloqueo.
 */
export function hasPlusHistory(input: {
  cycle: number;
  completed: number;
  totalSessions: number;
  phase: string;
}): boolean {
  if (input.cycle >= 2) return true;
  return (
    input.totalSessions > 0 &&
    input.completed >= input.totalSessions &&
    input.phase === "regen"
  );
}

/**
 * Distintivo Plus junto a la foto de perfil: solo quien es Plus lo
 * lleva. En simulación, el modo "plus"; el usuario gratuito ("free")
 * y la simulación apagada ("off") no llevan distintivo. Cuando el
 * cobro sea real, esta función leerá el derecho comprado.
 */
export function isPlusMember(mode: FreemiumMode): boolean {
  return mode === "plus";
}

export type PlusAccess = "hidden" | "locked" | "unlocked";

/**
 * Qué se ve de Plus según el modo de simulación. Apagada: nada
 * (como hoy). Plus simulado: desbloqueado. Gratuito con historia:
 * el corte. Gratuito sin historia todavía: se enseña desbloqueado
 * como adelanto, porque el límite llega al terminar el primer ciclo.
 */
export function plusAccess(mode: FreemiumMode, history: boolean): PlusAccess {
  if (mode === "off") return "hidden";
  if (mode === "plus") return "unlocked";
  return history ? "locked" : "unlocked";
}

/* ------------------------------------------------------------------ */
/* Temas y marcos de medalla Plus: solo cosmética. El tema por        */
/* defecto («amanecer») es el aspecto de siempre; los demás solo se   */
/* aplican con Plus activo y se retiran al apagar la simulación o     */
/* volver a gratuito. Nunca tocan el método ni los datos.             */
/* ------------------------------------------------------------------ */

export type PlusTheme = "amanecer" | "oceano" | "violeta" | "dorado";
export const PLUS_THEMES: readonly { id: PlusTheme; name: string }[] = [
  { id: "amanecer", name: "Amanecer" },
  { id: "oceano", name: "Océano" },
  { id: "violeta", name: "Violeta" },
  { id: "dorado", name: "Dorado" },
];
export const PLUS_THEME_IDS = PLUS_THEMES.map((t) => t.id);

export type MedalFrame = "clasico" | "dorado" | "neon";
export const PLUS_MEDAL_FRAMES: readonly { id: MedalFrame; name: string }[] = [
  { id: "clasico", name: "Clásico" },
  { id: "dorado", name: "Dorado" },
  { id: "neon", name: "Neón" },
];
export const MEDAL_FRAME_IDS = PLUS_MEDAL_FRAMES.map((f) => f.id);

/** Tema que se pinta de verdad: sin Plus, siempre el de siempre. */
export function effectivePlusTheme(mode: FreemiumMode, theme: PlusTheme): PlusTheme {
  return isPlusMember(mode) ? theme : "amanecer";
}

/** Marco que se pinta de verdad: sin Plus, el clásico de siempre. */
export function effectiveMedalFrame(mode: FreemiumMode, frame: MedalFrame): MedalFrame {
  return isPlusMember(mode) ? frame : "clasico";
}

/* ------------------------------------------------------------------ */
/* Recordatorios inteligentes Plus, configurables en Ajustes.         */
/* En web se comprueban al abrir la app y cada minuto con la app      */
/* abierta (el navegador no programa avisos con la app cerrada sin    */
/* servidor push); en iOS son notificaciones locales del sistema.     */
/* ------------------------------------------------------------------ */

export interface ReminderPrefs {
  /** Aviso de sesión pendiente. */
  session: boolean;
  /** Hora local del aviso de sesión, "HH:MM". */
  time: string;
  /** Aviso del fin de la regeneración. */
  regen: boolean;
}

export const DEFAULT_REMINDERS: ReminderPrefs = {
  session: false,
  time: "18:00",
  regen: false,
};

/** Normaliza una hora "HH:MM" guardada; si no vale, la de defecto. */
export function normalizeReminderTime(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_REMINDERS.time;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw.trim());
  return m ? `${m[1]}:${m[2]}` : DEFAULT_REMINDERS.time;
}

export function normalizeReminders(raw: unknown): ReminderPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<ReminderPrefs>;
  return {
    session: r.session === true,
    time: normalizeReminderTime(r.time),
    regen: r.regen === true,
  };
}

export interface ReminderDue {
  kind: "session" | "regen";
  title: string;
  body: string;
  /** Clave de deduplicación: un aviso por día y tipo. */
  key: string;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Qué recordatorio toca ahora, si toca alguno. Solo con Plus activo:
 * el usuario gratuito y la simulación apagada no reciben nada. La
 * sesión avisa a partir de la hora elegida si sigue pendiente hoy;
 * la regeneración avisa el día en que termina, a la misma hora.
 * `alreadyNotified` lleva las claves ya avisadas para no repetir.
 */
export function reminderDue(input: {
  mode: FreemiumMode;
  prefs: ReminderPrefs;
  now: Date;
  phase: string;
  sessionPending: boolean;
  /** Fin de la regeneración (ISO) si estás regenerando. */
  regenEnd: string | null;
  alreadyNotified: readonly string[];
}): ReminderDue | null {
  if (!isPlusMember(input.mode)) return null;
  const [hh, mm] = normalizeReminderTime(input.prefs.time).split(":").map(Number);
  const atTime = new Date(input.now);
  atTime.setHours(hh, mm, 0, 0);
  const pastTime = input.now.getTime() >= atTime.getTime();
  if (!pastTime) return null;

  if (input.prefs.regen && input.phase === "regen" && input.regenEnd) {
    const end = new Date(input.regenEnd);
    if (!Number.isNaN(end.getTime()) && dayKey(end) === dayKey(input.now)) {
      const key = `regen:${dayKey(input.now)}`;
      if (!input.alreadyNotified.includes(key)) {
        return {
          kind: "regen",
          title: "Regeneración terminada",
          body: "Hoy termina tu regeneración: el ciclo siguiente te espera en HST Quest.",
          key,
        };
      }
    }
  }
  if (input.prefs.session && input.phase === "training" && input.sessionPending) {
    const key = `session:${dayKey(input.now)}`;
    if (!input.alreadyNotified.includes(key)) {
      return {
        kind: "session",
        title: "Tu sesión de hoy te espera",
        body: "Tienes una sesión HST pendiente. Entra en Misión y a por ella.",
        key,
      };
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Informe de ciclo en PDF para compartir, con los datos reales.      */
/* Se genera en el cliente, sin servidor ni librerías: un PDF de     */
/* texto válido (Helvetica, WinAnsi) construido a mano.               */
/* ------------------------------------------------------------------ */

export interface CycleReportInput {
  heroName: string;
  cycle: number;
  variantLabel: string;
  negatives: boolean;
  completed: number;
  totalSessions: number;
  xp: number;
  level: number;
  streakWeeks: number;
  tonnageKg: number;
  phase: string;
  exercises: { name: string; group: string; sets: number; rm15: number; rm10: number; rm5: number }[];
  medals: { name: string; got: boolean; earnedAt: string | null }[];
  weightLogs: { date: string; kg: number }[];
  photoCount: number;
  generatedAt: Date;
}

const fmtKg = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");

/** Líneas del informe: la misma fuente para web e iOS. */
export function cycleReportLines(input: CycleReportInput): string[] {
  const date = input.generatedAt.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const lines = [
    "HST QUEST — Informe de ciclo",
    `${input.heroName} · Ciclo ${input.cycle} · ${date}`,
    "",
    `Variante: ${input.variantLabel}${input.negatives ? " + negativas excéntricas" : ""}`,
    `Sesiones completadas: ${input.completed} de ${input.totalSessions}`,
    `Fase actual: ${input.phase === "regen" ? "regeneración" : "entrenamiento"}`,
    `Nivel ${input.level} · ${input.xp} XP · racha de ${input.streakWeeks} semanas`,
    `Tonelaje acumulado: ${fmtKg(input.tonnageKg)} kg`,
    `Fotos de progreso en el archivo: ${input.photoCount}`,
    "",
    "Ejercicios y máximos (15RM / 10RM / 5RM):",
    ...input.exercises.map(
      (e) =>
        `- ${e.name} (${e.group === "lower" ? "tren inferior" : "tren superior"}, ${e.sets} series): ` +
        `${fmtKg(e.rm15)} / ${fmtKg(e.rm10)} / ${fmtKg(e.rm5)} kg`
    ),
    "",
    `Medallas: ${input.medals.filter((m) => m.got).length} de ${input.medals.length}`,
    ...input.medals
      .filter((m) => m.got)
      .map((m) => {
        const when = m.earnedAt
          ? new Date(m.earnedAt).toLocaleDateString("es-ES", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })
          : "fecha no registrada";
        return `- ${m.name} (${when})`;
      }),
  ];
  if (input.weightLogs.length) {
    const first = input.weightLogs[0];
    const last = input.weightLogs[input.weightLogs.length - 1];
    lines.push(
      "",
      `Peso corporal: de ${fmtKg(first.kg)} kg a ${fmtKg(last.kg)} kg ` +
        `(${input.weightLogs.length} registros)`
    );
  }
  lines.push("", "Generado con HST Quest Plus. El método HST es gratis para siempre.");
  return lines;
}

/** Escapa una línea para el flujo de texto del PDF (WinAnsi). */
function pdfEscape(line: string): string {
  return line
    .replace(/[—–]/g, "-")
    .replace(/[«»]/g, '"')
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .split("")
    .map((ch) => (ch.charCodeAt(0) <= 255 ? ch : "?"))
    .join("");
}

/**
 * PDF de una o varias páginas A4 con las líneas del informe.
 * Devuelve los bytes listos para descargar o compartir.
 */
export function buildCycleReportPdf(lines: readonly string[]): Uint8Array {
  const perPage = 44;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (!pages.length) pages.push([""]);

  const objects: string[] = [];
  const pageIds: number[] = [];
  // 1: catálogo, 2: páginas, 3: fuente; luego página+contenido por hoja.
  pages.forEach((pageLines, i) => {
    const pageId = 4 + i * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    const stream =
      "BT /F1 13 Tf 56 786 Td 17 TL " +
      pageLines.map((l) => `(${pdfEscape(l)}) Tj T*`).join(" ") +
      " ET";
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
      `/Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}
