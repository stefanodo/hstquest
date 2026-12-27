import * as Dialog from "@radix-ui/react-dialog";
import { observer } from "mobx-react-lite";
import { Suspense, useMemo } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { NavigationMenu } from "../components/NavigationMenu";
import { fmt, kgFor } from "../lib/hst";
import { SetupPage } from "../pages/SetupPage";
import { useStores } from "../stores/context";

/*
 * Layout de la zona securizada: menú de navegación flotante, página de
 * la ruta activa (lazy, con Suspense) y los diálogos globales (hoja de
 * sesión y celebración) que leen de UiStore. Sin quest creada muestra
 * la configuración inicial en cualquier ruta protegida.
 */
export const QuestLayout = observer(function QuestLayout() {
  const { quest, ui } = useStores();
  const location = useLocation();
  const state = quest.state;
  const celebrate = ui.celebrate;
  const sheetSession =
    state && ui.sheetSessionIdx !== null ? quest.sessions[ui.sheetSessionIdx] : null;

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
              <h1>Cargando…</h1>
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
});

/** Ruta protegida: sin sesión redirige a /login guardando el destino. */
export const RequireAuth = observer(function RequireAuth() {
  const { auth } = useStores();
  const location = useLocation();
  if (auth.loading || !auth.config) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>Cargando tu aventura…</h1>
      </div>
    );
  }
  if (!auth.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
});
