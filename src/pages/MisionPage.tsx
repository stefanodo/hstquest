import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import { ActivityRings } from "../components/ActivityWidget";
import { IconGrip, IconMision } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { ShareRoutineCard } from "../components/ShareRoutine";
import { RestTimer } from "../components/RestTimer";
import { formatWeight, kgFor, modeLabel, moveExercise, orderedExercises, resolveInsertionDrop, sessionScheduleOf, type InsertionTarget, xpForSession } from "../lib/hst";
import { formatCalendarDate } from "../lib/dates";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/** Página Misión (/mision): la sesión del día con sus kilos y series. */
export const MisionPage = observer(function MisionPage() {
  const { t, i18n } = useTranslation("app");
  const { quest, ui } = useStores();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<InsertionTarget | null>(null);
  // shown: destino cuyo hueco de inserción ya apareció en pantalla.
  // Sin shown no hay drop: nunca se posiciona a ciegas.
  const dragRef = useRef<{ id: string; over: InsertionTarget | null; shown: InsertionTarget | null } | null>(null);
  const [restSignal, setRestSignal] = useState(0);
  const [restStopSignal, setRestStopSignal] = useState(0);
  const [restExerciseId, setRestExerciseId] = useState<string | null>(null);
  // Mientras el descanso cuenta, los Hecha restantes de ese
  // ejercicio quedan bloqueados; al terminar o cancelar se
  // habilita solo la siguiente serie, secuencialmente.
  const [restBlocking, setRestBlocking] = useState(false);
  // ¿Está el hueco de inserción de este destino pintado y dentro
  // de la pantalla? La caja intermedia es el margen ámbar que
  // abre .drop-before/.drop-after sobre la tarjeta destino.
  const indicatorOnScreen = (target: InsertionTarget): boolean => {
    const el = document.querySelector<HTMLElement>(`[data-exercise-card="${target.id}"]`);
    if (!el || !el.classList.contains(`drop-${target.position}`)) return false;
    const rect = el.getBoundingClientRect();
    const gap =
      target.position === "before"
        ? { top: rect.top - 64, bottom: rect.top }
        : { top: rect.bottom, bottom: rect.bottom + 80 };
    return gap.bottom > 0 && gap.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
  };
  // Marca el destino como mostrado solo tras pintarse en pantalla
  // (siguiente frame con el hueco visible). Si se suelta antes,
  // o el hueco queda fuera de pantalla, el drop no se ejecuta.
  useEffect(() => {
    if (!dragId || !over || over.id === dragId) return;
    const raf = requestAnimationFrame(() => {
      const drag = dragRef.current;
      if (!drag || drag.id !== dragId) return;
      if (drag.over?.id !== over.id || drag.over?.position !== over.position) return;
      if (indicatorOnScreen(over)) drag.shown = over;
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragId, over]);
  const state = quest.state!;
  const sess = quest.sessions;
  const current = sess[state.progress.current];
  let mision: React.ReactNode;
  if (state.phase === "regen") {
    mision = (
      <>
        <RegenCard />
        <p className="small" style={{ textAlign: "center" }}>{t("mision.regenReturn")}</p>
      </>
    );
  } else if (!current) {
    mision = (
      <section className="glass card">
        <h2>{t("mision.cycleCompleted")}</h2>
      </section>
    );
  } else {
    const schedule = sessionScheduleOf(state);
    const sessionLocked = !!schedule?.locked;
    const plannedFmt = schedule
      ? formatCalendarDate(schedule.plannedDate, i18n.language, "long")
      : "";
    const checks = state.progress.checks[current.idx] || {};
    const totalSets = state.exercises.reduce((a, e) => a + e.sets, 0);
    const doneSets = state.exercises.reduce((a, e) => a + (checks[e.id] || []).filter(Boolean).length, 0);
    const toggleSet = (exId: string, i: number) => {
      const wasDone = (checks[exId] || [])[i] === true;
      quest.toggleSet(exId, i);
      if (wasDone && restExerciseId === exId) {
        setRestExerciseId(null);
        setRestBlocking(false);
        setRestStopSignal((n) => n + 1);
      }
      // Descanso HST solo entre series del ejercicio activo:
      // arranca al completar una serie si quedan series de ese
      // ejercicio; tras la última ya no se descansa y cualquier
      // cuenta en curso se detiene.
      if (!wasDone) {
        const exercise = state.exercises.find((e) => e.id === exId);
        const doneCount = (checks[exId] || []).filter(Boolean).length + 1;
        if (exercise && doneCount >= exercise.sets) {
          setRestExerciseId(null);
          setRestBlocking(false);
          setRestStopSignal((n) => n + 1);
        } else {
          setRestExerciseId(exId);
          setRestBlocking(true);
          setRestSignal((n) => n + 1);
        }
      }
    };
    // Reset por ejercicio: estado 0, cronómetro fuera y
    // secuencial desbloqueado desde la Serie 1.
    const resetExercise = (exId: string) => {
      quest.resetExercise(exId);
      if (restExerciseId === exId) {
        setRestExerciseId(null);
        setRestBlocking(false);
        setRestStopSignal((n) => n + 1);
      }
    };
    const exercises = orderedExercises(state.exercises);
    /*
     * Reordenar en plena sesión (máquina ocupada): arrastrar desde
     * el asa con el dedo o el ratón. Al soltar, el nuevo orden se
     * guarda como orden base (vale para el día siguiente y se
     * puede volver a cambiar en el momento). Las series marcadas
     * van por id estable: no se pierde ninguna ni cambian kilos.
     */
    const dropOn = (target: InsertionTarget | null) => {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragId(null);
      setOver(null);
      if (!drag || !target) return;
      // Solo y únicamente si la caja intermedia apareció en
      // pantalla para este destino y sigue visible al soltar.
      const shown = drag.shown && indicatorOnScreen(target) ? drag.shown : null;
      const next = resolveInsertionDrop(exercises, drag.id, target, shown);
      if (!next) return;
      quest.reorderExercises(next.map((e) => e.id));
    };
    const cancelDrag = () => {
      dragRef.current = null;
      setDragId(null);
      setOver(null);
    };
    const onHandlePointerDown = (id: string) => (ev: React.PointerEvent<HTMLButtonElement>) => {
      ev.preventDefault();
      ev.currentTarget.setPointerCapture(ev.pointerId);
      dragRef.current = { id, over: null, shown: null };
      setDragId(id);
      setOver(null);
    };
    const onHandlePointerMove = (ev: React.PointerEvent<HTMLButtonElement>) => {
      if (!dragRef.current) return;
      const el = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest<HTMLElement>("[data-exercise-card]");
      const overId = el?.dataset.exerciseCard ?? null;
      if (!el || !overId) {
        // Bordes de la lista: por encima de la primera caja el
        // hueco resaltado es el inicio; por debajo de la última,
        // el final. Al soltar queda primera o última.
        const cards = [...document.querySelectorAll<HTMLElement>("[data-exercise-card]")];
        if (!cards.length) return;
        const first = cards[0].getBoundingClientRect();
        const last = cards[cards.length - 1].getBoundingClientRect();
        const edge =
          ev.clientY < first.top
            ? { id: cards[0].dataset.exerciseCard!, position: "before" as const }
            : ev.clientY > last.bottom
              ? { id: cards[cards.length - 1].dataset.exerciseCard!, position: "after" as const }
              : null;
        if (!edge) {
          if (dragRef.current.over) {
            dragRef.current.over = null;
            dragRef.current.shown = null;
            setOver(null);
          }
          return;
        }
        if (dragRef.current.over?.id !== edge.id || dragRef.current.over?.position !== edge.position) {
          dragRef.current.over = edge;
          dragRef.current.shown = null;
          setOver(edge);
        }
        return;
      }
      // Hueco entre cajas: la mitad superior de la tarjeta
      // destino abre el hueco antes de ella; la inferior, después.
      if (overId === dragRef.current.id) {
        // Sobre la propia caja no aparece caja intermedia: sin
        // indicador no hay destino válido.
        if (dragRef.current.over) {
          dragRef.current.over = null;
          dragRef.current.shown = null;
          setOver(null);
        }
        return;
      }
      const rect = el.getBoundingClientRect();
      const position = ev.clientY < rect.top + rect.height / 2 ? "before" : "after";
      const next = { id: overId, position } as const;
      if (dragRef.current.over?.id !== next.id || dragRef.current.over?.position !== next.position) {
        dragRef.current.over = next;
        dragRef.current.shown = null;
        setOver(next);
      }
    };
    const onHandlePointerUp = () => dropOn(dragRef.current?.over ?? null);
    const onHandleKeyDown = (id: string) => (ev: React.KeyboardEvent) => {
      if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
      ev.preventDefault();
      quest.reorderExercises(
        moveExercise(exercises, id, ev.key === "ArrowUp" ? -1 : 1).map((e) => e.id)
      );
    };
    const complete = () => {
      const result = quest.completeCurrentSession();
      if (!result) return;
      ui.showCelebrate({
        xp: result.xp,
        photo: { cycle: state.profile.cycle, block: current.block, session: current.idx },
        title: result.isBoss ? t("mision.bossDefeated") : t("mision.missionCompleted"),
        msg: result.isLast
          ? t("mision.cycleFinished", { days: state.profile.decond })
          : result.isBoss
            ? t("mision.bossReached", { reps: current.reps })
            : t("mision.ladderUp"),
      });
    };
    mision = (
      <>
        <p className="eyebrow">{t("mision.eyebrow", { block: current.block + 1 })} · {modeLabel(state.profile.boostPercent)}</p>
        <h1>{current.isBoss ? (current.neg ? t("blocks.bossNegatives") : t("blocks.boss", { reps: current.reps })) : t("blocks.session", { step: current.step + 1 })}</h1>
        <p>
          {t("mision.repsPerSetPrefix", { reps: current.reps })}{" "}
          <b className="num">{current.pct}%</b> {t("mision.repsPerSetSuffix", { reps: current.reps })}
          {current.neg ? t("mision.negativesSuffix") : ""}
        </p>
        <div className="progress" style={{ margin: "4px 0 18px" }}>
          <i style={{ width: (totalSets ? (doneSets / totalSets) * 100 : 0) + "%" }} />
        </div>
        {(sessionLocked || schedule?.overdue) && (
          <section className="glass card" aria-live="polite">
            <p className="eyebrow">{t(sessionLocked ? "mision.lockedTitle" : "mision.overdueTitle", { date: plannedFmt })}</p>
            <p className="small" style={{ margin: 0 }}>
              {t(sessionLocked ? "mision.lockedHelp" : "mision.overdueHelp", { date: plannedFmt })}
            </p>
          </section>
        )}
        {/* Anillos de Actividad en tiempo real: cada «Hecha» los
            mueve al instante, sin esperar a completar la sesión. */}
        <section className="glass card">
          <p className="eyebrow">{t("activity.title")}</p>
          <ActivityRings state={state} compact />
        </section>
        {exercises.map((e) => {
          const c = checks[e.id] || [];
          return (
            <div key={e.id} style={{display:"contents"}}>
              {restExerciseId === e.id && (
                <RestTimer key={`rest-${e.id}-${restSignal}`} startSignal={restSignal} stopSignal={restStopSignal} onRunningChange={setRestBlocking} />
              )}
            <section
              key={e.id}
              data-exercise-card={e.id}
              className={`glass card exercise-card${dragId === e.id ? " dragging" : ""}${over?.id === e.id && dragId && dragId !== e.id ? ` drop-${over.position}` : ""}`}
            >
              <div className="exercise-card-main">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div>
                    <h3>{e.name}</h3>
                    <p className="small" style={{ margin: 0 }}>
                      {e.group === "upper" ? t("mision.upperBody") : t("mision.lowerBody")} ·{" "}
                      {t(e.sets > 1 ? "mision.setsOther" : "mision.setsOne", {
                        count: e.sets,
                        reps: current.reps,
                      })}
                    </p>
                  </div>
                  <div className="kg num">{formatWeight(kgFor(e, current), ui.weightUnit, i18n.language)} <small>{ui.weightUnit}</small></div>
                </div>
                <div className="sets">
                  {Array.from({ length: e.sets }, (_, i) => {
                    const firstPending = Array.from({ length: e.sets }, (_, j) => c[j] === true).findIndex((done) => !done);
                    // Secuencial en ambos sentidos: marcar solo la
                    // primera pendiente; deshacer solo la última
                    // marcada (3→2→1). Una Hecha con otra posterior
                    // marcada sigue viéndose Hecha pero bloqueada;
                    // deshacer todas es «Reiniciar ejercicio».
                    const laterDone = c.slice(i + 1, e.sets).some(Boolean);
                    const locked = sessionLocked || (c[i]
                      ? laterDone
                      : i !== (firstPending === -1 ? e.sets : firstPending) ||
                        (restBlocking && restExerciseId === e.id));
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={locked}
                        aria-disabled={locked}
                        className={`set${c[i] ? " on" : ""}${locked ? " locked" : ""}`}
                        onClick={() => toggleSet(e.id, i)}
                      >
                        {c[i] ? t("mision.done") : t("mision.set", { number: i + 1 })}
                      </button>
                    );
                  })}
                </div>
                {c.some(Boolean) && (
                  <button
                    type="button"
                    disabled={sessionLocked}
                    className="chip reset-exercise"
                    aria-label={t("mision.resetExerciseAria", { name: e.name })}
                    onClick={() => resetExercise(e.id)}
                  >
                    {t("mision.resetExercise")}
                  </button>
                )}
              </div>
              {/* Solo las tres rayas agarran: el resto de la
                  sección derecha deja pasar el scroll normal. */}
              <div className="drag-zone">
                <button
                  type="button"
                  className="drag-handle"
                  aria-label={t("mision.dragAria", { name: e.name })}
                  onPointerDown={onHandlePointerDown(e.id)}
                  onPointerMove={onHandlePointerMove}
                  onPointerUp={onHandlePointerUp}
                  onPointerCancel={cancelDrag}
                  onKeyDown={onHandleKeyDown(e.id)}
                >
                  <IconGrip />
                </button>
              </div>
            </section>
            </div>
          );
        })}
        <p className="tiny" style={{ textAlign: "center" }}>{t("mision.reorderHint")}</p>
        <ShareRoutineCard />
        <button type="button" className="btn" disabled={sessionLocked || doneSets < totalSets} onClick={complete}>
          <IconMision /> {current.isBoss ? t("mision.defeatBoss") : t("mision.completeMission")} · +{xpForSession(current)} XP
        </button>
        <p className="tiny" style={{ textAlign: "center", marginTop: 12 }}>
          {t("mision.markSetsNote")}
        </p>
      </>
    );
  }
  return <div className="fade-in">{mision}</div>;
});
export default MisionPage;
