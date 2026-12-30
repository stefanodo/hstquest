import { observer } from "mobx-react-lite";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet, useLocation } from "react-router";
import "../i18n";
import { useStores } from "../stores/context";

/*
 * Guardia de rutas protegidas, en su propio módulo ligero: la
 * landing no descarga el layout de la app (diálogos, menú,
 * configuración inicial) hasta que alguien entra de verdad.
 */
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
