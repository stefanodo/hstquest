import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "../i18n";

/** Descanso entre series HST por defecto: 3 minutos. */
export const REST_SECONDS = 180;
/** Presets de descanso elegibles al vuelo, en segundos. */
export const REST_PRESETS = [60, 120, 180, 300] as const;
const REST_PREF_KEY = "hst-quest:rest-seconds";

export function formatRest(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/** Preferencia guardada del descanso; 3 minutos si no hay o no vale. */
export function storedRestSeconds(): number {
  try {
    const value = Number(window.localStorage.getItem(REST_PREF_KEY));
    return value >= 30 && value <= 900 ? value : REST_SECONDS;
  } catch {
    return REST_SECONDS;
  }
}

/**
 * Temporizador de descanso: 3 minutos por defecto, ajustable al
 * vuelo durante la sesión (presets 1/2/3/5 min y ±30 s). El
 * preset elegido queda guardado como preferencia para las
 * próximas series y días. Arranca o se reinicia entre series del ejercicio
 * activo, nunca tras la serie que completa el ejercicio, se puede pausar/cancelar y nunca bloquea reordenar ni
 * marcar la siguiente serie. `startSignal` cambia en cada serie
 * completada.
 */
export function RestTimer({ startSignal, stopSignal = 0, onRunningChange }: { startSignal: number; stopSignal?: number; onRunningChange?: (running: boolean) => void }) {
  const { t } = useTranslation("app");
  const [duration, setDuration] = useState<number>(() => storedRestSeconds());
  const [left, setLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const deadline = useRef<number | null>(null);
  // Señal de parada ya consumida al montar: tras reiniciar un
  // ejercicio, el stopSignal de ese reset sigue en el padre y no
  // debe apagar el descanso nuevo al marcar la Serie 1.
  const seenStopSignal = useRef(stopSignal);

  useEffect(() => {
    if (startSignal === 0) return;
    const seconds = storedRestSeconds();
    setDuration(seconds);
    deadline.current = Date.now() + seconds * 1000;
    setLeft(seconds);
    setPaused(false);
    onRunningChange?.(true);
  }, [startSignal]);

  // Al completar el ejercicio ya no hay descanso entre series:
  // el temporizador se detiene y se oculta.
  useEffect(() => {
    if (stopSignal === seenStopSignal.current) return;
    seenStopSignal.current = stopSignal;
    deadline.current = null;
    setLeft(null);
    setPaused(false);
    onRunningChange?.(false);
  }, [stopSignal]);

  useEffect(() => {
    if (left === null || paused) return;
    const timer = window.setInterval(() => {
      const remaining = deadline.current
        ? Math.max(0, (deadline.current - Date.now()) / 1000)
        : 0;
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        onRunningChange?.(false);
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [left === null, paused]);

  if (left === null) return null;
  const done = left <= 0;

  const togglePause = () => {
    if (paused) {
      deadline.current = Date.now() + left * 1000;
      setPaused(false);
    } else {
      setPaused(true);
    }
  };

  /** Preset: nuevo descanso desde ahora y preferencia guardada. */
  const choosePreset = (seconds: number) => {
    try {
      window.localStorage.setItem(REST_PREF_KEY, String(seconds));
    } catch {
      /* sin almacenamiento, vale para esta sesión */
    }
    setDuration(seconds);
    setLeft(seconds);
    setPaused(false);
    deadline.current = Date.now() + seconds * 1000;
    onRunningChange?.(true);
  };

  /** ±30 s sobre la cuenta en curso, sin tocar la preferencia. */
  const adjust = (delta: number) => {
    const next = Math.min(900, Math.max(0, left + delta));
    setLeft(next);
    if (!paused) deadline.current = Date.now() + next * 1000;
    onRunningChange?.(next > 0);
  };

  return (
    <section className="glass card rest-timer rest-timer-inline" role="timer" aria-label={t("mision.restTitle")}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>{t("mision.restTitle")}</p>
          <div className="rest-clock num">{done ? t("mision.restDone") : formatRest(left)}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {!done && (
            <button type="button" className="chip" onClick={togglePause}>
              {paused ? t("mision.restResume") : t("mision.restPause")}
            </button>
          )}
          <button
            type="button"
            className="chip"
            onClick={() => {
              deadline.current = null;
              setLeft(null);
              setPaused(false);
              onRunningChange?.(false);
            }}
          >
            {t("mision.restCancel")}
          </button>
        </div>
      </div>
      <div className="progress" style={{ marginTop: 12 }}>
        <i style={{ width: `${Math.min(100, Math.max(0, ((duration - left) / duration) * 100))}%` }} />
      </div>
      <div className="chips" style={{ marginTop: 12 }} aria-label={t("mision.restAdjust")}>
        {REST_PRESETS.map((seconds) => (
          <button
            key={seconds}
            type="button"
            className={`chip${seconds === duration ? " accent" : ""}`}
            aria-pressed={seconds === duration}
            onClick={() => choosePreset(seconds)}
          >
            {seconds / 60} min
          </button>
        ))}
        <button type="button" className="chip" onClick={() => adjust(-30)}>
          −30 s
        </button>
        <button type="button" className="chip" onClick={() => adjust(30)}>
          +30 s
        </button>
      </div>
    </section>
  );
}
