# Contribuir a HST Quest

HST Quest es un repositorio público de escaparate profesional: el código se
muestra con fines de portfolio, con todos los derechos reservados y sin
licencia de uso, copia o distribución salvo autorización expresa del autor.
Este documento describe el proceso de trabajo del proyecto; no es una
invitación a reutilizar el código.

## Flujo de ramas

El proyecto sigue un flujo tipo GitFlow adaptado a despliegue continuo:

| Rama | Para qué | Despliegue en Vercel |
| --- | --- | --- |
| `main` | Solo código publicado y etiquetado (`vX.Y.Z`) | **Producción**: https://hst-quest.vercel.app |
| `develop` | Integración del trabajo diario y de las features terminadas | Preview automático por push |
| `feature/<nombre>` | Una funcionalidad o corrección, desde `develop` | Preview automático por push |
| `release/x.y.z` | Preparar y estabilizar la siguiente versión, desde `develop` | Preview automático por push |
| `hotfix/x.y.z` | Corrección urgente sobre lo publicado, desde `main` | Preview automático por push |

Reglas:

- Nada llega a `main` sin pasar por una rama `release/x.y.z` (o un
  `hotfix/x.y.z` urgente). En `main` no se trabaja directamente.
- Las ramas `feature/*` nacen de `develop` y vuelven a `develop` al
  terminar. Los nombres son descriptivos y en minúsculas
  (`feature/login-google`, `feature/widget-actividad`).
- La rama `release/x.y.z` se crea solo cuando toca preparar la siguiente
  versión; no se mantiene una rama de release vacía. En ella solo entran
  correcciones, la subida de versión en `package.json`, el cierre del
  CHANGELOG y ajustes de documentación del release.
- Al cerrar una release: se fusiona `release/x.y.z` en `main`, se etiqueta
  `vX.Y.Z`, se crea el release en GitHub con las notas del CHANGELOG y se
  fusiona `main` de vuelta en `develop` para que ninguna corrección se
  pierda.
- Un `hotfix/x.y.z` nace de `main`, se fusiona en `main` con su etiqueta
  `vX.Y.Z` y también de vuelta en `develop` (y en la `release/*` abierta,
  si la hay).
- Cada push a cualquier rama distinta de `main` genera un despliegue
  **Preview** en Vercel con su URL propia, para probar el cambio en un
  entorno real antes de fusionarlo. Producción solo despliega desde `main`.
- El login de Google en Preview exige que el origen esté autorizado en
  Google Cloud Console (orígenes de JavaScript del cliente OAuth). El
  alias estable de `develop`,
  `https://hst-quest-git-develop-stefano-dos-projects.vercel.app`, debe
  estar en esa lista; las URL únicas por despliegue no se autorizan. Sin
  el origen, Google responde `Error 400: origin_mismatch`.

## Versionado

[Versionado Semántico](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.
Un cambio incompatible de la API o del formato de datos sube la mayor;
funcionalidad nueva compatible, la menor; correcciones, el parche. La
versión vive en `package.json` como única fuente de verdad y se refleja en
la página de Ajustes y en la especificación OpenAPI. **Las versiones de
web e iOS van siempre sincronizadas** (regla de Stefano): al subir la
versión se actualizan `package.json` y el `MARKETING_VERSION` de iOS en
todas sus configuraciones, y Ajustes en ambas plataformas la muestra
desde ahí, nunca escrita a mano. Un test de la suite lo vigila. El historial se lleva
en [CHANGELOG.md](CHANGELOG.md) con formato Keep a Changelog: todo cambio
relevante entra en `[Unreleased]` en el mismo commit que lo introduce.

## Tests: regla del proyecto

**Todo cambio introducido crea sus tests en el mismo commit** —lógica,
endpoint, DTO, adaptador de persistencia, componente, store, hook, ruta,
configuración o proceso— manteniendo la cobertura ≥ 80 % de líneas y
funciones. Sin tests, no se sube.

```bash
npm test           # suite completa de Vitest
npm run coverage   # cobertura con umbrales que hacen fallar la suite
npm run build      # typecheck + build de producción
```

Antes de fusionar cualquier rama, la suite y el build deben estar en verde
en local y el despliegue Preview de Vercel debe responder.

## Secretos

Los secretos y los valores de las variables de entorno viven únicamente en
Vercel (cifrados, por entorno: Production y Preview). En el repositorio solo
hay nombres de variables y `.env.example` con valores de ejemplo; cualquier
variante de `.env` está ignorada por `.gitignore`. Nunca se commitea un
valor real.
