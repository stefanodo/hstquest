import { lazy } from "react";
import { Navigate, type RouteObject } from "react-router";
import { Login } from "../pages/Login";
import { QuestLayout, RequireAuth } from "./QuestLayout";

/*
 * Mapa de rutas de HST Quest (React Router):
 *
 *   /login     página de acceso (pública)
 *   /mapa      Mapa del ciclo        ┐
 *   /mision    Misión del día       │ protegidas: sin sesión → /login
 *   /heroe     Nivel y medallas     │
 *   /ajustes   Cuenta y ciclo       ┘
 *   /          redirige a /mapa
 *   *          redirige a /mapa
 *
 * Las páginas protegidas se cargan con React.lazy: Vite divide el
 * bundle por ruta y cada página llega solo cuando se visita.
 * En Vercel, vercel.json reescribe todo lo que no es /api a index.html,
 * así que las rutas directas (/mision, /ajustes…) funcionan al recargar.
 */
const MapaPage = lazy(() => import("../pages/MapaPage"));
const MisionPage = lazy(() => import("../pages/MisionPage"));
const HeroePage = lazy(() => import("../pages/HeroePage"));
const AjustesPage = lazy(() => import("../pages/AjustesPage"));

export const routes: RouteObject[] = [
  { path: "/login", element: <Login /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <QuestLayout />,
        children: [
          { path: "/mapa", element: <MapaPage /> },
          { path: "/mision", element: <MisionPage /> },
          { path: "/heroe", element: <HeroePage /> },
          { path: "/ajustes", element: <AjustesPage /> },
        ],
      },
    ],
  },
  { path: "/", element: <Navigate to="/mapa" replace /> },
  { path: "*", element: <Navigate to="/mapa" replace /> },
];
