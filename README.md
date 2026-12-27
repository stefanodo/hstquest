# HST Quest

App gamificada del método **HST (Hypertrophy-Specific Training)** de Bryan Haycock: ciclo full-body
3×/semana, bloques de 15/10/5 repeticiones con escalera de kilos del 70% al 100% hasta el jefe RM,
bloque opcional de negativas, fase de regeneración (desacondicionamiento de 9–14 días) y reinicio
con +2,5 kg en tren superior / +5 kg en tren inferior. XP, niveles, medallas, racha semanal, widget
«Actividad» estilo Salud de Apple y diseño Liquid Glass.

**En vivo:** https://hst-quest.vercel.app · **API + Swagger:** https://hst-quest.vercel.app/api/docs

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript, diseño Liquid Glass propio |
| Estado frontend | **MobX** (`mobx` + `mobx-react-lite`): stores por dominio con `computed` y reacciones; hooks propios (`useLocalStorage`, `useMediaQuery`, `useOnlineStatus`, `useDebouncedCallback`) |
| Rutas | **React Router**: páginas por ruta con **lazy loading** (`React.lazy` + `Suspense`, bundle dividido por ruta), rutas protegidas y menú de navegación como componente |
| Componentes | **Radix UI** (primitivas accesibles): Toast para notificaciones flotantes, Dialog para la hoja de sesión y la celebración, Switch y Slider en la configuración. Animaciones con **CSS puro** (`translate3d` + opacity, easing suave, `prefers-reduced-motion`): sin librería de animación, el centrado de la hoja vive fuera de `transform` para que la entrada no salte |
| Backend | Node + Express + TypeScript, endpoints REST con **DTOs validados con Zod** |
| Documentación API | **Swagger / OpenAPI 3** generado desde los DTOs (`/api/docs`, `/api/openapi.json`) |
| Tipos frontend | Generados desde OpenAPI con **openapi-typescript** (`npm run generate:api`) |
| Auth | Google Identity Services (verificación del ID token contra el JWKS de Google) + sesión propia JWT HS256 en cookie httpOnly; modo demo etiquetado mientras no haya Client ID |
| Foto del héroe | Subida securizada y optimizada: recorte cuadrado y compresión en el navegador, validación por **magic bytes** y re-codificación a **WebP 512×512 sin EXIF** con **sharp** en el servidor, guardada en privado por cuenta |
| Tests | **Vitest** + `@vitest/coverage-v8` + Testing Library, 148 tests, cobertura medida con umbrales ≥80% |
| Persistencia | **Vercel Blob** privado en producción (gratuito en Hobby), archivo JSON en Docker, memoria en local |
| Despliegue | Vercel (frontend estático + funciones serverless `api/`) y Docker (imagen única) |

## Arquitectura

```
src/                  Frontend React + TypeScript
  stores/             MobX: RootStore + AuthStore, QuestStore, UiStore, ToastStore, contexto useStores
  hooks/              useLocalStorage, useMediaQuery, useOnlineStatus, useDebouncedCallback
  components/         ActivityWidget, DraftForm, ExerciseEditor, HeroAvatar, NavigationMenu, NegativesSwitch, RegenCard, Toasts, Icons
  pages/              Login, SetupPage, MapaPage, MisionPage, HeroePage, AjustesPage (lazy por ruta)
  routes/             routes.tsx (mapa de rutas) + QuestLayout (layout securizado, RequireAuth, diálogos)
  services/           api.ts (cliente tipado) + api-types.ts (GENERADO desde OpenAPI)
  lib/hst.ts          Lógica pura del método HST (compartida y testeada)
  lib/avatar-crop.ts  Matemáticas del recorte cuadrado de la foto (puras y testeadas)
server/               Backend Express + TypeScript
  dtos.ts             DTOs Zod: fuente de verdad de la API
  openapi.ts          Especificación OpenAPI generada desde los DTOs + Swagger UI
  auth.ts             Sesión JWT, verificación Google, middleware de rutas securizadas
  avatar.ts           Foto del héroe: magic bytes, límites y re-codificación sharp sin EXIF
  repository.ts       Repositorio intercambiable (Vercel Blob / archivo / memoria; Postgres sin tocar endpoints)
  errors.ts           Errores uniformes { error: { code, message } }
  app.ts              Endpoints (mismo app en Vercel y en Docker)
  index.ts            Entrada Docker/local (API + frontend compilado)
api/*.ts              Entradas serverless de Vercel (una por ruta, mismo Express)
tests/                Lógica HST (46) + API/DTO/auth/Swagger (15) + repositorio Blob (5) + switch de negativas (4) + stores MobX (25) + hooks (9) + rutas y menú (9) + hoja de sesión (6) + foto del héroe servidor (11) + foto del héroe cliente (10) + login Google (5) + .gitignore (3)
scripts/              write-openapi.ts (paso 1 del codegen)
openapi.json          Especificación generada (versionada)
Dockerfile            Imagen única frontend + backend
```

### Arquitectura de estado: MobX + hooks

El estado compartido vive en **stores MobX por dominio** (`src/stores/`), inyectadas con
contexto React y consumidas con el hook tipado `useStores()`; los componentes que leen
observables se envuelven en `observer` de `mobx-react-lite`.

| Store | Qué guarda | Derivados / reacciones |
| --- | --- | --- |
| `AuthStore` | Configuración de acceso, usuario, carga inicial | `isAuthenticated`, `googleEnabled`, `demoEnabled` |
| `QuestStore` | Estado de la aventura y sincronización con el servidor (debounce 350 ms) | `computed`: sesiones, bloques, nivel, racha, medallas, misión actual, % del ciclo |
| `UiStore` | Pestaña activa, tema, gráfico del widget, hoja de sesión, celebración | `autorun`: persiste preferencias en localStorage, aplica el tema al documento, sincroniza entre pestañas |
| `ToastStore` | Notificaciones flotantes (Radix Toast solo pinta) | — |
| `RootStore` | Raíz: crea las stores y las conecta por callbacks (guardado → toast, 401 → cerrar sesión) | `logout()` coordinado |

**Criterio `useState` vs MobX:** si el estado lo leen varias pantallas, sobrevive a la
navegación entre pestañas o tiene derivados que otros calculan, va a una store. Si es
efímero y de un solo componente —el borrador del formulario de ejercicios, el peso
tecleado, el `busy` del login, la animación de entrada de los anillos— se queda en
`useState`, que es donde menos ceremonia cuesta.

**Hooks propios** (`src/hooks/`), todos usados de verdad en la app:

- `useLocalStorage<T>` — estado persistido y tipado, tolerante a valores corruptos y
  sincronizado entre pestañas (nombre demo recordado en el login).
- `useMediaQuery` / `useIsMobile` — pantalla estrecha para compactar el widget Actividad.
- `useOnlineStatus` — aviso flotante al perder/recuperar la conexión.
- `useDebouncedCallback` — agrupa llamadas seguidas (guardado en servidor sin ráfagas).

### Rutas y lazy loading (React Router)

Cada pestaña es una ruta real, enlazable y recargable:

| Ruta | Página | Acceso |
| --- | --- | --- |
| `/login` | Acceso (Google o demo) | Pública |
| `/mapa` | Mapa del ciclo y widget Actividad | Protegida |
| `/mision` | Misión del día | Protegida |
| `/heroe` | Nivel, medallas y peso | Protegida |
| `/ajustes` | Cuenta, ciclo y ejercicios | Protegida |
| `/` y cualquier otra | Redirige a `/mapa` | — |

- **Rutas protegidas:** `RequireAuth` (`src/routes/QuestLayout.tsx`) redirige a `/login`
  sin sesión, guardando el destino para volver tras entrar; con sesión, `/login`
  redirige a `/mapa`. Sin quest creada, cualquier ruta protegida muestra la
  configuración inicial.
- **Lazy loading:** las cuatro páginas protegidas se importan con `React.lazy` y se
  renderizan bajo `Suspense`; Vite divide el bundle en un chunk por ruta
  (`MapaPage`, `MisionPage`, `HeroePage`, `AjustesPage`) que solo se descarga al visitarla.
- **Menú de navegación:** componente propio `NavigationMenu` (flotante Liquid Glass)
  con `NavLink`; el estado activo sale de la ruta actual, no de un estado de pestaña.
- **Rutas directas en Vercel:** `vercel.json` reescribe todo lo que no empieza por
  `/api/` a `index.html`, así que recargar en `/mision` o compartir el enlace funciona
  sin romper la API ni Swagger.

### Flujo de DTOs: backend → Swagger → frontend

1. El backend define los DTOs con **Zod** en `server/dtos.ts` y valida cada petición con ellos.
2. `server/openapi.ts` genera la especificación **OpenAPI** desde esos mismos DTOs
   (`@asteasolutions/zod-to-openapi`); la UI de **Swagger** vive en `/api/docs`.
3. `npm run generate:api` escribe `openapi.json` y regenera los tipos TypeScript del frontend
   en `src/services/api-types.ts` con **openapi-typescript**. El frontend consume esos tipos
   generados en `src/services/api.ts`; no hay DTOs escritos a mano duplicados.

Si cambias un DTO en el backend, ejecuta `npm run generate:api` y el frontend queda tipado al día.

### Endpoints

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| GET | `/api/health` | — | Estado del servicio |
| GET | `/api/docs` | — | Swagger UI |
| GET | `/api/openapi.json` | — | Especificación OpenAPI |
| GET | `/api/auth/config` | — | Client ID de Google y si el demo está activo |
| POST | `/api/auth/google` | — | Entrar con Google (`{ credential }`) |
| POST | `/api/auth/demo` | — | Entrar en modo demo (`{ name }`) |
| POST | `/api/auth/logout` | — | Cerrar sesión |
| GET | `/api/auth/me` | Cookie | Usuario de la sesión |
| GET | `/api/state` | Cookie | Estado de la quest de la cuenta |
| PUT | `/api/state` | Cookie | Guardar estado (DTO validado) |
| DELETE | `/api/state` | Cookie | Reiniciar la quest |
| POST | `/api/avatar` | Cookie | Subir la foto del héroe (multipart, campo `avatar`) |
| GET | `/api/avatar` | Cookie | Foto del héroe (solo su dueño, sin URL pública) |
| DELETE | `/api/avatar` | Cookie | Quitar la foto propia |

Errores siempre con el mismo formato y código HTTP correcto:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "profile.decond: Number must be less than or equal to 14" } }
```

El cliente muestra esos errores (y los éxitos) como **notificaciones flotantes** (toasts Radix).
Sin sesión, la app solo muestra la página de login y la API responde `401 UNAUTHORIZED`.

### Foto del héroe: subida securizada y optimizada

Como en las apps profesionales, en la página **Héroe** (y visible también en la cabecera
del Mapa y en la fila de cuenta de Ajustes):

**Precedencia de la foto mostrada:**

1. **Foto propia** subida por el usuario: manda siempre.
2. **Foto de perfil de Google**: al hacer login con Google, el claim `picture` del ID
   token se guarda en el perfil y es la foto por defecto al conectar la cuenta.
3. **Placeholder con iniciales**: en demo sin foto, o si Google no trae foto.

Quitar la foto propia **restaura la de Google**, no el placeholder. El flujo funciona
igual en modo demo (foto por cuenta demo) que con Google.

**En el móvil**, el selector permite elegir de **Archivos**, de la **fototeca** o hacer
una foto con la **cámara**: es un `input[type=file]` con `accept="image/*"` y **sin**
atributo `capture`, para que la hoja nativa de iOS/Android ofrezca las tres opciones.

**Flujo de subida securizado:**

1. **Cliente:** recorte cuadrado con arrastre y zoom (diálogo Radix) y compresión en el
   navegador a 512×512 (WebP, o JPEG si el navegador no codifica WebP). El original
   gigante nunca sale del dispositivo. Estados de carga y errores con toast.
2. **Servidor:** endpoint autenticado (`401` sin sesión), multipart con límite de
   5 MB, validación del formato real por **magic bytes** (JPEG/PNG/WebP; no se fía de
   la extensión ni del Content-Type), límite de 40 MP anti bomba de descompresión y
   lado mínimo de 64 px.
3. **Re-codificación con sharp:** auto-orienta desde el EXIF y lo descarta (sin GPS ni
   metadatos), recorta a cuadrado 512×512 y emite WebP calidad 82. Lo guardado nunca
   es el archivo original del usuario.
4. **Almacenamiento privado por cuenta:** nombre generado por el servidor
   (`hst-quest/avatars/<cuenta>.webp` + metadatos JSON en el Blob privado; base64 en
   el archivo JSON de Docker). La foto se sirve solo a su dueño autenticado en
   `GET /api/avatar` (ETag, `Cache-Control: private`, `nosniff`), nunca con URL pública.

## Desarrollo local

```bash
npm install
npm run dev:api   # backend en http://localhost:3001 (tsx, recarga en caliente)
npm run dev       # frontend Vite con proxy /api -> :3001
```

Sin variables de entorno funciona en **modo demo** (entrar con un nombre).

## Docker

El mismo backend (y el frontend compilado) en una imagen única, con persistencia en volumen:

```bash
docker compose up --build
# http://localhost:3001  ·  Swagger en http://localhost:3001/api/docs
```

> Nota honesta: **Docker no corre en Vercel**. En Vercel el backend vive como funciones
> serverless (`api/*.ts`) compartiendo el mismo código Express/DTOs; el Dockerfile es
> para local o cualquier host con Docker.

## Tests y cobertura

```bash
npm test           # 148 tests: lógica HST + API + repositorio + componentes + stores MobX + hooks + rutas + foto del héroe
npm run coverage   # cobertura Vitest (v8) con umbrales ≥80%
```

Cobertura medida con Vitest (v8): lógica (`src/lib/hst.ts`) **100% de líneas y 100% de
funciones**; stores MobX (`src/stores/`) **99,38% de líneas y 98,55% de funciones**; hooks
(`src/hooks/`) **96,87% de líneas y 96% de funciones**. Conjunto medido (lógica + stores +
hooks + backend): **90,09% de líneas y 93,17% de funciones**, por encima del 80% exigido;
`vitest.config.ts` fija umbrales de 80% en líneas y funciones y la suite falla si se baja
de ahí. Cada store tiene sus tests dedicados (estado inicial, acciones, `computed` y
reacciones `autorun`), cada hook los suyos con `renderHook` de Testing Library, y las
rutas los suyos: redirección a `/login` sin sesión, páginas lazy por ruta y menú con
estado activo según la ruta.

**Regla del proyecto: todo cambio introducido crea sus tests.** Cada cambio —lógica,
endpoint, DTO, adaptador de persistencia, componente, store, hook o ruta— lleva sus tests de Vitest en el
mismo commit, manteniendo la cobertura ≥80% de líneas y funciones. Sin tests, no se sube.

## Activar el login real con Google

El flujo completo está implementado; solo falta un OAuth Client ID que debe crear el dueño
del proyecto (no se puede generar desde el código):

1. Entra en [Google Cloud Console](https://console.cloud.google.com/apis/credentials) y crea
   (o elige) un proyecto.
2. Configura la **pantalla de consentimiento OAuth** (tipo externo, nombre «HST Quest»).
3. En **Credenciales → Crear credenciales → ID de cliente de OAuth**, tipo **Aplicación web**.
4. En **Orígenes autorizados de JavaScript** añade:
   - `https://hst-quest.vercel.app`
   - `http://localhost:5173` (desarrollo con Vite) y `http://localhost:3001` (Docker)
5. Copia el **Client ID** y define en Vercel (Settings → Environment Variables) y/o en Docker:
   - `GOOGLE_CLIENT_ID=<tu-client-id>`
   - `AUTH_SECRET=<secreto largo y aleatorio>` (firma las sesiones; sin él son efímeras)
   - Opcional: `ALLOW_DEMO_AUTH=true` si quieres mantener el modo demo junto a Google
     (por defecto, con Google configurado el demo se desactiva).
6. Redeploy. La página de login mostrará el botón oficial de Google y el backend verificará
   cada ID token contra las claves públicas de Google (firma, emisor, audiencia y caducidad).

Variables de ejemplo en `.env.example`. Nunca se versiona un `.env` real.

## Persistencia

En producción los datos viven en **Vercel Blob** (store privado `hst-quest-data`, región
`fra1`, conectado al proyecto: Vercel inyecta `BLOB_READ_WRITE_TOKEN`). Un JSON privado por
usuario y por estado (`hst-quest/users/…`, `hst-quest/states/…`), así que el progreso
sobrevive a cold starts y redeploys. En el plan Hobby Blob es gratuito dentro de sus
límites (1 GB, 10.000 operaciones simples y 2.000 avanzadas al mes) y **sin facturación
por exceso**: si se superan, el acceso se bloquea hasta el siguiente ciclo, no se cobra.
En Docker se usa **archivo JSON con volumen** (`DATA_FILE=/data/hst-quest.json`) y en local
sin variables, memoria. La interfaz `Repository` (`server/repository.ts`) permite cambiar a
Postgres sin tocar los endpoints cuando el volumen lo pida.

## Despliegue en Vercel

Proyecto `hst-quest`: Vite compila el frontend a `dist/` y las funciones `api/*.ts` sirven el backend
como funciones serverless, todo bajo https://hst-quest.vercel.app.

El código vive en el repo privado `stefanodo/hstquest`, conectado al proyecto de Vercel
desde el 27 de diciembre de 2026: **despliegue continuo activo**, cada push a la rama de
producción `main` despliega automáticamente en https://hst-quest.vercel.app (configuración
de build en `vercel.json`). Este párrafo llegó con el commit de prueba que verificó el
despliegue automático desde GitHub.

## Versiones del proyecto

- **Muse:** espacio HST Quest dentro de Muse (datos por persona).
- **Web (este repo):** https://hst-quest.vercel.app
- **App Store (futuro):** versión nativa con Apple Health/HealthKit; la web no puede leer Health,
  por eso el peso corporal se registra a mano.
