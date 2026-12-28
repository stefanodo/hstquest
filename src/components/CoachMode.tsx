import { useMemo, useState } from "react";
import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router";
import {
  coachEditedExercises,
  coachProposal,
  isPlusMember,
} from "../lib/freemium";
import { fmt, sessionsOf } from "../lib/hst";
import { useStores } from "../stores/context";
import { useToast } from "./Toasts";

/*
 * Modo entrenador Plus, en la tarjeta de regeneración: al cerrar el
 * ciclo propone los kilos del siguiente según cómo se cerró el
 * anterior (perfecto: subida clásica; sólido: media subida; flojo:
 * repetir máximos). La propuesta se enseña editable y solo se
 * aplica si el usuario la confirma. Sin Plus no se ve nada: el
 * arranque gratuito de siempre no cambia.
 */
export const CoachMode = observer(function CoachMode() {
  const { quest, ui } = useStores();
  const navigate = useNavigate();
  const toast = useToast();
  const state = quest.state;

  const proposal = useMemo(() => {
    if (!state) return null;
    const sessions = sessionsOf(state.profile);
    const bosses = sessions.filter((s) => s.isBoss);
    return coachProposal({
      exercises: state.exercises,
      completed: Object.keys(state.progress.completed).length,
      totalSessions: sessions.length,
      bossesCompleted: bosses.filter((s) => state.progress.completed[s.idx]).length,
      totalBosses: bosses.length,
    });
  }, [state]);

  const [edited, setEdited] = useState<Record<
    string,
    { rm15: string; rm10: string; rm5: string }
  > | null>(null);

  if (!state || !proposal || !isPlusMember(ui.freemiumMode)) return null;

  const draft =
    edited ??
    Object.fromEntries(
      proposal.lines.map((line) => [
        line.id,
        {
          rm15: fmt(line.proposed.rm15),
          rm10: fmt(line.proposed.rm10),
          rm5: fmt(line.proposed.rm5),
        },
      ])
    );

  const setValue = (id: string, key: "rm15" | "rm10" | "rm5", value: string) =>
    setEdited({ ...draft, [id]: { ...draft[id], [key]: value } });

  const apply = () => {
    const exercises = coachEditedExercises(proposal, draft);
    if (!exercises) {
      toast("err", "Revisa los kilos: cada máximo debe ser mayor que 0.");
      return;
    }
    quest.startNextCycle(exercises);
    navigate("/mapa");
  };

  return (
    <div className="coach-mode">
      <p className="eyebrow">Modo entrenador · Plus</p>
      <h3>Propuesta para el ciclo {state.profile.cycle + 1}</h3>
      <p className="small">{proposal.reason}</p>
      <p className="small">
        Edita cualquier kilo antes de aplicar: nada se aplica sin tu
        confirmación, y el arranque clásico de arriba sigue disponible.
      </p>
      {proposal.lines.map((line) => (
        <div key={line.id} className="coach-line">
          <div className="coach-line-head">
            <strong>{line.name}</strong>
            <span className="small">
              {line.group === "lower" ? "Tren inferior" : "Tren superior"} ·{" "}
              {line.delta > 0 ? `+${fmt(line.delta)} kg` : "sin subida"}
            </span>
          </div>
          <div className="coach-fields">
            {(["rm15", "rm10", "rm5"] as const).map((key) => (
              <label key={key} className="coach-field">
                <span>
                  {key === "rm15" ? "15RM" : key === "rm10" ? "10RM" : "5RM"} · antes{" "}
                  {fmt(line.current[key])}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`${line.name} ${key}`}
                  value={draft[line.id][key]}
                  onChange={(e) => setValue(line.id, key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className="btn" onClick={apply}>
        Aplicar propuesta y empezar el ciclo {state.profile.cycle + 1}
      </button>
      <button
        type="button"
        className="btn ghost"
        style={{ marginTop: 10 }}
        onClick={() => setEdited(null)}
      >
        Restablecer la propuesta
      </button>
    </div>
  );
});
