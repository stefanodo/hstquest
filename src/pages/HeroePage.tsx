import { observer } from "mobx-react-lite";
import { useState } from "react";
import { LineChart } from "../components/ActivityWidget";
import { HeroAvatar } from "../components/HeroAvatar";
import { ProgressPhotosSection } from "../components/ProgressPhotos";
import { IconMedal } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { fmt } from "../lib/hst";
import { useStores } from "../stores/context";

/** Página Héroe (/heroe): nivel, estadísticas, medallas y peso corporal. */
export const HeroePage = observer(function HeroePage() {
  const { quest } = useStores();
  const toast = useToast();
  const state = quest.state!;
  const lvl = quest.level;
  const streak = quest.streak;
  const completedCount = quest.completedCount;
  const medals = quest.medals;
  /* Peso tecleado: estado local efímero, se queda en useState. */
  const [weight, setWeight] = useState("");
  const addWeight = () => {
    const v = parseFloat(weight.replace(",", "."));
    if (!(v > 0)) return toast("err", "Escribe tu peso en kilos, por ejemplo 78,5.");
    quest.addWeight(v);
    toast("ok", `Peso registrado: ${fmt(v)} kg.`);
    setWeight("");
  };
  const exportCsv = () => {
    const txt = "fecha,peso_kg\n" + state.weightLogs.map((w) => w.date.slice(0, 10) + "," + w.kg).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" }));
    a.download = "hst-quest-peso.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("ok", "Historial de peso exportado en CSV.");
  };

  return (

      <>
        <p className="eyebrow">Héroe</p>
        <h1>{state.profile.name}</h1>
        <HeroAvatar name={state.profile.name} />
        <section className="glass card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2>Nivel {lvl.level}</h2>
            <span className="small num">{lvl.into} / {lvl.need} XP</span>
          </div>
          <div className="progress" style={{ marginTop: 10 }}>
            <i style={{ width: lvl.pct + "%" }} />
          </div>
        </section>
        <div className="stat-grid" style={{ marginBottom: 16 }}>
          <div className="glass stat"><b className="num">{completedCount}</b><span>Sesiones</span></div>
          <div className="glass stat"><b className="num">{streak}</b><span>Semanas racha</span></div>
          <div className="glass stat"><b className="num">{state.profile.cycle}</b><span>Ciclo</span></div>
        </div>
        <div className="block-head">
          <h2>Medallas</h2>
          <span className="tag">{medals.filter((m) => m.got).length} / {medals.length}</span>
        </div>
        <div className="medals">
          {medals.map((m) => (
            <div key={m.name} className={`glass medal${m.got ? " got" : ""}`}>
              <div className="disc"><IconMedal /></div>
              <b>{m.name}</b>
              <span>{m.desc}</span>
            </div>
          ))}
        </div>
        <ProgressPhotosSection
          cycle={state.profile.cycle}
          cycleFinished={
            state.phase === "regen" || completedCount >= quest.sessions.length
          }
        />
        <div className="block-head">
          <h2>Peso corporal</h2>
          <span className="tag">Manual</span>
        </div>
        <section className="glass card">
          <LineChart vals={state.weightLogs.map((w) => w.kg)} unit="kg" />
          <div className="row" style={{ marginTop: 14 }}>
            <input
              type="text"
              inputMode="decimal"
              value={weight}
              placeholder="78,5"
              aria-label="Peso en kilos"
              onChange={(e) => setWeight(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addWeight()}
            />
            <button type="button" className="btn" style={{ flex: "0 0 42%" }} onClick={addWeight}>Registrar</button>
          </div>
          {state.weightLogs.length > 0 && (
            <>
              <div style={{ marginTop: 10 }}>
                {[...state.weightLogs].reverse().slice(0, 8).map((w, i) => (
                  <div key={i} className="wlog">
                    <span className="num">{fmt(w.kg)} kg</span>
                    <span className="small">
                      {new Date(w.date).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>
                ))}
              </div>
              <button type="button" className="btn ghost" style={{ marginTop: 14 }} onClick={exportCsv}>
                Exportar historial CSV
              </button>
            </>
          )}
          <p className="tiny" style={{ marginTop: 12 }}>
            Apple Health no se puede leer desde la web; la conexión con Health llegará con la versión nativa para App Store.
          </p>
        </section>
      </>
    );
});
export default HeroePage;
