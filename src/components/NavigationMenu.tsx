import { NavLink } from "react-router";
import { IconAjustes, IconHeroe, IconMapa, IconMision } from "./Icons";

/*
 * Menú de navegación flotante Liquid Glass, como componente propio.
 * Cada destino es una ruta de React Router y el estado activo sale de
 * la ruta actual (NavLink isActive), no de un useState de pestaña.
 */
export const NAV_ITEMS = [
  { to: "/mapa", label: "Mapa", Icon: IconMapa },
  { to: "/mision", label: "Misión", Icon: IconMision },
  { to: "/heroe", label: "Héroe", Icon: IconHeroe },
  { to: "/ajustes", label: "Ajustes", Icon: IconAjustes },
] as const;

export function NavigationMenu() {
  return (
    <nav aria-label="Navegación principal">
      {NAV_ITEMS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => (isActive ? "on" : "")}
          onClick={() => window.scrollTo(0, 0)}
        >
          <Icon />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
