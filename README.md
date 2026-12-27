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
| Componentes | **Radix UI** (primitivas accesibles): Toast para notificaciones flotantes, Dialog para la hoja de sesión y la celebración, Switch y Slider en la configuración |
| Backend | Node + Express + TypeScript, endpoints REST con **DTOs validados con Zod** |
| Documentación API | **Swagger / OpenAPI 3** generado desde los DTOs (`/api/docs`, `/api/openapi.json`) |
| Tipos frontend | Generados desde OpenAPI con **openapi-typescript** (`npm run generate:api`) |
| Auth | Google Identity Services (verificación del ID token contra el JWKS de Google) + sesión propia JWT HS256 en cookie httpOnly; modo demo etiquetado mientras no haya Client ID |
| Tests | **Vitest** + `@vitest/coverage-v8` + Testing Library, 69 tests, cobertura medida con umbrales ≥80% |
| Persistencia | **Vercel Blob** privado en producción (gratuito en Hobby), archivo JSON en Docker, memoria en local |
| Despliegue | Vercel (frontend estático + funciones serverless `api/`) y Docker (imagen única) |

## Arquitectura

```
src/                  Frontend React + TypeScript
  components/         ActivityWidget, ExerciseEditor, NegativesSwitch (Radix Switch+Label), Toasts, Icons
  pages/              Login, Quest (Mapa / Misión / Héroe / Ajustes)
  services/           api.ts (cliente tipado) + api-types.ts (GENERADO desde OpenAPI)
  lib/hst.ts          Lógica pura del método HST (compartida y testeada)
server/               Backend Express + TypeScript
  dtos.ts             DTOs Zod: fuente de verdad de la API
  openapi.ts          Especificación OpenAPI generada desde los DTOs + Swagger UI
  auth.ts             Sesión JWT, verificación Google, middleware de rutas securizadas
  repository.ts       Repositorio intercambiable (Vercel Blob / archivo / memoria; Postgres sin tocar endpoints)
  errors.ts           Errores uniformes { error: { code, message } }
  app.ts              Endpoints (mismo app en Vercel y en Docker)
  index.ts            Entrada Docker/local (API + frontend compilado)
api/*.ts              Entradas serverless de Vercel (una por ruta, mismo Express)
tests/                Lógica HST (46) + API/DTO/auth/Swagger (14) + repositorio Blob (5) + switch de negativas (4)
scripts/              write-openapi.ts (paso 1 del codegen)
openapi.json          Especificación generada (versionada)
Dockerfile            Imagen única frontend + backend
```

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

Errores siempre con el mismo formato y código HTTP correcto:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "profile.decond: Number must be less than or equal to 14" } }
```

El cliente muestra esos errores (y los éxitos) como **notificaciones flotantes** (toasts Radix).
Sin sesión, la app solo muestra la página de login y la API responde `401 UNAUTHORIZED`.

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
npm test           # 69 tests: lógica HST + API + repositorio + componentes
npm run coverage   # cobertura Vitest (v8) con umbrales ≥80%
```

Cobertura medida con Vitest (v8) sobre la lógica (`src/lib/hst.ts`): **100% de líneas y
100% de funciones** (92,59% de ramas). Conjunto medido (lógica + backend): **82,9% de líneas
y 87,65% de funciones**, por encima del 80% exigido; `vitest.config.ts` fija umbrales de
80% en líneas y funciones y la suite falla si se baja de ahí.

**Regla del proyecto: todo cambio introducido crea sus tests.** Cada cambio —lógica,
endpoint, DTO, adaptador de persistencia o componente— lleva sus tests de Vitest en el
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
