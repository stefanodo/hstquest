import { observer } from "mobx-react-lite";
import { useEffect, useRef } from "react";
import { BrowserRouter, useNavigate, useRoutes } from "react-router";
import i18n from "./i18n";
import { ToastProvider } from "./components/Toasts";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import { routes } from "./routes/routes";
import { ApiClientError } from "./services/api";
import { StoresProvider, useStores } from "./stores/context";

/**
 * Raíz de la app: stores MobX + React Router.
 * Sin sesión, las rutas protegidas redirigen a /login (RequireAuth);
 * con sesión, cada pestaña es una ruta con lazy loading.
 */
const Shell = observer(function Shell() {
  const { auth, quest, ui, toast } = useStores();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const wasOnline = useRef(true);
  const element = useRoutes(routes);

  useEffect(() => {
    (async () => {
      try {
        await auth.bootstrap();
        if (auth.isAuthenticated) await quest.load();
      } catch (e) {
        toast.push(
          "err",
          e instanceof ApiClientError ? e.message : i18n.t("connection.serverError")
        );
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* El tema guardado en la cuenta manda sobre la preferencia local. */
  useEffect(() => {
    if (quest.state?.theme) ui.setTheme(quest.state.theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.state?.theme]);

  /* Igual la unidad de peso: la de la cuenta manda (kg si no hay). */
  useEffect(() => {
    if (quest.state?.weightUnit) ui.setWeightUnit(quest.state.weightUnit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.state?.weightUnit]);

  /*
   * Flujo exacto: al salir (o caducar la sesión) se vuelve a la
   * landing, no al login. Solo reacciona a la transición de dentro
   * a fuera; quien llega sin sesión a una ruta protegida lo manda
   * RequireAuth al login con su destino, y quien llega a la raíz
   * se queda en la landing.
   */
  const wasAuthenticated = useRef(false);
  useEffect(() => {
    if (auth.user) {
      wasAuthenticated.current = true;
      return;
    }
    if (!auth.loading && wasAuthenticated.current) {
      wasAuthenticated.current = false;
      const path = window.location.pathname;
      if (path !== "/" && path !== "/login") navigate("/", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.loading, auth.user]);

  /* Aviso flotante si se pierde/recupera la conexión. */
  useEffect(() => {
    if (!online && wasOnline.current) {
      toast.push("err", i18n.t("connection.offline"));
    } else if (online && !wasOnline.current) {
      toast.push("ok", i18n.t("connection.online"));
    }
    wasOnline.current = online;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  return (
    <>
      <div className="ambient" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div id="app">{element}</div>
    </>
  );
});

export default function App() {
  return (
    <StoresProvider>
      <ToastProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </ToastProvider>
    </StoresProvider>
  );
}
