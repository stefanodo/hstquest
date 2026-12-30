import { Suspense, lazy } from "react";
import { type RouteObject } from "react-router";
import { FallbackGate, HomeGate } from "../pages/Landing";
import { NotFound } from "../pages/NotFound";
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
 *   *          página 404 propia (es/en), con salida a la landing
 *              y enlace al método; nunca al login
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
  { path: "*", element: <NotFound /> },
];
