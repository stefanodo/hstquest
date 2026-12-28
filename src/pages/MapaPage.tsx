import { observer } from "mobx-react-lite";
import { ActivityWidget } from "../components/ActivityWidget";
import { AvatarImage } from "../components/HeroAvatar";
import { IconCheck } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/** Página Mapa (/mapa): héroe, widget Actividad y sendero de sesiones. */
export const MapaPage = observer(function MapaPage() {
  const { t } = useTranslation("app");
  const { quest, ui } = useStores();
  const state = quest.state!;
  const sess = quest.sessions;
  const blocks = quest.blocks;
  const lvl = quest.level;
  const streak = quest.streak;
  return (
      <>
        <div className="hero-head">
          <AvatarImage name={state.profile.name} size={56} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="eyebrow">{t("mapa.cycleEyebrow", { cycle: state.profile.cycle })}</p>
            <h1>{state.profile.name}</h1>
            <p className="small" style={{ margin: 0 }}>
              {t(streak === 1 ? "mapa.streakOne" : "mapa.streakOther", {
                count: streak,
                xp: state.xp,
              })}
            </p>
          </div>
          <div className="glass level-pill">
            <b className="num">{lvl.level}</b>
            <span>{t("mapa.level")}</span>
          </div>
        </div>
        <ActivityWidget state={state} />
        <RegenCard />
        {blocks.map((b, bi) => (
          <div key={bi}>
            <div className="block-head">
              <h2>{t("blocks.block", { block: bi + 1 })}</h2>
              <span className="tag">{b.neg ? t("blocks.negativesLabel") : t("blocks.repsLabel", { reps: b.reps })}</span>
            </div>
            <div className="path">
              {sess
                .filter((s) => s.block === bi)
                .map((s) => {
                  const done = !!state.progress.completed[s.idx];
                  const now = state.phase === "training" && s.idx === state.progress.current;
                  return (
                    <button
                      key={s.idx}
                      type="button"
                      className={`glass node${done ? " done" : ""}${now ? " now" : ""}${s.isBoss ? " boss" : ""}`}
                      onClick={() => ui.openSheet(s.idx)}
                    >
                      <span className="orb">{done ? <IconCheck /> : s.isBoss ? "RM" : s.step + 1}</span>
                      <span className="meta">
                        <b>{s.isBoss ? (s.neg ? t("blocks.bossNegatives") : t("blocks.boss", { reps: s.reps })) : t("blocks.sessionOf", { step: s.step + 1 })}</b>
                        <span>{t("mapa.sessionMeta", { reps: s.reps, pct: s.pct })}</span>
                      </span>
                      <span className="pct num">{s.pct}%</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </>
  );
});
export default MapaPage;
