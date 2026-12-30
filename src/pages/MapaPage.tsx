import { observer } from "mobx-react-lite";
import { ActivityWidget } from "../components/ActivityWidget";
import { AvatarImage } from "../components/HeroAvatar";
import { IconCheck, IconMoon, IconWeekend } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { useTranslation } from "react-i18next";
import "../i18n";
import { cycleStartDateOf, mapPathOf, modeLabel, parseLocalDateKey, sessionScheduleOf } from "../lib/hst";
import { useStores } from "../stores/context";

/** Página Mapa (/mapa): héroe, widget Actividad y sendero de sesiones. */
export const MapaPage = observer(function MapaPage() {
  const { t, i18n } = useTranslation("app");
  const { quest, ui } = useStores();
  const state = quest.state!;
  const blocks = quest.blocks;
  const lvl = quest.level;
  const streak = quest.streak;
  // Fecha real del calendario lun/mié/vie, en el idioma y la
  // zona local del usuario (las claves YYYY-MM-DD se parsean a
  // mediodía local: nunca se desplazan por UTC).
  const dateFmt = new Intl.DateTimeFormat(i18n.language?.startsWith("en") ? "en-GB" : "es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const fmtDate = (key: string) => {
    const date = parseLocalDateKey(key);
    return date ? dateFmt.format(date) : key;
  };
  const fmtRange = (start: string, end: string) =>
    start === end ? fmtDate(start) : `${fmtDate(start)} – ${fmtDate(end)}`;
  const path = mapPathOf(state.profile, cycleStartDateOf(state), state.progress.completed);
  const schedule = sessionScheduleOf(state);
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
              })}{" "}
              · {modeLabel(state.profile.boostPercent)}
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
              {path
                .filter((item) => (item.kind === "session" ? item.session.block : item.block) === bi)
                .map((item) => {
                  if (item.kind !== "session") {
                    const weekend = item.kind === "weekend";
                    return (
                      <div
                        key={`${item.kind}-${item.block}-${item.afterStep}-${item.date}`}
                        className={`glass node rest-node${weekend ? " weekend" : ""}`}
                        aria-label={t(weekend ? "mapa.weekendMeta" : "mapa.restDayMeta")}
                      >
                        <span className="orb">{weekend ? <IconWeekend /> : <IconMoon />}</span>
                        <span className="meta">
                          <b>{t(weekend ? "mapa.weekend" : "mapa.restDay")}</b>
                          <span>{fmtRange(item.date, item.endDate)} · {t(weekend ? "mapa.weekendMeta" : "mapa.restDayMeta")}</span>
                        </span>
                        <span className="pct">{t("mapa.dayOff")}</span>
                      </div>
                    );
                  }
                  const s = item.session;
                  const done = !!state.progress.completed[s.idx];
                  const now = state.phase === "training" && s.idx === state.progress.current;
                  const locked = now && !!schedule?.locked;
                  const overdue = now && !!schedule?.overdue;
                  return (
                    <button
                      key={s.idx}
                      type="button"
                      className={`glass node${done ? " done" : ""}${now ? " now" : ""}${locked ? " locked" : ""}${overdue ? " overdue" : ""}${s.isBoss ? " boss" : ""}`}
                      onClick={() => ui.openSheet(s.idx)}
                    >
                      <span className="orb">{done ? <IconCheck /> : s.isBoss ? "RM" : s.step + 1}</span>
                      <span className="meta">
                        <b>{s.isBoss ? (s.neg ? t("blocks.bossNegatives") : t("blocks.boss", { reps: s.reps })) : t("blocks.sessionOf", { step: s.step + 1 })}</b>
                        <span>{fmtDate(item.date)} · {t("mapa.sessionMeta", { reps: s.reps, pct: s.pct })}{locked ? ` · ${t("mapa.lockedUntil", { date: fmtDate(item.date) })}` : overdue ? ` · ${t("mapa.overdueSince", { date: fmtDate(item.date) })}` : now ? ` · ${t("mapa.plannedToday")}` : ""}</span>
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
