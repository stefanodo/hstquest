import { observer } from "mobx-react-lite";
import { useNavigate } from "react-router";
import { regenStatus } from "../lib/hst";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";
import { CoachMode } from "./CoachMode";

/*
 * Tarjeta de la fase de regeneración (desacondicionamiento): cuenta
 * atrás, progreso y arranque del ciclo siguiente con +2,5/+5 kg.
 * La muestran Mapa y Misión cuando la quest está en fase regen.
 */
export const RegenCard = observer(function RegenCard() {
  const { t } = useTranslation("app");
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
      <p className="eyebrow">{t("regen.eyebrow")}</p>
      <h2>{t("regen.title")}</h2>
      <p>{t("regen.help")}</p>
      <p className="kg num">{regen.left} <small>{t("regen.daysLeft")}</small></p>
      <div className="progress" style={{ margin: "14px 0" }}>
        <i style={{ width: regen.pct + "%" }} />
      </div>
      <button type="button" className="btn" disabled={regen.left > 0} onClick={startNewCycle}>
        {regen.left > 0 ? t("regen.stillRegenerating") : t("regen.startCycle", { cycle: state.profile.cycle + 1 })}
      </button>
      <CoachMode />
      {regen.left > 0 && (
        <button
          type="button"
          className="btn ghost"
          style={{ marginTop: 10 }}
          onClick={() => {
            if (confirm(t("regen.confirmEarly", { cycle: state.profile.cycle + 1 })))
              startNewCycle();
          }}
        >
          {t("regen.finishEarly")}
        </button>
      )}
    </section>
  );
});
