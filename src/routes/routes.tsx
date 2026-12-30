import { Suspense, lazy, useEffect } from "react";
import { type RouteObject } from "react-router";
import { FallbackGate, HomeGate } from "../pages/Landing";
import { RequireAuth } from "./RequireAuth";

/*
 * Mapa de rutas de HST Quest (React Router):
 *
 *   /          landing pública en español; con sesión, a /mision
 *   /en        landing pública en inglés (tarjeta social propia)
 *   /login     página de acceso (pública)
 *   /mapa      Mapa del ciclo        ┐
 *   /mision    Misión del día       │ protegidas: sin sesión → /login
 *   /heroe     Nivel y medallas     │
 *   /ajustes   Cuenta y ciclo       ┘
 *   *          una sola 404: redirige a la estática real
 *              public/404.html (noindex, sin gráfico entre cuatros)
 *
 * Las páginas protegidas se cargan con React.lazy: Vite divide el
 * bundle por ruta y cada página llega solo cuando se visita.
 * En Vercel, vercel.json solo reescribe a index.html las rutas
 * conocidas de la SPA (login, app y /rutina/<código>); cualquier
 * otra URL sirve la 404.html estática con estado 404 real.
 */
const Login = lazy(() =>
  import("../pages/Login").then((m) => ({ default: m.Login }))
);
const QuestLayout = lazy(() =>
  import("./QuestLayout").then((m) => ({ default: m.QuestLayout }))
);
const MapaPage = lazy(() => import("../pages/MapaPage"));
const MisionPage = lazy(() => import("../pages/MisionPage"));
const HeroePage = lazy(() => import("../pages/HeroePage"));
const AjustesPage = lazy(() => import("../pages/AjustesPage"));
const RoutineSharePage = lazy(() => import("../pages/RoutineSharePage"));

/* Una sola 404 en todo el sitio: la estática public/404.html,
   servida por Vercel con estado 404 real y noindex (la mejor
   para SEO, sin gráfico entre los dos cuatros). Si la navegación
   interna de la SPA cae en una ruta desconocida, se sale a esa
   misma página en vez de pintar una segunda 404. */
function StaticNotFound() {
  useEffect(() => {
    if (window.location.pathname !== "/404") {
      window.location.replace("/404");
    }
  }, []);
  return null;
}

export const routes: RouteObject[] = [
  {
    path: "/login",
    element: (
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    ),
  },
  // Enlace de rutina compartida: público para verla; cargar exige sesión.
  { path: "/rutina/:code", element: <RoutineSharePage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: (
          <Suspense fallback={null}>
            <QuestLayout />
          </Suspense>
        ),
        children: [
          { path: "/mapa", element: <MapaPage /> },
          { path: "/mision", element: <MisionPage /> },
          { path: "/heroe", element: <HeroePage /> },
          { path: "/ajustes", element: <AjustesPage /> },
        ],
      },
    ],
  },
  { path: "/", element: <HomeGate /> },
  { path: "/en", element: <HomeGate /> },
  { path: "/index.html", element: <FallbackGate /> },
  { path: "*", element: <StaticNotFound /> },
];
