import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router";
import { regenStatus } from "../lib/hst";
import { useStores } from "../stores/context";
import { CoachMode } from "./CoachMode";

/*
 * Tarjeta de la fase de regeneración (desacondicionamiento): cuenta
 * atrás, progreso y arranque del ciclo siguiente con +2,5/+5 kg.
 * La muestran Mapa y Misión cuando la quest está en fase regen.
 */
export const RegenCard = observer(function RegenCard() {
  const { quest } = useStores();
  const navigate = useNavigate();
  const state = quest.state;
  if (!state) return null;
  const startNewCycle = () => {
    quest.startNextCycle();
    navigate("/mapa");
  };
  const regen = state.phase === "regen" && state.regenStart ? regenStatus(state.regenStart, state.profile.decond) : null;
  if (!regen) return null;
  return (
    <section className="glass card">
      <p className="eyebrow">Fase de regeneración</p>
      <h2>Desacondicionamiento</h2>
      <p>
        Descanso total: sin pesas. El músculo pierde resistencia al daño y vuelve sensible a cargas
        menores. Al reiniciar, +2,5 kg en tren superior y +5 kg en tren inferior.
      </p>
      <p className="kg num">{regen.left} <small>días restantes</small></p>
      <div className="progress" style={{ margin: "14px 0" }}>
        <i style={{ width: regen.pct + "%" }} />
      </div>
      <button type="button" className="btn" disabled={regen.left > 0} onClick={startNewCycle}>
        {regen.left > 0 ? "Aún regenerando…" : `Empezar el ciclo ${state.profile.cycle + 1}`}
      </button>
      <CoachMode />
      {regen.left > 0 && (
        <button
          type="button"
          className="btn ghost"
          style={{ marginTop: 10 }}
          onClick={() => {
            if (confirm(`¿Terminar la regeneración antes de tiempo y empezar el ciclo ${state.profile.cycle + 1} con +2,5/+5 kg?`))
              startNewCycle();
          }}
        >
          Terminar la regeneración antes
        </button>
      )}
    </section>
  );
});
