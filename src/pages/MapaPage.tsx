import { observer } from "mobx-react-lite";
import { ActivityWidget } from "../components/ActivityWidget";
import { AvatarImage } from "../components/HeroAvatar";
import { IconCheck } from "../components/Icons";
import { RegenCard } from "../components/RegenCard";
import { useStores } from "../stores/context";

/** Página Mapa (/mapa): héroe, widget Actividad y sendero de sesiones. */
export const MapaPage = observer(function MapaPage() {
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
            <p className="eyebrow">Ciclo {state.profile.cycle} · HST Quest</p>
            <h1>{state.profile.name}</h1>
            <p className="small" style={{ margin: 0 }}>
              Racha de {streak} semana{streak === 1 ? "" : "s"} · {state.xp} XP
            </p>
          </div>
          <div className="glass level-pill">
            <b className="num">{lvl.level}</b>
            <span>Nivel</span>
          </div>
        </div>
        <ActivityWidget state={state} />
        <RegenCard />
        {blocks.map((b, bi) => (
          <div key={bi}>
            <div className="block-head">
              <h2>Bloque {bi + 1}</h2>
              <span className="tag">{b.label}</span>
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
                        <b>{s.isBoss ? s.boss : `Sesión ${s.step + 1} de 6`}</b>
                        <span>{s.reps} repeticiones · escalera al {s.pct}%</span>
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
