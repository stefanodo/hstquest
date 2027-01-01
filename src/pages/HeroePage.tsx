import { observer } from "mobx-react-lite";
import { useState } from "react";
import { LineChart } from "../components/ActivityWidget";
import { HeroAvatar } from "../components/HeroAvatar";
import { ProgressPhotosSection } from "../components/ProgressPhotos";
import { MedalsGrid } from "../components/Medals";
import { useToast } from "../components/Toasts";
import { formatWeight, formatWeightInput, kgToUnit, parseWeightInput } from "../lib/hst";
import { formatCalendarDate } from "../lib/dates";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/** Página Héroe (/heroe): nivel, estadísticas, medallas y peso corporal. */
export const HeroePage = observer(function HeroePage() {
  const { t, i18n } = useTranslation("app");
  const { t: tc } = useTranslation("common");
  const { quest, ui } = useStores();
  const toast = useToast();
  const state = quest.state!;
  const lvl = quest.level;
  const streak = quest.streak;
  const completedCount = quest.completedCount;
  const medals = quest.medals;
  /* Peso tecleado: estado local efímero, se queda en useState. */
  const [weight, setWeight] = useState("");
  const addWeight = () => {
    const v = parseWeightInput(weight, ui.weightUnit);
    if (!(v > 0))
      return toast("err", t("heroe.weightExampleError", {
        unit: ui.weightUnit,
        example: formatWeightInput(78.5, ui.weightUnit, i18n.language),
      }));
    quest.addWeight(v);
    toast("ok", t("heroe.weightSaved", { weight: formatWeight(v, ui.weightUnit, i18n.language), unit: ui.weightUnit }));
    setWeight("");
  };
  const exportCsv = () => {
    const txt = t("heroe.csvHeader") + "\n" + state.weightLogs.map((w) => w.date.slice(0, 10) + "," + w.kg).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" }));
    a.download = "hst-quest-peso.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("ok", t("heroe.csvExported"));
  };

  return (

      <>
        <p className="eyebrow">{tc("nav.heroe")}</p>
        <h1>{state.profile.name}</h1>
        <HeroAvatar name={state.profile.name} />
        <section className="glass card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2>{t("heroe.level", { level: lvl.level })}</h2>
            <span className="small num">{lvl.into} / {lvl.need} XP</span>
          </div>
          <div className="progress" style={{ marginTop: 10 }}>
            <i style={{ width: lvl.pct + "%" }} />
          </div>
        </section>
        <div className="stat-grid" style={{ marginBottom: 16 }}>
          <div className="glass stat"><b className="num">{completedCount}</b><span>{t("heroe.sessions")}</span></div>
          <div className="glass stat"><b className="num">{streak}</b><span>{t("heroe.streakWeeks")}</span></div>
          <div className="glass stat"><b className="num">{state.profile.cycle}</b><span>{t("heroe.cycle")}</span></div>
        </div>
        <div className="block-head">
          <h2>{t("heroe.medals")}</h2>
          <span className="tag">{medals.filter((m) => m.got).length} / {medals.length}</span>
        </div>
        <MedalsGrid medals={medals} />
        <ProgressPhotosSection />
        <div className="block-head">
          <h2>{t("heroe.bodyWeight")}</h2>
          <span className="tag">{t("heroe.manual")}</span>
        </div>
        <section className="glass card">
          <LineChart vals={state.weightLogs.map((w) => kgToUnit(w.kg, ui.weightUnit))} unit={ui.weightUnit} />
          <div className="row" style={{ marginTop: 14 }}>
            <input
              type="text"
              inputMode="decimal"
              value={weight}
              placeholder={formatWeightInput(78.5, ui.weightUnit, i18n.language)}
              aria-label={t("heroe.weightAria", { unit: ui.weightUnit })}
              onChange={(e) => setWeight(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addWeight()}
            />
            <button type="button" className="btn" style={{ flex: "0 0 42%" }} onClick={addWeight}>{t("heroe.register")}</button>
          </div>
          {state.weightLogs.length > 0 && (
            <>
              <div style={{ marginTop: 10 }}>
                {[...state.weightLogs].reverse().slice(0, 8).map((w, i) => (
                  <div key={i} className="wlog">
                    <span className="num">{formatWeight(w.kg, ui.weightUnit, i18n.language)} {ui.weightUnit}</span>
                    <span className="small">
                      {formatCalendarDate(w.date, i18n.language, "dayMonthYear")}
                    </span>
                  </div>
                ))}
              </div>
              <button type="button" className="btn ghost" style={{ marginTop: 14 }} onClick={exportCsv}>
                {t("heroe.exportCsv")}
              </button>
            </>
          )}
          <p className="tiny" style={{ marginTop: 12 }}>
            {t("heroe.healthNote")}
          </p>
        </section>
      </>
    );
});
export default HeroePage;
