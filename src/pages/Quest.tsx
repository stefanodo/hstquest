import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import * as Switch from "@radix-ui/react-switch";
import { ActivityWidget, LineChart } from "../components/ActivityWidget";
import { ExerciseEditor, Seg, uid } from "../components/ExerciseEditor";
import { IconAjustes, IconCheck, IconHeroe, IconMapa, IconMedal, IconMision } from "../components/Icons";
import { useToast } from "../components/Toasts";
import {
  blocksOf,
  clampDecond,
  fmt,
  kgFor,
  levelOf,
  medalsFor,
  nextCycleExercises,
  normalizeExercises,
  regenStatus,
  sessionsOf,
  streakWeeksFrom,
  xpForSession,
  type ExerciseDraft,
  type Variant,
} from "../lib/hst";
import type { QuestState, User } from "../lib/types";

type Tab = "mapa" | "mision" | "heroe" | "ajustes";

interface Draft {
  name: string;
  variant: Variant;
  negatives: boolean;
  decond: number;
  exercises: ExerciseDraft[];
}

const EXAMPLE: ExerciseDraft[] = [
  { name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 },
  { name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
  { name: "Remo con barra", group: "upper", sets: 2, rm15: 35, rm10: 45, rm5: 55 },
  { name: "Press militar", group: "upper", sets: 2, rm15: 25, rm10: 32.5, rm5: 40 },
  { name: "Peso muerto", group: "lower", sets: 1, rm15: 70, rm10: 90, rm5: 110 },
  { name: "Curl de bíceps", group: "upper", sets: 1, rm15: 15, rm10: 20, rm5: 25 },
];

const blankDraft = (name: string): Draft => ({
  name,
  variant: "full",
  negatives: false,
  decond: 12,
  exercises: [{ id: uid(), name: "Sentadilla", group: "lower", sets: 2, rm15: "", rm10: "", rm5: "" }],
});

function DraftForm({
  draft,
  setDraft,
  theme,
  setTheme,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  theme?: QuestState["theme"];
  setTheme?: (t: QuestState["theme"]) => void;
}) {
  return (
    <>
      <section className="glass card">
        <div className="stack">
          <div>
            <label className="f" htmlFor="hero-name">Nombre del héroe</label>
            <input
              id="hero-name"
              type="text"
              value={draft.name}
              placeholder="Tu nombre de héroe"
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div>
            <label className="f">Variante del ciclo</label>
            <Seg<Variant>
              options={[["full", "Completo 15/10/5"], ["short", "Corto 10/5"]]}
              value={draft.variant}
              onChange={(v) => setDraft({ ...draft, variant: v })}
            />
          </div>
          <div className="toggle">
            <div>
              <h3>Bloque de negativas</h3>
              <p className="small" style={{ margin: 0 }}>Semanas extra de excéntricas tras el bloque de 5.</p>
            </div>
            <Switch.Root
              className="switch radix-switch"
              checked={draft.negatives}
              onCheckedChange={(v) => setDraft({ ...draft, negatives: v })}
              aria-label="Bloque de negativas"
            >
              <Switch.Thumb className="radix-switch-thumb" />
            </Switch.Root>
          </div>
          <div>
            <label className="f">Desacondicionamiento (días de regeneración)</label>
            <div className="stepper">
              <Slider.Root
                className="radix-slider"
                min={9}
                max={14}
                step={1}
                value={[draft.decond]}
                onValueChange={([v]) => setDraft({ ...draft, decond: clampDecond(v) })}
                aria-label="Días de desacondicionamiento"
              >
                <Slider.Track className="radix-slider-track">
                  <Slider.Range className="radix-slider-range" />
                </Slider.Track>
                <Slider.Thumb className="radix-slider-thumb" />
              </Slider.Root>
              <b className="num">{draft.decond}</b>
              <span className="small">días, entre 9 y 14 sin entrenar</span>
            </div>
          </div>
          {theme && setTheme && (
            <div>
              <label className="f">Apariencia</label>
              <Seg<QuestState["theme"]>
                options={[["auto", "Auto"], ["light", "Claro"], ["dark", "Oscuro"]]}
                value={theme}
                onChange={setTheme}
              />
            </div>
          )}
        </div>
      </section>
      <ExerciseEditor exercises={draft.exercises} onChange={(exercises) => setDraft({ ...draft, exercises })} />
    </>
  );
}

export function Quest({
  user,
  state,
  onState,
  onReset,
  onLogout,
}: {
  user: User;
  state: QuestState | null;
  onState: (s: QuestState, toastMsg?: string) => void;
  onReset: () => void;
  onLogout: () => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("mapa");
  const [sheet, setSheet] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState<{ xp: number; title: string; msg: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [weight, setWeight] = useState("");

  const confetti = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        left: Math.random() * 100,
        color: ["#ffd23e", "#ff7a00", "#ff4d7e", "#2ee6c8", "#8b7bff"][i % 5],
        duration: 1.6 + Math.random() * 1.6,
        delay: Math.random() * 0.5,
      })),
    [celebrate]
  );

  /* ---------- Configuración inicial ---------- */
  if (!state) {
    const d = draft ?? blankDraft(user.name);
    return (
      <div className="fade-in">
        <p className="eyebrow">02 · Tu héroe y tu ciclo</p>
        <h1>Prepara la aventura.</h1>
        <p>Configura tus ejercicios con sus máximos 15RM, 10RM y 5RM. La app calcula los kilos de cada sesión.</p>
        <DraftForm draft={d} setDraft={setDraft} />
        <div className="stack" style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const ex = normalizeExercises(d.exercises, uid);
              if (!ex.length) return toast("err", "Añade al menos un ejercicio con sus máximos 15RM, 10RM y 5RM en kg.");
              onState(
                {
                  profile: { name: d.name.trim() || "Héroe", variant: d.variant, negatives: d.negatives, decond: d.decond, cycle: 1 },
                  exercises: ex,
                  progress: { current: 0, completed: {}, checks: {} },
                  xp: 0,
                  weightLogs: [],
                  phase: "training",
                  regenStart: null,
                  theme: "auto",
                  createdAt: new Date().toISOString(),
                },
                "Aventura creada. Primera misión: sesión 1 al 70%."
              );
              setDraft(null);
            }}
          >
            <IconMision /> Empezar la aventura
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setDraft({ ...d, name: d.name || "Héroe", exercises: EXAMPLE.map((e) => ({ id: uid(), ...e })) });
              toast("info", "Ejemplo cargado. Ajusta los kilos a tus máximos y empieza.");
            }}
          >
            Probar primero con el ejemplo
          </button>
          <p className="tiny" style={{ textAlign: "center" }}>
            Tu progreso se guarda en el servidor, en tu cuenta{user.provider === "demo" ? " demo" : " de Google"}.
          </p>
        </div>
      </div>
    );
  }

  const sess = sessionsOf(state.profile);
  const blocks = blocksOf(state.profile);
  const lvl = levelOf(state.xp);
  const streak = streakWeeksFrom(state.progress.completed);
  const completedCount = Object.keys(state.progress.completed).length;
  const medals = medalsFor(state.profile, state.progress.completed, streak);

  const startNewCycle = () => {
    onState(
      {
        ...state,
        exercises: nextCycleExercises(state.exercises),
        profile: { ...state.profile, cycle: state.profile.cycle + 1 },
        phase: "training",
        regenStart: null,
        progress: { current: 0, completed: {}, checks: {} },
      },
      `Ciclo ${state.profile.cycle + 1} en marcha: máximos +2,5/+5 kg.`
    );
    setTab("mapa");
  };

  const regen = state.phase === "regen" && state.regenStart ? regenStatus(state.regenStart, state.profile.decond) : null;
  const regenCard = regen && (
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

  /* ---------- Mapa ---------- */
  const mapa = (
    <>
      <div className="hero-head">
        <div>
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
      {regenCard}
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
                    onClick={() => setSheet(s.idx)}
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

  /* ---------- Misión ---------- */
  const current = sess[state.progress.current];
  let mision: React.ReactNode;
  if (state.phase === "regen") {
    mision = (
      <>
        {regenCard}
        <p className="small" style={{ textAlign: "center" }}>La misión vuelve cuando acabe la regeneración.</p>
      </>
    );
  } else if (!current) {
    mision = (
      <section className="glass card">
        <h2>Ciclo completado</h2>
      </section>
    );
  } else {
    const checks = state.progress.checks[current.idx] || {};
    const totalSets = state.exercises.reduce((a, e) => a + e.sets, 0);
    const doneSets = state.exercises.reduce((a, e) => a + (checks[e.id] || []).filter(Boolean).length, 0);
    const toggleSet = (exId: string, i: number) => {
      const arr = [...(checks[exId] || [])];
      arr[i] = !arr[i];
      onState({
        ...state,
        progress: {
          ...state.progress,
          checks: { ...state.progress.checks, [current.idx]: { ...checks, [exId]: arr } },
        },
      });
    };
    const complete = () => {
      const xp = xpForSession(current);
      const last = current.idx === sess.length - 1;
      onState({
        ...state,
        xp: state.xp + xp,
        phase: last ? "regen" : "training",
        regenStart: last ? new Date().toISOString() : state.regenStart,
        progress: {
          ...state.progress,
          current: last ? sess.length : current.idx + 1,
          completed: { ...state.progress.completed, [current.idx]: { date: new Date().toISOString(), xp } },
        },
      });
      setCelebrate({
        xp,
        title: current.isBoss ? "Jefe derrotado" : "Misión completada",
        msg: last
          ? `Ciclo terminado. Empieza la regeneración: ${state.profile.decond} días de descanso total.`
          : current.isBoss
            ? `Has llegado a tu ${current.reps}RM. El siguiente bloque sube la apuesta.`
            : "La escalera sube: la próxima sesión carga un escalón más.",
      });
    };
    mision = (
      <>
        <p className="eyebrow">Misión del día · Bloque {current.block + 1}</p>
        <h1>{current.isBoss ? current.boss : `Sesión ${current.step + 1}`}</h1>
        <p>
          {current.reps} repeticiones por serie · escalera al <b className="num">{current.pct}%</b> de tu{" "}
          {current.reps}RM{current.neg ? " · solo fase excéntrica, baja lento" : ""}
        </p>
        <div className="progress" style={{ margin: "4px 0 18px" }}>
          <i style={{ width: (totalSets ? (doneSets / totalSets) * 100 : 0) + "%" }} />
        </div>
        {state.exercises.map((e) => {
          const c = checks[e.id] || [];
          return (
            <section key={e.id} className="glass card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <h3>{e.name}</h3>
                  <p className="small" style={{ margin: 0 }}>
                    {e.group === "upper" ? "Tren superior" : "Tren inferior"} · {e.sets} serie{e.sets > 1 ? "s" : ""} × {current.reps}
                  </p>
                </div>
                <div className="kg num">{fmt(kgFor(e, current))} <small>kg</small></div>
              </div>
              <div className="sets">
                {Array.from({ length: e.sets }, (_, i) => (
                  <button key={i} type="button" className={`set${c[i] ? " on" : ""}`} onClick={() => toggleSet(e.id, i)}>
                    {c[i] ? "Hecha" : `Serie ${i + 1}`}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        <button type="button" className="btn" disabled={doneSets < totalSets} onClick={complete}>
          <IconMision /> {current.isBoss ? "Derrotar al jefe" : "Completar misión"} · +{xpForSession(current)} XP
        </button>
        <p className="tiny" style={{ textAlign: "center", marginTop: 12 }}>
          Marca cada serie al terminarla; se guarda en tu cuenta aunque cierres la app.
        </p>
      </>
    );
  }

  /* ---------- Héroe ---------- */
  const addWeight = () => {
    const v = parseFloat(weight.replace(",", "."));
    if (!(v > 0)) return toast("err", "Escribe tu peso en kilos, por ejemplo 78,5.");
    onState({ ...state, weightLogs: [...state.weightLogs, { date: new Date().toISOString(), kg: v }] }, `Peso registrado: ${fmt(v)} kg.`);
    setWeight("");
  };
  const exportCsv = () => {
    const txt = "fecha,peso_kg\n" + state.weightLogs.map((w) => w.date.slice(0, 10) + "," + w.kg).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" }));
    a.download = "hst-quest-peso.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("ok", "Historial de peso exportado en CSV.");
  };
  const heroe = (
    <>
      <p className="eyebrow">Héroe</p>
      <h1>{state.profile.name}</h1>
      <section className="glass card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <h2>Nivel {lvl.level}</h2>
          <span className="small num">{lvl.into} / {lvl.need} XP</span>
        </div>
        <div className="progress" style={{ marginTop: 10 }}>
          <i style={{ width: lvl.pct + "%" }} />
        </div>
      </section>
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <div className="glass stat"><b className="num">{completedCount}</b><span>Sesiones</span></div>
        <div className="glass stat"><b className="num">{streak}</b><span>Semanas racha</span></div>
        <div className="glass stat"><b className="num">{state.profile.cycle}</b><span>Ciclo</span></div>
      </div>
      <div className="block-head">
        <h2>Medallas</h2>
        <span className="tag">{medals.filter((m) => m.got).length} / {medals.length}</span>
      </div>
      <div className="medals">
        {medals.map((m) => (
          <div key={m.name} className={`glass medal${m.got ? " got" : ""}`}>
            <div className="disc"><IconMedal /></div>
            <b>{m.name}</b>
            <span>{m.desc}</span>
          </div>
        ))}
      </div>
      <div className="block-head">
        <h2>Peso corporal</h2>
        <span className="tag">Manual</span>
      </div>
      <section className="glass card">
        <LineChart vals={state.weightLogs.map((w) => w.kg)} unit="kg" />
        <div className="row" style={{ marginTop: 14 }}>
          <input
            type="text"
            inputMode="decimal"
            value={weight}
            placeholder="78,5"
            aria-label="Peso en kilos"
            onChange={(e) => setWeight(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addWeight()}
          />
          <button type="button" className="btn" style={{ flex: "0 0 42%" }} onClick={addWeight}>Registrar</button>
        </div>
        {state.weightLogs.length > 0 && (
          <>
            <div style={{ marginTop: 10 }}>
              {[...state.weightLogs].reverse().slice(0, 8).map((w, i) => (
                <div key={i} className="wlog">
                  <span className="num">{fmt(w.kg)} kg</span>
                  <span className="small">
                    {new Date(w.date).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </div>
              ))}
            </div>
            <button type="button" className="btn ghost" style={{ marginTop: 14 }} onClick={exportCsv}>
              Exportar historial CSV
            </button>
          </>
        )}
        <p className="tiny" style={{ marginTop: 12 }}>
          Apple Health no se puede leer desde la web; la conexión con Health llegará con la versión nativa para App Store.
        </p>
      </section>
    </>
  );

  /* ---------- Ajustes ---------- */
  const ajustesDraft: Draft =
    draft ?? {
      name: state.profile.name,
      variant: state.profile.variant,
      negatives: state.profile.negatives,
      decond: state.profile.decond,
      exercises: state.exercises.map((e) => ({ ...e })),
    };
  const ajustes = (
    <>
      <p className="eyebrow">Ajustes</p>
      <h1>Tu ciclo</h1>
      <section className="glass card">
        <div className="account-row">
          {user.picture ? (
            <img src={user.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            <div className="avatar-fallback">{user.name.slice(0, 1).toUpperCase()}</div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{user.name}</b>
            <p className="small" style={{ margin: 0 }}>
              {user.provider === "google" ? user.email ?? "Cuenta de Google" : "Cuenta demo (sin Google)"}
            </p>
          </div>
          <button type="button" className="chip" onClick={onLogout}>Salir</button>
        </div>
      </section>
      <DraftForm
        draft={ajustesDraft}
        setDraft={setDraft}
        theme={state.theme}
        setTheme={(t) => onState({ ...state, theme: t })}
      />
      <div className="stack" style={{ marginTop: 18 }}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const ex = normalizeExercises(ajustesDraft.exercises, uid);
            if (!ex.length) return toast("err", "Deja al menos un ejercicio con sus máximos 15RM, 10RM y 5RM.");
            const structureChanged =
              ajustesDraft.variant !== state.profile.variant || ajustesDraft.negatives !== state.profile.negatives;
            onState(
              {
                ...state,
                profile: {
                  ...state.profile,
                  name: ajustesDraft.name.trim() || state.profile.name,
                  variant: ajustesDraft.variant,
                  negatives: ajustesDraft.negatives,
                  decond: ajustesDraft.decond,
                },
                exercises: ex,
                ...(structureChanged
                  ? { progress: { current: 0, completed: {}, checks: {} }, phase: "training" as const, regenStart: null }
                  : {}),
              },
              structureChanged ? "Cambios guardados. La estructura del ciclo ha cambiado: progreso reiniciado." : "Cambios guardados en tu cuenta."
            );
            setDraft(null);
            setTab("mapa");
            window.scrollTo(0, 0);
          }}
        >
          <IconCheck size={20} /> Guardar cambios
        </button>
        <section className="glass card" style={{ margin: 0 }}>
          <h3>Empezar de cero</h3>
          <p className="small">Borra ejercicios, sesiones, XP, medallas y peso corporal de tu cuenta. No hay vuelta atrás.</p>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              if (confirm("¿Reiniciar HST Quest y borrar todo tu progreso de la cuenta?")) onReset();
            }}
          >
            Reiniciar HST Quest
          </button>
        </section>
        <p className="tiny" style={{ textAlign: "center" }}>
          Tu progreso vive en el servidor, asociado a tu cuenta. API documentada en /api/docs.
        </p>
      </div>
    </>
  );

  const sheetSession = sheet !== null ? sess[sheet] : null;
  const tabs: [Tab, string, React.ReactNode][] = [
    ["mapa", "Mapa", <IconMapa key="m" />],
    ["mision", "Misión", <IconMision key="mi" />],
    ["heroe", "Héroe", <IconHeroe key="h" />],
    ["ajustes", "Ajustes", <IconAjustes key="a" />],
  ];

  return (
    <>
      <div className="fade-in" key={tab}>
        {tab === "mapa" ? mapa : tab === "mision" ? mision : tab === "heroe" ? heroe : ajustes}
      </div>
      <nav aria-label="Navegación principal">
        {tabs.map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "on" : ""}
            onClick={() => {
              if (tab === "ajustes") setDraft(null);
              setTab(id);
              window.scrollTo(0, 0);
            }}
          >
            {icon}
            {label}
          </button>
        ))}
      </nav>
      <Dialog.Root open={!!sheetSession} onOpenChange={(open) => !open && setSheet(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-back" />
          <Dialog.Content className="glass sheet radix-sheet" aria-describedby={undefined}>
            {sheetSession && (
              <>
                <div className="grab" />
                <p className="eyebrow">Bloque {sheetSession.block + 1} · {sheetSession.label}</p>
                <Dialog.Title asChild>
                  <h2>{sheetSession.isBoss ? sheetSession.boss : `Sesión ${sheetSession.step + 1} de 6`}</h2>
                </Dialog.Title>
                <p>
                  Escalera al {sheetSession.pct}% del {sheetSession.reps}RM
                  {state.progress.completed[sheetSession.idx]
                    ? " · completada el " +
                      new Date(state.progress.completed[sheetSession.idx].date).toLocaleDateString("es-ES", {
                        day: "numeric",
                        month: "long",
                      })
                    : ""}
                </p>
                {state.exercises.map((e) => (
                  <div key={e.id} className="wlog">
                    <span>
                      {e.name} <span className="small">· {e.sets}×{sheetSession.reps}</span>
                    </span>
                    <b className="num">{fmt(kgFor(e, sheetSession))} kg</b>
                  </div>
                ))}
                <Dialog.Close asChild>
                  <button type="button" className="btn ghost" style={{ marginTop: 18 }}>Cerrar</button>
                </Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={!!celebrate} onOpenChange={(open) => !open && setCelebrate(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="celebrate" />
          <Dialog.Content className="glass box radix-celebrate" aria-describedby={undefined}>
            <div className="confetti">
              {confetti.map((c, i) => (
                <i
                  key={i}
                  style={{
                    left: c.left + "%",
                    background: c.color,
                    animationDuration: c.duration + "s",
                    animationDelay: c.delay + "s",
                  }}
                />
              ))}
            </div>
            {celebrate && (
              <>
                <Dialog.Title asChild>
                  <p className="eyebrow">{celebrate.title}</p>
                </Dialog.Title>
                <div className="xp-big num">+{celebrate.xp} XP</div>
                <p>{celebrate.msg}</p>
                <Dialog.Close asChild>
                  <button type="button" className="btn">Seguir la aventura</button>
                </Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
