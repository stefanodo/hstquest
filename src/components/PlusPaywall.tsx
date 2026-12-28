import { observer } from "mobx-react-lite";
import { useEffect } from "react";
import {
  FREE_FOREVER,
  PLUS_FEATURES,
  PLUS_MEDAL_FRAMES,
  PLUS_MONTHLY_EUR,
  PLUS_THEMES,
  PLUS_TRIAL_DAYS,
  PLUS_YEARLY_EUR,
  buildCycleReportPdf,
  cycleReportLines,
  hasPlusHistory,
  isPlusMember,
  normalizeReminderTime,
  plusAccess,
  reminderDue,
} from "../lib/freemium";
import { fmt, regenStatus, sessionsOf } from "../lib/hst";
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
      {mode === "plus" && <PlusExtrasSettings />}
      {mode === "free" && (
        <p className="tiny" style={{ marginTop: 12 }}>
          Con Plus se desbloquean además temas y marcos de medalla
          exclusivos, el informe de ciclo en PDF y los recordatorios
          inteligentes de sesión y regeneración.
        </p>
      )}
    </section>
  );
});

/**
 * Extras Plus configurables en Ajustes, solo con Plus activo:
 * tema cosmético, marco de medalla y recordatorios inteligentes.
 * Todo local y reversible; nada toca el método ni los datos.
 */
const PlusExtrasSettings = observer(function PlusExtrasSettings() {
  const { ui } = useStores();
  const toast = useToast();
  const reminders = ui.reminders;
  const askNotificationPermission = async () => {
    if (!("Notification" in window)) {
      toast("info", "Este navegador no soporta notificaciones; el aviso saldrá dentro de la app.");
      return;
    }
    if (Notification.permission === "default") {
      const result = await Notification.requestPermission();
      toast(
        result === "granted" ? "ok" : "info",
        result === "granted"
          ? "Notificaciones activadas para tus recordatorios Plus."
          : "Sin permiso de notificaciones, el aviso saldrá dentro de la app."
      );
    }
  };
  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <div>
        <p className="eyebrow">Tema Plus</p>
        <div className="plus-choice" role="group" aria-label="Tema Plus">
          {PLUS_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip${ui.plusTheme === t.id ? " on" : ""}`}
              aria-pressed={ui.plusTheme === t.id}
              onClick={() => ui.setPlusTheme(t.id)}
            >
              {t.name}
            </button>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 8 }}>
          Solo cosmética: cambia el acento y el ambiente. Sin Plus vuelve
          el Amanecer de siempre.
        </p>
      </div>
      <div>
        <p className="eyebrow">Marco de medalla Plus</p>
        <div className="plus-choice" role="group" aria-label="Marco de medalla Plus">
          {PLUS_MEDAL_FRAMES.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip${ui.medalFrame === f.id ? " on" : ""}`}
              aria-pressed={ui.medalFrame === f.id}
              onClick={() => ui.setMedalFrame(f.id)}
            >
              {f.name}
            </button>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 8 }}>
          Halo dorado o neón alrededor de tus medallas en Héroe.
        </p>
      </div>
      <div>
        <p className="eyebrow">Recordatorios inteligentes</p>
        <div className="stack" style={{ gap: 10 }}>
          <div className="plus-reminder-row">
            <span className="small" style={{ margin: 0 }}>
              Sesión pendiente, cada día a tu hora
            </span>
            <button
              type="button"
              className={`chip${reminders.session ? " on" : ""}`}
              aria-pressed={reminders.session}
              onClick={() => {
                ui.setReminders({ ...reminders, session: !reminders.session });
                if (!reminders.session) void askNotificationPermission();
              }}
            >
              {reminders.session ? "Activado" : "Activar"}
            </button>
          </div>
          <div className="plus-reminder-row">
            <label className="small" htmlFor="plus-reminder-time" style={{ margin: 0 }}>
              Hora del aviso
            </label>
            <input
              id="plus-reminder-time"
              type="time"
              value={reminders.time}
              onChange={(e) =>
                ui.setReminders({ ...reminders, time: normalizeReminderTime(e.target.value) })
              }
            />
          </div>
          <div className="plus-reminder-row">
            <span className="small" style={{ margin: 0 }}>
              Fin de la regeneración
            </span>
            <button
              type="button"
              className={`chip${reminders.regen ? " on" : ""}`}
              aria-pressed={reminders.regen}
              onClick={() => {
                ui.setReminders({ ...reminders, regen: !reminders.regen });
                if (!reminders.regen) void askNotificationPermission();
              }}
            >
              {reminders.regen ? "Activado" : "Activar"}
            </button>
          </div>
          <p className="tiny" style={{ margin: 0 }}>
            En web el aviso llega con la app abierta o al abrirla; en iOS
            son notificaciones locales del sistema, también con la app
            cerrada.
          </p>
        </div>
      </div>
    </div>
  );
});

/**
 * Vigilante de recordatorios Plus en web: comprueba al montar y
 * cada minuto si toca aviso (sesión pendiente a tu hora o fin de
 * regeneración) y lo muestra como notificación del navegador si hay
 * permiso, o como aviso dentro de la app. Sin Plus no hace nada.
 */
export const PlusReminderWatcher = observer(function PlusReminderWatcher() {
  const { quest, ui } = useStores();
  const toast = useToast();
  const state = quest.state;
  const mode = ui.freemiumMode;
  const prefs = ui.reminders;
  useEffect(() => {
    if (!state || !isPlusMember(mode)) return;
    const check = () => {
      const regenEnd =
        state.phase === "regen" && state.regenStart
          ? new Date(
              new Date(state.regenStart).getTime() +
                regenStatus(state.regenStart, state.profile.decond).total * 864e5
            ).toISOString()
          : null;
      const due = reminderDue({
        mode,
        prefs,
        now: new Date(),
        phase: state.phase,
        sessionPending: !state.progress.completed[state.progress.current],
        regenEnd,
        alreadyNotified: ui.remindedKeys,
      });
      if (!due) return;
      ui.markReminded(due.key);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(due.title, { body: due.body });
      } else {
        toast("info", `${due.title}. ${due.body}`);
      }
    };
    check();
    const id = window.setInterval(check, 60_000);
    return () => window.clearInterval(id);
    // state cambia con cada guardado: reprogramar es barato y así el
    // aviso mira siempre la sesión y la fase actuales.
  }, [state, mode, prefs, ui, toast]);
  return null;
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

  /* Informe de ciclo en PDF con los datos reales, generado en el
     cliente: se comparte si el sistema lo permite y si no se
     descarga. Solo con Plus activo. */
  const shareCycleReport = async () => {
    const lines = cycleReportLines({
      heroName: state.profile.name,
      cycle: state.profile.cycle,
      variantLabel: state.profile.variant === "short" ? "Corto 10/5" : "Completo 15/10/5",
      negatives: state.profile.negatives,
      completed,
      totalSessions,
      xp: state.xp,
      level: quest.level.level,
      streakWeeks: quest.streak,
      tonnageKg: state.stats?.tonnageKg ?? 0,
      phase: state.phase,
      exercises: state.exercises,
      medals: quest.medals,
      weightLogs: state.weightLogs,
      photoCount: progress.photos.length,
      generatedAt: new Date(),
    });
    const bytes = buildCycleReportPdf(lines);
    const file = new File([bytes.buffer as ArrayBuffer], `hst-quest-ciclo-${state.profile.cycle}.pdf`, {
      type: "application/pdf",
    });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Informe de ciclo HST Quest" });
      toast("ok", "Informe de ciclo listo para compartir.");
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
    toast("ok", "Informe de ciclo descargado en PDF.");
  };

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
            {ui.freemiumMode === "plus" && (
              <button
                type="button"
                className="btn"
                style={{ marginTop: 14 }}
                onClick={() => void shareCycleReport()}
              >
                Informe de ciclo en PDF
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
});
