import { NavLink } from "react-router";
import { useTranslation } from "react-i18next";
import "../i18n";
import { IconAjustes, IconHeroe, IconMapa, IconMision } from "./Icons";

/*
 * Menú de navegación flotante Liquid Glass, como componente propio.
 * Cada destino es una ruta de React Router y el estado activo sale de
 * la ruta actual (NavLink isActive), no de un useState de pestaña.
 */
/*
 * `label` conserva el nombre en español por compatibilidad; lo que
 * se pinta es la traducción de `labelKey` (namespace common).
 */
export const NAV_ITEMS = [
  { to: "/mapa", label: "Mapa", labelKey: "nav.mapa", Icon: IconMapa },
  { to: "/mision", label: "Misión", labelKey: "nav.mision", Icon: IconMision },
  { to: "/heroe", label: "Héroe", labelKey: "nav.heroe", Icon: IconHeroe },
  { to: "/ajustes", label: "Ajustes", labelKey: "nav.ajustes", Icon: IconAjustes },
] as const;

export function NavigationMenu() {
  const { t } = useTranslation("common");
  return (
    <nav aria-label={t("nav.ariaLabel")}>
      {NAV_ITEMS.map(({ to, labelKey, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => (isActive ? "on" : "")}
          onClick={() => window.scrollTo(0, 0)}
        >
          <Icon />
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
