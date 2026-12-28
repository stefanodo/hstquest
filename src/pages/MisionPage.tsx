import { observer } from "mobx-react-lite";
import { ActivityRings } from "../components/ActivityWidget";
import { IconMision } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { fmt, kgFor, xpForSession } from "../lib/hst";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/** Página Misión (/mision): la sesión del día con sus kilos y series. */
export const MisionPage = observer(function MisionPage() {
  const { t, i18n } = useTranslation("app");
  const { quest, ui } = useStores();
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
        <p className="eyebrow">{t("mision.eyebrow", { block: current.block + 1 })}</p>
        <h1>{current.isBoss ? (current.neg ? t("blocks.bossNegatives") : t("blocks.boss", { reps: current.reps })) : t("blocks.session", { step: current.step + 1 })}</h1>
        <p>
          {t("mision.repsPerSetPrefix", { reps: current.reps })}{" "}
          <b className="num">{current.pct}%</b> {t("mision.repsPerSetSuffix", { reps: current.reps })}
          {current.neg ? t("mision.negativesSuffix") : ""}
        </p>
        <div className="progress" style={{ margin: "4px 0 18px" }}>
          <i style={{ width: (totalSets ? (doneSets / totalSets) * 100 : 0) + "%" }} />
        </div>
        {/* Anillos de Actividad en tiempo real: cada «Hecha» los
            mueve al instante, sin esperar a completar la sesión. */}
        <section className="glass card">
          <p className="eyebrow">{t("activity.title")}</p>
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
                    {e.group === "upper" ? t("mision.upperBody") : t("mision.lowerBody")} ·{" "}
                    {t(e.sets > 1 ? "mision.setsOther" : "mision.setsOne", {
                      count: e.sets,
                      reps: current.reps,
                    })}
                  </p>
                </div>
                <div className="kg num">{fmt(kgFor(e, current)).replace(",", i18n.language?.startsWith("en") ? "." : ",")} <small>kg</small></div>
              </div>
              <div className="sets">
                {Array.from({ length: e.sets }, (_, i) => (
                  <button key={i} type="button" className={`set${c[i] ? " on" : ""}`} onClick={() => toggleSet(e.id, i)}>
                    {c[i] ? t("mision.done") : t("mision.set", { number: i + 1 })}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        <button type="button" className="btn" disabled={doneSets < totalSets} onClick={complete}>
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
