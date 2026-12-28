import { lazy } from "react";
import { type RouteObject } from "react-router";
import { FallbackGate, HomeGate } from "../pages/Landing";
import { Login } from "../pages/Login";
import { QuestLayout, RequireAuth } from "./QuestLayout";

/*
 * Mapa de rutas de HST Quest (React Router):
 *
 *   /          landing pública en español; con sesión, a /mision
 *   /en        landing pública en inglés (tarjeta social propia)
 *   /contacto  contacto, recomendaciones y otros proyectos (pública)
 *   /en/contact  la misma en inglés
 *   /login     página de acceso (pública)
 *   /mapa      Mapa del ciclo        ┐
 *   /mision    Misión del día       │ protegidas: sin sesión → /login
 *   /heroe     Nivel y medallas     │
 *   /ajustes   Cuenta y ciclo       ┘
 *   *          a la raíz: sin sesión, la landing; con sesión, la misión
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
const ContactoPage = lazy(() => import("../pages/ContactoPage"));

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
  { path: "/", element: <HomeGate /> },
  { path: "/en", element: <HomeGate /> },
  { path: "/contacto", element: <ContactoPage /> },
  { path: "/en/contact", element: <ContactoPage /> },
  { path: "/index.html", element: <FallbackGate /> },
  { path: "*", element: <FallbackGate /> },
];
