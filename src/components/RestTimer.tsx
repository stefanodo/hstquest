import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "../i18n";

/** Descanso entre series HST: 3 minutos. */
export const REST_SECONDS = 180;

export function formatRest(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/**
 * Temporizador de descanso de 3 minutos: arranca (o se reinicia)
 * al completar una serie, se puede pausar y cancelar, y nunca
 * bloquea reordenar ni marcar la siguiente serie. `startSignal`
 * cambia en cada serie completada.
 */
export function RestTimer({ startSignal }: { startSignal: number }) {
  const { t } = useTranslation("app");
  const [left, setLeft] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const deadline = useRef<number | null>(null);

  useEffect(() => {
    if (startSignal === 0) return;
    deadline.current = Date.now() + REST_SECONDS * 1000;
    setLeft(REST_SECONDS);
    setPaused(false);
  }, [startSignal]);

  useEffect(() => {
    if (left === null || paused) return;
    const timer = window.setInterval(() => {
      const remaining = deadline.current
        ? Math.max(0, (deadline.current - Date.now()) / 1000)
        : 0;
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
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

  return (
    <section className="glass card rest-timer" role="timer" aria-label={t("mision.restTitle")}>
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
            }}
          >
            {t("mision.restCancel")}
          </button>
        </div>
      </div>
      <div className="progress" style={{ marginTop: 12 }}>
        <i style={{ width: `${Math.min(100, ((REST_SECONDS - left) / REST_SECONDS) * 100)}%` }} />
      </div>
    </section>
  );
}
