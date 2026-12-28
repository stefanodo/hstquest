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
  id: "archive" | "planner" | "photo-lab" | "stats";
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
