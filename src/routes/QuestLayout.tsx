import * as Dialog from "@radix-ui/react-dialog";
import { observer } from "mobx-react-lite";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { NavigationMenu } from "../components/NavigationMenu";
// Lazy: el botón de foto de progreso solo se descarga al celebrar
// una sesión, al abrir el detalle de una sesión completada en el Mapa
// (o al visitar Héroe, que comparte el chunk).
const ProgressPhotoButton = lazy(() =>
  import("../components/ProgressPhotos").then((m) => ({ default: m.ProgressPhotoButton }))
);
import { fmt, kgFor, orderedExercises } from "../lib/hst";
import { SetupPage } from "../pages/SetupPage";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/*
 * Layout de la zona securizada: menú de navegación flotante, página de
 * la ruta activa (lazy, con Suspense) y los diálogos globales (hoja de
 * sesión y celebración) que leen de UiStore. Sin quest creada muestra
 * la configuración inicial en cualquier ruta protegida.
 */
export const QuestLayout = observer(function QuestLayout() {
  const { t, i18n } = useTranslation("app");
  const { t: tc } = useTranslation("common");
  const { quest, ui } = useStores();
  const location = useLocation();
  const state = quest.state;
  const celebrate = ui.celebrate;
  const sheetSession =
    state && ui.sheetSessionIdx !== null ? quest.sessions[ui.sheetSessionIdx] : null;
  /*
   * Última sesión mostrada: al cerrar, UiStore pone el índice a null al
   * instante, pero Radix mantiene la hoja montada mientras dura la
   * animación de salida. Sin retener el contenido, la hoja se vaciaría
   * y colapsaría de golpe en vez de deslizar hacia abajo.
   */
  const [lastSheetSession, setLastSheetSession] = useState<typeof sheetSession>(null);
  useEffect(() => {
    if (sheetSession) setLastSheetSession(sheetSession);
  }, [sheetSession]);
  const shownSheetSession = sheetSession ?? lastSheetSession;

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

  if (!state) return <SetupPage />;

  return (
    <>
      <div className="fade-in" key={location.pathname}>
        <Suspense
          fallback={(
            <div className="login-wrap" style={{ textAlign: "center" }}>
              <p className="eyebrow">HST Quest</p>
              <h1>{tc("loading.plain")}</h1>
            </div>
          )}
        >
          <Outlet />
        </Suspense>
      </div>
      <NavigationMenu />
      <Dialog.Root open={!!sheetSession} onOpenChange={(open) => !open && ui.closeSheet()}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-back" />
          <Dialog.Content className="glass sheet radix-sheet" aria-describedby={undefined}>
            {shownSheetSession && (
              <>
                <div className="grab" />
                <p className="eyebrow">{t("layout.sheetEyebrow", { block: shownSheetSession.block + 1, label: shownSheetSession.neg ? t("blocks.negativesLabel") : t("blocks.repsLabel", { reps: shownSheetSession.reps }) })}</p>
                <Dialog.Title asChild>
                  <h2>{shownSheetSession.isBoss ? (shownSheetSession.neg ? t("blocks.bossNegatives") : t("blocks.boss", { reps: shownSheetSession.reps })) : t("blocks.sessionOf", { step: shownSheetSession.step + 1 })}</h2>
                </Dialog.Title>
                <p>
                  {t("layout.ladder", { pct: shownSheetSession.pct, reps: shownSheetSession.reps })}
                  {state.progress.completed[shownSheetSession.idx]
                    ? t("layout.completedOn", {
                        date: new Date(
                          state.progress.completed[shownSheetSession.idx].date
                        ).toLocaleDateString(
                          i18n.language?.startsWith("en") ? "en-GB" : "es-ES",
                          { day: "numeric", month: "long" }
                        ),
                      })
                    : ""}
                </p>
                {orderedExercises(state.exercises).map((e) => (
                  <div key={e.id} className="wlog">
                    <span>
                      {e.name} <span className="small">· {e.sets}×{shownSheetSession.reps}</span>
                    </span>
                    <b className="num">{fmt(kgFor(e, shownSheetSession)).replace(",", i18n.language?.startsWith("en") ? "." : ",")} kg</b>
                  </div>
                ))}
                {/*
                  Foto de progreso solo en sesiones ya completadas: desde
                  aquí se añade la de una sesión pasada (p. ej. tras
                  borrarla en Héroe) o se sustituye la existente, con el
                  mismo flujo securizado de la celebración.
                */}
                {state.progress.completed[shownSheetSession.idx] && (
                  <div style={{ marginTop: 18 }}>
                    <Suspense fallback={null}>
                      <ProgressPhotoButton
                        origin="sheet"
                        slot={{
                          cycle: state.profile.cycle,
                          block: shownSheetSession.block,
                          session: shownSheetSession.idx,
                        }}
                      />
                    </Suspense>
                  </div>
                )}
                <Dialog.Close asChild>
                  <button type="button" className="btn ghost" style={{ marginTop: 18 }}>{tc("actions.close")}</button>
                </Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={!!celebrate} onOpenChange={(open) => !open && ui.hideCelebrate()}>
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
                {celebrate.photo && (
                  <Suspense fallback={null}>
                    <ProgressPhotoButton slot={celebrate.photo} />
                  </Suspense>
                )}
                <Dialog.Close asChild>
                  <button type="button" className="btn">{t("layout.continueAdventure")}</button>
                </Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});

/** Ruta protegida: sin sesión redirige a /login guardando el destino. */
export const RequireAuth = observer(function RequireAuth() {
  const { t: tc } = useTranslation("common");
  const { auth } = useStores();
  const location = useLocation();
  if (auth.loading || !auth.config) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>{tc("loading.adventure")}</h1>
      </div>
    );
  }
  if (!auth.user) {
    /*
     * Al salir (o caducar) se vuelve a la landing, no al login: el
     * guard reacciona antes que el Shell, así que la marca de salida
     * manda aquí. Quien llega sin sesión a una ruta protegida sí va
     * al login, con su destino guardado para volver tras entrar.
     */
    if (auth.justLeft) return <Navigate to="/" replace />;
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
});
