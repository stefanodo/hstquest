import { observer } from "mobx-react-lite";
import {
  FREE_FOREVER,
  PLUS_FEATURES,
  PLUS_MONTHLY_EUR,
  PLUS_TRIAL_DAYS,
  PLUS_YEARLY_EUR,
  hasPlusHistory,
  plusAccess,
} from "../lib/freemium";
import { fmt, sessionsOf } from "../lib/hst";
import { useStores } from "../stores/context";
import { useToast } from "./Toasts";

/*
 * HST Quest Plus en simulación (sin cobro real).
 *
 * PlusSettingsCard vive en Ajustes: interruptor local apagado por
 * defecto. Apagado, la app es la de hoy. Encendido, se prueba el
 * límite freemium como usuario gratuito y el paywall de Héroe
 * («Tu historia») enseña el corte al terminar el primer ciclo, con
 * botón para simular Plus y desbloquear sin pagar.
 */

const eur = (n: number) => fmt(n) + " €";

export const PlusSettingsCard = observer(function PlusSettingsCard() {
  const { ui } = useStores();
  const toast = useToast();
  const mode = ui.freemiumMode;
  return (
    <section className="glass card" style={{ margin: 0 }}>
      <p className="eyebrow">HST Quest Plus · Simulación</p>
      <h3>Probar el límite freemium</h3>
      <p className="small">
        Sin cobro real: es una simulación local para probar dónde corta el
        freemium. Apagada, la app se comporta como siempre. Encendida, ves
        la experiencia gratuita y el paywall en Héroe, «Tu historia».
      </p>
      <p className="small">{FREE_FOREVER}</p>
      <div className="stack">
        {mode === "off" ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              ui.setFreemiumMode("free");
              toast("info", "Simulación freemium encendida: mira «Tu historia» en Héroe.");
            }}
          >
            Encender la simulación freemium
          </button>
        ) : (
          <>
            <p className="small" style={{ margin: 0 }}>
              {mode === "plus"
                ? "Plus simulado activo: tu historia está desbloqueada, sin pagar nada."
                : "Estás probando como usuario gratuito: tu historia se corta tras el primer ciclo."}
            </p>
            {mode === "free" && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  ui.setFreemiumMode("plus");
                  toast("ok", "Plus simulado activo. Sin cobro: es una prueba.");
                }}
              >
                Simular Plus (sin cobro)
              </button>
            )}
            <button
              type="button"
              className="btn ghost"
              onClick={() => ui.setFreemiumMode("off")}
            >
              Apagar la simulación
            </button>
          </>
        )}
      </div>
    </section>
  );
});

/** Sección «Tu historia» de Héroe: el corte freemium, solo en simulación. */
export const PlusHistorySection = observer(function PlusHistorySection() {
  const { quest, ui, progress } = useStores();
  const toast = useToast();
  const state = quest.state;
  if (!state) return null;
  const totalSessions = sessionsOf(state.profile).length;
  const completed = Object.keys(state.progress.completed).length;
  const history = hasPlusHistory({
    cycle: state.profile.cycle,
    completed,
    totalSessions,
    phase: state.phase,
  });
  const access = plusAccess(ui.freemiumMode, history);
  if (access === "hidden") return null;

  return (
    <>
      <div className="block-head">
        <h2>Tu historia</h2>
        <span className="tag">
          {access === "locked" ? "Plus" : ui.freemiumMode === "plus" ? "Plus simulado" : "Adelanto"}
        </span>
      </div>
      <section className="glass card">
        {access === "locked" ? (
          <>
            <p className="eyebrow">HST Quest Plus</p>
            <h3>Tu primer ciclo ya es historia. Guárdala.</h3>
            <p className="small">
              Puedes seguir entrenando gratis el ciclo siguiente, con todo el
              método. Plus guarda lo que ya construiste:
            </p>
            <ul className="small" style={{ margin: "10px 0", paddingLeft: 18 }}>
              {PLUS_FEATURES.map((f) => (
                <li key={f.id} style={{ marginBottom: 6 }}>
                  <b>{f.name}.</b> {f.desc}
                </li>
              ))}
            </ul>
            <p className="small">
              <b>{eur(PLUS_MONTHLY_EUR)}/mes</b> o <b>{eur(PLUS_YEARLY_EUR)}/año</b>,
              con {PLUS_TRIAL_DAYS} días de prueba que cubren el primer bloque.
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                ui.setFreemiumMode("plus");
                toast("ok", "Plus simulado activo. Sin cobro: es una prueba.");
              }}
            >
              Simular Plus (sin cobro)
            </button>
            <p className="tiny" style={{ marginTop: 10 }}>
              Simulación local: no se cobra nada ni se pide tarjeta. El cobro
              real llegará con Paddle en web y la compra de Apple en iOS.
            </p>
          </>
        ) : (
          <>
            <p className="small" style={{ marginTop: 0 }}>
              {ui.freemiumMode === "plus"
                ? "Plus simulado activo: esto es lo que desbloquea, con tus datos reales."
                : "Adelanto de Plus: el corte llega al terminar tu primer ciclo. Esto es lo que guardará."}
            </p>
            <div className="stat-grid">
              <div className="glass stat">
                <b className="num">{state.profile.cycle}</b>
                <span>Ciclo actual</span>
              </div>
              <div className="glass stat">
                <b className="num">{fmt(state.stats?.tonnageKg ?? 0)}</b>
                <span>Kg movidos</span>
              </div>
              <div className="glass stat">
                <b className="num">{progress.photos.length}</b>
                <span>Fotos archivo</span>
              </div>
            </div>
            <ul className="small" style={{ margin: "12px 0 0", paddingLeft: 18 }}>
              {PLUS_FEATURES.map((f) => (
                <li key={f.id} style={{ marginBottom: 6 }}>
                  <b>{f.name}.</b> {f.desc}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
});
