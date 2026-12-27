import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { useIsMobile } from "../hooks/useMediaQuery";
import { useStores } from "../stores/context";
import type { ChartKind } from "../stores/UiStore";
import { fmt, levelOf, sessionsOf, weekKey } from "../lib/hst";
import type { QuestState } from "../lib/types";
import { Seg } from "./ExerciseEditor";


function Ring({ r, pct, color, w, animate }: { r: number; pct: number; color: string; w: number; animate: boolean }) {
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, pct));
  return (
    <>
      <circle cx="69" cy="69" r={r} stroke={color} strokeOpacity="0.18" strokeWidth={w} />
      <circle
        cx="69"
        cy="69"
        r={r}
        stroke={color}
        strokeWidth={w}
        strokeDasharray={c}
        strokeDashoffset={animate ? c * (1 - clamped) : c}
      />
    </>
  );
}

export function LineChart({ vals, unit }: { vals: number[]; unit: string }) {
  if (vals.length < 2) {
    return (
      <p className="small" style={{ padding: "26px 0", textAlign: "center" }}>
        Registra tu peso en Héroe y aquí verás la curva.
      </p>
    );
  }
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const pad = (max - min) * 0.25 || 1;
  min -= pad;
  max += pad;
  const pts = vals.map((v, i) => [8 + i * (284 / (vals.length - 1)), 104 - ((v - min) / (max - min)) * 92]);
  const line = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  return (
    <>
      <svg className="line-chart" viewBox="0 0 300 118" preserveAspectRatio="none">
        <polygon className="area" points={`8,112 ${line} 292,112`} />
        <polyline points={line} />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="4" />
        ))}
      </svg>
      <p className="tiny num" style={{ textAlign: "right" }}>
        {fmt(vals[vals.length - 1])} {unit}
      </p>
    </>
  );
}

/** Widget «Actividad» estilo Salud de Apple: anillos + gráfico animado.
 * El gráfico elegido vive en UiStore (persistido en localStorage);
 * en pantallas estrechas (useIsMobile) la leyenda se compacta. */
export const ActivityWidget = observer(function ActivityWidget({ state }: { state: QuestState }) {
  const { ui } = useStores();
  const chart = ui.chart;
  const isMobile = useIsMobile();
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimate(true), 60);
    return () => clearTimeout(t);
  }, []);

  const sess = sessionsOf(state.profile);
  const done = Object.keys(state.progress.completed).length;
  const lvl = levelOf(state.xp);
  const wk = weekKey(new Date());
  const thisWeek = Object.values(state.progress.completed).filter((c) => weekKey(c.date) === wk).length;

  let chartEl: React.ReactNode;
  if (chart === "peso") {
    chartEl = <LineChart vals={state.weightLogs.map((w) => w.kg)} unit="kg" />;
  } else {
    const cols: { v: number; lbl: string; dim: boolean }[] = [];
    if (chart === "semana") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const k = d.toISOString().slice(0, 10);
        const n = Object.values(state.progress.completed).filter((c) => c.date.slice(0, 10) === k).length;
        cols.push({ v: n, lbl: ["D", "L", "M", "X", "J", "V", "S"][d.getDay()], dim: n === 0 });
      }
    } else {
      sess.forEach((s) =>
        cols.push({
          v: state.progress.completed[s.idx] ? 1 : 0,
          lbl: s.isBoss ? "RM" : String(s.step + 1),
          dim: !state.progress.completed[s.idx],
        })
      );
    }
    const max = Math.max(1, ...cols.map((c) => c.v));
    chartEl = (
      <div className="bars">
        {cols.map((c, i) => (
          <div key={i} className="bar-col">
            <div
              className={`bar${c.dim ? " dim" : ""}`}
              style={{ height: animate ? Math.max(4, (c.v / max) * 92) : 4 }}
            />
            <span className="bar-lbl">{c.lbl}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section className="glass card">
      <p className="eyebrow">Actividad</p>
      <div className="act-top">
        <svg className="rings" viewBox="0 0 138 138" aria-label="Anillos de progreso">
          <Ring r={58} pct={sess.length ? done / sess.length : 0} color="#ff7a00" w={13} animate={animate} />
          <Ring r={42} pct={thisWeek / 3} color="#ff4d7e" w={13} animate={animate} />
          <Ring r={26} pct={lvl.pct / 100} color="#2ee6c8" w={13} animate={animate} />
        </svg>
        <div className={`ring-legend${isMobile ? " compact" : ""}`}>
          <div>
            <i className="dot" style={{ background: "#ff7a00" }} />
            <b className="num">{done}/{sess.length}</b>
            <span>sesiones del ciclo</span>
          </div>
          <div>
            <i className="dot" style={{ background: "#ff4d7e" }} />
            <b className="num">{thisWeek}/3</b>
            <span>esta semana</span>
          </div>
          <div>
            <i className="dot" style={{ background: "#2ee6c8" }} />
            <b className="num">Nv {lvl.level}</b>
            <span>{lvl.into}/{lvl.need} XP</span>
          </div>
        </div>
      </div>
      <div className="chart-wrap">
        <Seg<ChartKind>
          options={[["semana", "Semana"], ["ciclo", "Ciclo"], ["peso", "Peso"]]}
          value={chart}
          onChange={(c) => ui.setChart(c)}
        />
        {chartEl}
      </div>
    </section>
  );
});
