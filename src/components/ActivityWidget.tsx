import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { useIsMobile } from "../hooks/useMediaQuery";
import { useStores } from "../stores/context";
import type { ChartKind } from "../stores/UiStore";
import { activityProgressOf, fmt, kgToUnit, sessionsOf, weekChartValues } from "../lib/hst";
import type { QuestState } from "../lib/types";
import { useTranslation } from "react-i18next";
import "../i18n";
import { Seg } from "./ExerciseEditor";


function Ring({ r, pct, color, w }: { r: number; pct: number; color: string; w: number }) {
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, pct));
  return (
    <>
      <circle cx="69" cy="69" r={r} stroke={color} strokeOpacity="0.18" strokeWidth={w} />
      {/* Sin animación de entrada desde vacío: el anillo nace en su
          fracción real. Si naciera a 0 y creciera al montarse,
          guardar un ejercicio en Ajustes y aterrizar en Mapa
          parecería que crear el ejercicio da XP. La transición CSS
          sigue animando los cambios ya montado (cada «Hecha»). */}
      <circle
        cx="69"
        cy="69"
        r={r}
        stroke={color}
        strokeWidth={w}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped)}
      />
    </>
  );
}

export function LineChart({ vals, unit }: { vals: number[]; unit: string }) {
  const { t, i18n } = useTranslation("app");
  if (vals.length < 2) {
    return (
      <p className="small" style={{ padding: "26px 0", textAlign: "center" }}>
        {t("activity.weightCurveEmpty")}
      </p>
    );
  }
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const pad = (max - min) * 0.25 || 1;
  min -= pad;
  max += pad;
  const pts = vals.map((v, i) => [8 + i * (284 / (vals.length - 1)), 104 - ((v - min) / (max - min)) * 92]);
  // Curva suave Catmull-Rom → Bézier, como la interpolación
  // .catmullRom del WeightChartView de iOS: misma línea turquesa,
  // área y puntos en Mapa y Héroe, web e iOS.
  const line = pts.map((p, i) => {
    if (i === 0) return `M ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const prev = pts[i - 1];
    const before = pts[i - 2] ?? prev;
    const after = pts[i + 1] ?? p;
    const c1x = prev[0] + (p[0] - before[0]) / 6;
    const c1y = prev[1] + (p[1] - before[1]) / 6;
    const c2x = p[0] - (after[0] - prev[0]) / 6;
    const c2y = p[1] - (after[1] - prev[1]) / 6;
    return `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  }).join(" ");
  return (
    <>
      <svg className="line-chart" viewBox="0 0 300 118" preserveAspectRatio="none">
        <path className="area" d={`${line} L 292 112 L 8 112 Z`} />
        <path className="line" d={line} pathLength={1} />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="4" />
        ))}
      </svg>
      <p className="tiny num" style={{ textAlign: "right" }}>
        {fmt(vals[vals.length - 1]).replace(",", i18n.language?.startsWith("en") ? "." : ",")} {unit}
      </p>
    </>
  );
}

/**
 * Anillos de Actividad (ciclo, semana, nivel) en tiempo real: cada
 * serie marcada en Misión los mueve al instante por la fracción de
 * la sesión en curso, sin esperar a completarla. Se reutiliza en
 * Mapa (grande, con gráfico) y en Misión (compacto, junto a las
 * series que se están marcando).
 */
export function ActivityRings({ state, compact = false }: { state: QuestState; compact?: boolean }) {
  const { t } = useTranslation("app");
  const isMobile = useIsMobile();
  const activity = activityProgressOf(state);
  const lvl = activity.level;
  const inProgress =
    activity.doneSets > 0
      ? t("activity.inProgressSets", { done: activity.doneSets, total: activity.totalSets })
      : "";
  return (
    <div className={`act-top${compact ? " compact" : ""}`}>
      <svg className="rings" viewBox="0 0 138 138" aria-label={t("activity.ringsAria")}>
        <Ring r={58} pct={activity.cycleFraction} color="#ff7a00" w={13} />
        <Ring r={42} pct={activity.weekFraction} color="#ff4d7e" w={13} />
        <Ring r={26} pct={activity.levelFraction} color="#2ee6c8" w={13} />
      </svg>
      <div className={`ring-legend${isMobile ? " compact" : ""}`}>
        <div>
          <i className="dot" style={{ background: "#ff7a00" }} />
          <b className="num">{activity.completed}/{activity.totalSessions}</b>
          <span>{t("activity.sessionsOfCycle", { inProgress })}</span>
        </div>
        <div>
          <i className="dot" style={{ background: "#ff4d7e" }} />
          <b className="num">{activity.thisWeek}/3</b>
          <span>{t("activity.thisWeek")}{activity.doneSets > 0 ? t("activity.inProgress") : ""}</span>
        </div>
        <div>
          <i className="dot" style={{ background: "#2ee6c8" }} />
          <b className="num">{t("activity.levelShort", { level: lvl.level })}</b>
          <span>{lvl.into}/{lvl.need} XP</span>
        </div>
      </div>
    </div>
  );
}

/** Widget «Actividad» estilo Salud de Apple: anillos + gráfico animado.
 * El gráfico elegido vive en UiStore (persistido en localStorage);
 * en pantallas estrechas (useIsMobile) la leyenda se compacta. */
export const ActivityWidget = observer(function ActivityWidget({ state }: { state: QuestState }) {
  const { t } = useTranslation("app");
  const { ui } = useStores();
  const chart = ui.chart;
  // Reanima en cada cambio de vista (Semana/Ciclo/Peso) con la
  // misma velocidad que al cargar la página y que la curva de
  // Peso (.9s): el estado guarda qué gráfico ya animó, así al
  // cambiar las barras nacen a 4px y crecen enteras. Reiniciar
  // un booleano tras montar las dejaba a media altura y la
  // animación se veía más rápida al hacer clic.
  const [animatedChart, setAnimatedChart] = useState<string | null>(null);
  const animate = animatedChart === chart;
  useEffect(() => {
    const t = setTimeout(() => setAnimatedChart(chart), 60);
    return () => clearTimeout(t);
  }, [chart]);

  const sess = sessionsOf(state.profile);
  const activity = activityProgressOf(state);

  let chartEl: React.ReactNode;
  if (chart === "peso") {
    chartEl = <LineChart vals={state.weightLogs.map((w) => kgToUnit(w.kg, ui.weightUnit))} unit={ui.weightUnit} />;
  } else {
    const cols: { v: number; lbl: string; dim: boolean; kind?: string }[] = [];
    if (chart === "semana") {
      // Últimos 7 días locales; hoy suma la fracción en curso.
      for (const col of weekChartValues(state.progress.completed, activity.currentFraction)) {
        cols.push({ v: col.barValue, kind: col.kind, lbl: t("activity.weekdayInitials").split("")[col.weekday], dim: col.kind === "pending" });
      }
    } else {
      sess.forEach((s) => {
        const v = state.progress.completed[s.idx]
          ? 1
          : s.idx === activity.currentIdx
            ? activity.currentFraction
            : 0;
        cols.push({ v, lbl: s.isBoss ? "RM" : String(s.step + 1), dim: v === 0 });
      });
    }
    const max = Math.max(1, ...cols.map((c) => c.v));
    chartEl = (
      <>
      <div className="bars">
        {cols.map((c, i) => (
          <div key={i} className="bar-col">
            <div
              className={`bar${c.dim ? " dim" : ""}${c.kind ? ` bar-${c.kind}` : ""}`}
              style={{ height: animate ? Math.max(4, (c.v / max) * 92) : 4 }}
            />
            <span className="bar-lbl">{c.lbl}</span>
          </div>
        ))}
      </div>
      {chart === "semana" && (
        <p className="bar-legend">
          <i className="dot" style={{ background: "var(--orange)" }} />{t("activity.legendSession")}
          <i className="dot" style={{ background: "#2ee6c8" }} />{t("activity.legendRest")}
          <i className="dot" style={{ background: "#8b7cf6" }} />{t("activity.legendWeekend")}
        </p>
      )}
      </>
    );
  }

  return (
    <section className="glass card">
      <p className="eyebrow">{t("activity.title")}</p>
      <ActivityRings state={state} />
      <div className="chart-wrap">
        <Seg<ChartKind>
          options={[["semana", t("activity.chartWeek")], ["ciclo", t("activity.chartCycle")], ["peso", t("activity.chartWeight")]]}
          value={chart}
          onChange={(c) => ui.setChart(c)}
        />
        <div key={chart} className="chart-view">{chartEl}</div>
      </div>
    </section>
  );
});
