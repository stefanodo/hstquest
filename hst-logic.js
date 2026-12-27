/*
 * HST Quest — lógica pura del método HST (Hypertrophy-Specific Training).
 *
 * Este módulo no toca el DOM ni localStorage: solo calcula. La interfaz
 * (index.html) lo carga como script clásico y usa window.HSTLogic; los
 * tests lo importan en Node con require(). Patrón UMD, sin dependencias.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.HSTLogic = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Escalera de carga de cada bloque: 6 sesiones del 70% al 100% del RM. */
  var LADDER = [70, 76, 82, 88, 94, 100];
  var SESSIONS_PER_BLOCK = 6;
  var DECOND_MIN = 9;
  var DECOND_MAX = 14;
  var DECOND_DEFAULT = 12;
  var XP_SESSION = 100;
  var XP_BOSS = 250;
  var BUMP_UPPER = 2.5;
  var BUMP_LOWER = 5;

  /* Redondeo a discos de 0,5 kg. */
  function roundKg(n) {
    return Math.round(n * 2) / 2;
  }

  /* Formato español con coma decimal: 62.5 -> "62,5". */
  function fmt(n) {
    return (Math.round(n * 10) / 10).toString().replace(".", ",");
  }

  /*
   * Bloques del ciclo según la variante del perfil:
   *  - "full":  15 / 10 / 5 repeticiones (18 sesiones).
   *  - "short": 10 / 5 repeticiones (12 sesiones).
   * Con negativas se añade un bloque excéntrico final de 5 repeticiones.
   */
  function blocksOf(profile) {
    var reps = profile && profile.variant === "short" ? [10, 5] : [15, 10, 5];
    var out = reps.map(function (r) {
      return { reps: r, label: r + " repeticiones", boss: "Jefe " + r + "RM", neg: false };
    });
    if (profile && profile.negatives) {
      out.push({ reps: 5, label: "Negativas excéntricas", boss: "Jefe Negativas", neg: true });
    }
    return out;
  }

  /*
   * Todas las sesiones del ciclo en orden. Cada bloque aporta 6 sesiones;
   * la sexta es el jefe RM (100% del máximo del bloque).
   */
  function sessionsOf(profile) {
    var out = [];
    blocksOf(profile).forEach(function (block, blockIndex) {
      for (var step = 0; step < SESSIONS_PER_BLOCK; step++) {
        out.push({
          idx: out.length,
          block: blockIndex,
          reps: block.reps,
          label: block.label,
          boss: block.boss,
          neg: block.neg,
          step: step,
          pct: LADDER[step],
          isBoss: step === SESSIONS_PER_BLOCK - 1
        });
      }
    });
    return out;
  }

  /* Máximo (RM) del ejercicio para el bloque de repeticiones dado. */
  function rmOf(exercise, reps) {
    return reps === 15 ? exercise.rm15 : reps === 10 ? exercise.rm10 : exercise.rm5;
  }

  /* Kilos de un ejercicio en una sesión: % del RM redondeado a 0,5 kg. */
  function kgFor(exercise, session) {
    return roundKg((rmOf(exercise, session.reps) * session.pct) / 100);
  }

  /* XP de una sesión: el jefe RM vale más que una sesión normal. */
  function xpForSession(session) {
    return session && session.isBoss ? XP_BOSS : XP_SESSION;
  }

  /*
   * Nivel a partir del XP total. El primer nivel pide 300 XP y cada
   * siguiente un 35% más que el anterior.
   */
  function levelOf(xp) {
    var level = 1;
    var need = 300;
    var acc = 0;
    while (xp >= acc + need) {
      acc += need;
      level++;
      need = Math.round(need * 1.35);
    }
    return {
      level: level,
      into: xp - acc,
      need: need,
      pct: Math.min(100, ((xp - acc) / need) * 100)
    };
  }

  /* Lunes de la semana de una fecha, en formato YYYY-MM-DD local. */
  function weekKey(date) {
    var x = new Date(date);
    var day = (x.getDay() + 6) % 7; // 0 = lunes
    x.setDate(x.getDate() - day);
    var month = String(x.getMonth() + 1).padStart(2, "0");
    var dayOfMonth = String(x.getDate()).padStart(2, "0");
    return x.getFullYear() + "-" + month + "-" + dayOfMonth;
  }

  /*
   * Racha de semanas seguidas con al menos una sesión completada,
   * contando desde la semana actual (o la pasada si esta aún no
   * tiene sesiones, para no romper la racha un lunes por la mañana).
   * `completed` es el mapa idx -> {date, xp} del progreso.
   */
  function streakWeeksFrom(completed, now) {
    var weeks = new Set(
      Object.values(completed || {}).map(function (c) {
        return weekKey(c.date);
      })
    );
    var n = 0;
    var d = new Date(now || Date.now());
    if (!weeks.has(weekKey(d))) d.setDate(d.getDate() - 7);
    while (weeks.has(weekKey(d))) {
      n++;
      d.setDate(d.getDate() - 7);
    }
    return n;
  }

  /* Días de desacondicionamiento dentro del rango del método: 9–14. */
  function clampDecond(days) {
    var n = Math.round(Number(days));
    if (!Number.isFinite(n)) return DECOND_DEFAULT;
    return Math.min(DECOND_MAX, Math.max(DECOND_MIN, n));
  }

  /*
   * Estado de la fase de regeneración: días restantes y % transcurrido.
   * `now` es inyectable para poder testear sin depender del reloj.
   */
  function regenStatus(regenStart, totalDays, now) {
    var total = clampDecond(totalDays);
    var start = new Date(regenStart).getTime();
    var end = start + total * 864e5;
    var at = now == null ? Date.now() : new Date(now).getTime();
    var left = Math.max(0, Math.min(total, Math.ceil((end - at) / 864e5)));
    var pct = Math.min(100, Math.max(0, (1 - (end - at) / (total * 864e5)) * 100));
    return { total: total, left: left, pct: pct, done: left === 0 };
  }

  /*
   * Máximos del ciclo siguiente: +2,5 kg en tren superior y +5 kg en
   * tren inferior. Un máximo a 0 es un ejercicio a peso corporal y no
   * sube. No muta el ejercicio original.
   */
  function bumpExercise(exercise) {
    var up = exercise.group === "upper" ? BUMP_UPPER : BUMP_LOWER;
    function bump(rm) {
      return rm > 0 ? rm + up : rm;
    }
    return Object.assign({}, exercise, {
      rm15: bump(exercise.rm15),
      rm10: bump(exercise.rm10),
      rm5: bump(exercise.rm5)
    });
  }

  function nextCycleExercises(exercises) {
    return (exercises || []).map(bumpExercise);
  }

  /*
   * Valida y normaliza los ejercicios del borrador de configuración:
   * descarta los que no tienen nombre o algún máximo sin rellenar y
   * convierte los kilos a número. `makeId` genera ids para los nuevos.
   */
  function normalizeExercises(draftExercises, makeId) {
    return (draftExercises || [])
      .filter(function (e) {
        return e.name && e.name.trim() && +e.rm15 > 0 && +e.rm10 > 0 && +e.rm5 > 0;
      })
      .map(function (e) {
        return {
          id: e.id || (makeId ? makeId() : undefined),
          name: e.name.trim(),
          group: e.group,
          sets: +e.sets || 2,
          rm15: +e.rm15,
          rm10: +e.rm10,
          rm5: +e.rm5
        };
      });
  }

  /*
   * Medallas del héroe a partir del estado del ciclo. `completed` es el
   * mapa idx -> {date, xp}; `streak` las semanas seguidas entrenando.
   */
  function medalsFor(profile, completed, streak) {
    var sessions = sessionsOf(profile);
    var done = Object.keys(completed || {}).length;
    var bosses = sessions.filter(function (s) {
      return s.isBoss && completed && completed[s.idx];
    }).length;
    return [
      { name: "Primera misión", desc: "Completa tu primera sesión", got: done >= 1 },
      { name: "Cazajefes", desc: "Derrota a tu primer jefe RM", got: bosses >= 1 },
      {
        name: "Escalera perfecta",
        desc: "Completa un bloque entero de 6 sesiones",
        got: blocksOf(profile).some(function (block, blockIndex) {
          return sessions
            .filter(function (s) {
              return s.block === blockIndex;
            })
            .every(function (s) {
              return completed && completed[s.idx];
            });
        })
      },
      { name: "En racha", desc: "Entrena 3 semanas seguidas", got: streak >= 3 },
      { name: "Ciclo completo", desc: "Termina todas las sesiones del ciclo", got: done >= sessions.length },
      {
        name: "Renacido",
        desc: "Empieza un segundo ciclo tras regenerar",
        got: !!profile && profile.cycle >= 2
      }
    ];
  }

  return {
    LADDER: LADDER,
    SESSIONS_PER_BLOCK: SESSIONS_PER_BLOCK,
    DECOND_MIN: DECOND_MIN,
    DECOND_MAX: DECOND_MAX,
    XP_SESSION: XP_SESSION,
    XP_BOSS: XP_BOSS,
    BUMP_UPPER: BUMP_UPPER,
    BUMP_LOWER: BUMP_LOWER,
    roundKg: roundKg,
    fmt: fmt,
    blocksOf: blocksOf,
    sessionsOf: sessionsOf,
    rmOf: rmOf,
    kgFor: kgFor,
    xpForSession: xpForSession,
    levelOf: levelOf,
    weekKey: weekKey,
    streakWeeksFrom: streakWeeksFrom,
    clampDecond: clampDecond,
    regenStatus: regenStatus,
    bumpExercise: bumpExercise,
    nextCycleExercises: nextCycleExercises,
    normalizeExercises: normalizeExercises,
    medalsFor: medalsFor
  };
});
