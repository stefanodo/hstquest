import { observer } from "mobx-react-lite";
import { ActivityRings } from "../components/ActivityWidget";
import { IconMision } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { fmt, kgFor, xpForSession } from "../lib/hst";
import { useStores } from "../stores/context";

/** Página Misión (/mision): la sesión del día con sus kilos y series. */
export const MisionPage = observer(function MisionPage() {
  const { quest, ui } = useStores();
  const state = quest.state!;
  const sess = quest.sessions;
  const current = sess[state.progress.current];
  let mision: React.ReactNode;
  if (state.phase === "regen") {
    mision = (
      <>
        <RegenCard />
        <p className="small" style={{ textAlign: "center" }}>La misión vuelve cuando acabe la regeneración.</p>
      </>
    );
  } else if (!current) {
    mision = (
      <section className="glass card">
        <h2>Ciclo completado</h2>
      </section>
    );
  } else {
    const checks = state.progress.checks[current.idx] || {};
    const totalSets = state.exercises.reduce((a, e) => a + e.sets, 0);
    const doneSets = state.exercises.reduce((a, e) => a + (checks[e.id] || []).filter(Boolean).length, 0);
    const toggleSet = (exId: string, i: number) => quest.toggleSet(exId, i);
    const complete = () => {
      const result = quest.completeCurrentSession();
      if (!result) return;
      ui.showCelebrate({
        xp: result.xp,
        photo: { cycle: state.profile.cycle, block: current.block, session: current.idx },
        title: result.isBoss ? "Jefe derrotado" : "Misión completada",
        msg: result.isLast
          ? `Ciclo terminado. Empieza la regeneración: ${state.profile.decond} días de descanso total.`
          : result.isBoss
            ? `Has llegado a tu ${current.reps}RM. El siguiente bloque sube la apuesta.`
            : "La escalera sube: la próxima sesión carga un escalón más.",
      });
    };
    mision = (
      <>
        <p className="eyebrow">Misión del día · Bloque {current.block + 1}</p>
        <h1>{current.isBoss ? current.boss : `Sesión ${current.step + 1}`}</h1>
        <p>
          {current.reps} repeticiones por serie · escalera al <b className="num">{current.pct}%</b> de tu{" "}
          {current.reps}RM{current.neg ? " · solo fase excéntrica, baja lento" : ""}
        </p>
        <div className="progress" style={{ margin: "4px 0 18px" }}>
          <i style={{ width: (totalSets ? (doneSets / totalSets) * 100 : 0) + "%" }} />
        </div>
        {/* Anillos de Actividad en tiempo real: cada «Hecha» los
            mueve al instante, sin esperar a completar la sesión. */}
        <section className="glass card">
          <p className="eyebrow">Actividad</p>
          <ActivityRings state={state} compact />
        </section>
        {state.exercises.map((e) => {
          const c = checks[e.id] || [];
          return (
            <section key={e.id} className="glass card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <h3>{e.name}</h3>
                  <p className="small" style={{ margin: 0 }}>
                    {e.group === "upper" ? "Tren superior" : "Tren inferior"} · {e.sets} serie{e.sets > 1 ? "s" : ""} × {current.reps}
                  </p>
                </div>
                <div className="kg num">{fmt(kgFor(e, current))} <small>kg</small></div>
              </div>
              <div className="sets">
                {Array.from({ length: e.sets }, (_, i) => (
                  <button key={i} type="button" className={`set${c[i] ? " on" : ""}`} onClick={() => toggleSet(e.id, i)}>
                    {c[i] ? "Hecha" : `Serie ${i + 1}`}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        <button type="button" className="btn" disabled={doneSets < totalSets} onClick={complete}>
          <IconMision /> {current.isBoss ? "Derrotar al jefe" : "Completar misión"} · +{xpForSession(current)} XP
        </button>
        <p className="tiny" style={{ textAlign: "center", marginTop: 12 }}>
          Marca cada serie al terminarla; se guarda en tu cuenta aunque cierres la app.
        </p>
      </>
    );
  }
  return <div className="fade-in">{mision}</div>;
});
export default MisionPage;
