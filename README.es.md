# HST Quest

<p align="center"><img src="brand/hst-quest-logo-oscuro.svg" alt="HST Quest" width="160" height="160"></p>

**Idioma:** [English](README.md) · **Español**

**Versión actual: v1.11.11** · [Demo en vivo](https://hstquest.com) ·
[API y Swagger](https://hstquest.com/api/docs) ·
[Changelog](CHANGELOG.md)

Aplicación web gamificada del método **HST (Hypertrophy-Specific Training)** de
Bryan Haycock. Convierte un ciclo de hipertrofia de 6–8 semanas en una aventura
con mapa, misiones diarias, XP, niveles y medallas, sin perder el rigor del
método: cargas calculadas sesión a sesión, progresión automática entre ciclos y
fase de regeneración obligatoria.

Proyecto full-stack de principio a fin —frontend React, backend Express con
contrato OpenAPI, autenticación real con Google, persistencia en la nube,
Docker, despliegue continuo y una suite de 457 tests con umbrales de
cobertura— construido como producto real en producción y escaparate técnico.

## Tabla de contenidos

- [El método HST](#el-método-hst)
- [Qué hace la app](#qué-hace-la-app)
- [Stack](#stack)
- [Arquitectura](#arquitectura)
- [Decisiones técnicas](#decisiones-técnicas)
- [API](#api)
- [Autenticación y foto del héroe](#autenticación-y-foto-del-héroe)
- [Desarrollo local](#desarrollo-local)
- [Variables de entorno](#variables-de-entorno)
- [Scripts](#scripts)
- [Tests y cobertura](#tests-y-cobertura)
- [Seguridad](#seguridad)
- [Despliegue](#despliegue)
- [Versionado y releases](#versionado-y-releases)
- [Flujo de ramas y contribución](#flujo-de-ramas-y-contribución)
- [Estructura del proyecto](#estructura-del-proyecto)
- [App iOS SwiftUI nativa](#app-ios-swiftui-nativa)
- [Roadmap](#roadmap)
- [Soporte](#soporte)
- [Licencia](#licencia)

## El método HST

HST es un método de hipertrofia basado en ciclos completos, no en sesiones
sueltas:

- Entrenamiento **full-body 3 veces por semana**, 1–2 series por ejercicio
  (la app permite elegir 1, 2 o 3), subiendo la carga en cada sesión.
- Bloques de dos semanas por rango de repeticiones: **15, 10 y 5**, con una
  escalera del 70 % al 100 % que culmina en el máximo del bloque (15RM, 10RM
  y 5RM) en la sexta sesión.
- Bloque opcional de **negativas** (semanas 7–8) y variante corta 10/5.
- El Mapa muestra el calendario real en el recorrido, con fechas:
  entreno fijo lunes, miércoles y viernes, martes y jueves descanso y
  sábado/domingo fin de semana. Empezar a mitad de semana estira el
  bloque los días calendario que necesite (inicio miércoles: sesión,
  descanso, sesión, fin de semana, sesión…). Descansos y fines de
  semana no son sesiones ni dan XP. La siguiente sesión queda
  **deshabilitada hasta su día planeado** (fecha local): no se marcan
  series ni se completa antes. Si el día planeado pasa sin entrenar,
  la sesión queda disponible/atrasada: no se pierde ni se salta. Al
  terminarla, el calendario se recalcula desde su fecha real de
  finalización: la siguiente se planea el primer
  lunes/miércoles/viernes dejando al menos un día calendario de
  descanso (lunes → miércoles; martes → viernes; miércoles →
  viernes; jueves → lunes; viernes → lunes; sábado → lunes;
  domingo → miércoles). Las sesiones completadas conservan su fecha
  real histórica; solo se mueve el futuro. Martes, jueves y fin de
  semana no son descanso estricto obligatorio: se puede hacer Cardio, estiramientos, ejercicio suave o descanso, idealmente sin cargar peso.
- **Desacondicionamiento estratégico**: 9–14 días de descanso total para que
  el músculo recupere sensibilidad a cargas menores.
- Al reiniciar, los máximos suben **+2,5 kg en tren superior y +5 kg en tren
  inferior** y la escalera vuelve a empezar, más arriba.

## Qué hace la app

- **Landing pública** como primera vista antes de la app — «HST sin la
  libreta»: kilos calculados, ciclo gamificado y Apple Health,
  comparativa libreta contra app, plan gratis destacado y Plus después,
  con SEO y metadatos sociales. Con sesión se salta y se entra directo a
  la misión.
- **Página 404 propia** en español e inglés: la ruta desconocida
  muestra «Esta serie no existe» con los anillos de actividad
  (15 · 10 · 5) como cero entre los dos cuatros, con el mismo hueco
  a cada lado, salida a la landing y enlace al método HST; nunca al
  login.
- **SEO en hstquest.com**: `robots.txt` y `sitemap.xml` apuntan al
  dominio propio, el canonical y los metadatos sociales también —al compartir
  el enlace se ve una tarjeta Open Graph grande en el idioma de la
  URL (español en la raíz, inglés en
  [hstquest.com/en](https://hstquest.com/en), generada en
  `https://hstquest.com/og-2027.png` y `og-en-2027.png`) sin rastro
  del alias de Vercel— y una
  página pública estática explica el método HST en
  [hstquest.com/metodo-hst](https://hstquest.com/metodo-hst), enlazada
  desde la landing. El posicionamiento apunta a la intención de
  métodos de entrenamiento, fitness y musculación (método HST,
  hipertrofia, rutina full body de 3 días, carga progresiva,
  Boost frente a Pro) con contenido útil en landing y páginas del
  método, sin keyword stuffing ni páginas puerta. El HTML de la
  landing lleva un prerender idéntico al hero antes del JS (CSS
  crítico acotado que replica fondo ambient, cabecera, hero y
  teléfono, fuente del sistema y tema guardado antes del primer
  pintado: sin página fantasma, sin salto de layout ni efectos
  sobre el color de los botones), las URL
  desconocidas devuelven una 404 estática real (solo reescriben a
  la app las rutas SPA conocidas, rutinas compartidas incluidas),
  login y layout de la app cargan lazy por ruta con chunks vendor
  cacheables de React/MobX/i18n, y una página editorial separada,
  enlazada desde el método con tarjeta visible y enlaces sin subrayado, compara el culturismo clásico
  —Arnold, Mr. Olympia y el Arnold Classic— frente a HST, sin
  afiliación ni imágenes. App, login y
  rutinas compartidas llevan `X-Robots-Tag: noindex`. El sitio está
  verificado en Google Search Console (Bing importado desde ahí);
  envía `https://hstquest.com/sitemap.xml` tras cambios de contenido.
- **Español e inglés en todo**: landing, página del método, web app y
  app iOS autodetectan el idioma del navegador/sistema (español por
  defecto) y ofrecen selector manual ES/EN que fuerza el idioma y
  persiste. La web usa i18next con claves semánticas tipadas
  (`src/i18n/locales/{es,en}`); iOS, String Catalogs nativos. La
  estructura está lista para añadir italiano después. Las versiones de
  web e iOS van siempre sincronizadas, vigilado por un test.
- **Unidad de peso kg/libras**: switch en Ajustes (web e iOS, también
  en el setup) con kg por defecto e independiente del idioma: en
  inglés no se fuerzan libras, manda el switch. La preferencia viaja
  en el estado de la cuenta y se sincroniza entre web e iOS. Por
  dentro todo sigue en kg canónicos (cálculos HST, redondeo de
  discos y Apple Health intactos); la conversión es solo de
  presentación y entrada (1 kg = 2,20462 lb, cargas a la media
  libra). En iOS, cambiar de idioma en Ajustes se refleja al
  instante, sin cerrar y reabrir la app.
- **Configuración del héroe y del ciclo**: ejercicios con sus máximos
  15RM/10RM/5RM, variante completa o corta, negativas sí/no, días de
  regeneración y series por ejercicio, con un ejemplo incluido para empezar.
- **Mapa del ciclo** con nodos de sesión y «jefes RM» al final de cada bloque.
- **Misión del día** con los kilos exactos de la escalera y series marcables
  que se guardan en el servidor asociadas a tu cuenta.
- **Gamificación**: XP, niveles, medallas, racha semanal y celebración al
  completar cada sesión.
- **Widget «Actividad»** estilo Salud de Apple: tres anillos animados
  (ciclo, semana y nivel/XP) y gráfico animado Semana · Ciclo · Peso,
  calculado desde las sesiones y registros reales. En tiempo real:
  cada serie marcada mueve los anillos al instante por la fracción
  de la sesión en curso (también en Misión, en compacto junto a las
  series), sin esperar a completar la sesión; el XP real y el nivel
  solo cambian al completar, como siempre.
- **Héroe**: nivel, medallas, historial y registro manual de peso corporal
  con su curva; foto del héroe propia o la de tu cuenta de Google.
- **Medallas 3D** de esmalte y metal, estilo premios de Fitness, en web e
  iOS: doce en rejilla de tres por fila —Primera misión, Cazajefes,
  Escalera perfecta, En racha, Ciclo completo, Renacido, Semana perfecta
  (3 sesiones en una semana), Negativas superadas, Tonelaje (10.000 kg
  movidos, acumulado entre ciclos), Archivo vivo (6 fotos de progreso),
  Nivel 10 y Veterano (3 ciclos completados)—, cada una con su forma
  (círculo, escudo o hexágono) y su esmalte. Sin conseguir, solo el
  contorno gris; al ganarla se enciende el esmalte. Al tocar una ganada
  se abre en grande y se gira con el dedo o el ratón (3D real en iOS):
  la medalla tiene **grosor fino con canto liso metálico** (sin
  estrías, la mitad del primer intento grueso) para que de canto no
  se vea plana, el brillo se mueve con el giro y, al dar la vuelta,
  el reverso —con la forma de cada medalla, círculo, escudo o
  hexágono— es **gris metálico con las letras grabadas**, el nombre
  de la medalla y la fecha en que se consiguió.
  La fecha se registra al ganarla (`medals` en el estado, permanente
  entre ciclos); una medalla ya ganada antes del registro se muestra
  sin fecha, nunca se inventa. Soft y hard reset borran medallas y
  tonelaje con el resto del progreso. La ventana de la medalla en
  grande cabe entera en la pantalla del móvil sin scroll —medalla,
  nombre, «Dar la vuelta» y cierre de cristal en el área segura,
  por encima de la barra de pestañas— con halo del color de su
  esmalte; en la web se monta en un portal sobre `<body>` para que
  ningún contenedor animado la ancle a la página.
- **Fotos de progreso de cuerpo completo**: al completar cada sesión, la
  celebración ofrece tomar la foto de esa sesión (omisible y sustituible);
  el detalle de una sesión ya completada en el Mapa ofrece lo mismo, para
  añadir la foto de una sesión pasada —p. ej. tras borrarla— o sustituirla.
  En Héroe se montan en un carrusel deslizable en orden cronológico, con la
  primera foto fija al inicio y las siguientes desplazándose junto a ella
  para comparar siempre contra la primera, con su
  etiqueta de ciclo, bloque, sesión y fecha; clic para ampliar en visor con
  anterior/siguiente y borrado. La comparación antes/después la da el
  propio carrusel con la primera foto fija, sin sección duplicada. Sin
  fotos todavía, la
  sección muestra el mismo cuadro con un marco vacío que explica que al
  finalizar la sesión podrás agregar la foto de fin de sesión y mantener
  un archivo fotográfico de progreso. Privadas por cuenta,
  con el mismo flujo securizado que la foto del héroe.
- **Regeneración y continuidad**: cuenta atrás del descanso y arranque del
  ciclo siguiente con los máximos incrementados, conservando progreso, XP y
  medallas.
- **Soft reset y hard reset** en Ajustes, en web e iOS, con confirmación
  que dice qué se conserva y qué se pierde. **Soft reset**: vuelta prístina
  al bloque 1 (ciclo 1, sesión 1) conservando héroe, configuración del
  ciclo, ejercicios con series y máximos exactos, apariencia y foto de
  perfil; borra sesiones y series marcadas, XP, nivel, medallas, racha,
  peso corporal e historial y fotos de progreso. **Hard reset**: día 0,
  borra también ejercicios, máximos y configuración y vuelve a la
  configuración inicial; la cuenta y la foto de perfil se conservan.
  Ningún guardado en vuelo puede resucitar el progreso borrado: antes de
  reiniciar se cancela el coalescido y se espera al que ya viaje.
- **Supresión de cuenta**: Ajustes en web e iOS lleva **Eliminar mi
  cuenta y mis datos**: solo desde un botón en la sección de reinicios, al
  final de Ajustes, nunca en la tarjeta de cuenta de arriba, donde resultaba
  muy agresivo, con un diálogo de
  confirmación (escribir BORRAR CUENTA, igual en web e iOS) el servidor borra el usuario, el
  estado de la quest, la foto del héroe y las fotos de progreso
  (`DELETE /api/account`) y cierra la sesión, sin vuelta atrás. La
  confirmación por correo al titular queda preparada
  (`server/email.ts`): se activa configurando un proveedor transaccional
  (`RESEND_API_KEY` + `EMAIL_FROM` en Vercel y redeploy después: los
  despliegues anteriores nunca ven las variables nuevas); hasta
  entonces no se envía nada y el borrado nunca depende del correo.
  Un envío fallido o sin configurar deja su motivo en los logs.
- **Diseño Liquid Glass** propio: superficies translúcidas con blur, brillos
  especulares, fondo ambiental, navegación flotante, cajas alineadas a un
  mismo margen y modos claro y oscuro.

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript, diseño Liquid Glass propio |
| Estado | **MobX** (`mobx` + `mobx-react-lite`): stores por dominio, `computed`, reacciones `autorun`; hooks propios |
| Rutas | **React Router** con rutas protegidas y **lazy loading** por página (`React.lazy` + `Suspense`) |
| i18n | **i18next** + **react-i18next** + **i18next-browser-languagedetector** en web; **String Catalogs** nativos (`.xcstrings`) en iOS |
| Componentes | **Radix UI** (primitivas accesibles): Toast, Dialog, Switch, Slider, Label; animaciones CSS puras |
| Backend | Node + Express + TypeScript, REST con **DTOs validados con Zod 4** |
| Contrato API | **Swagger / OpenAPI 3** generado desde los DTOs; tipos del frontend generados con **openapi-typescript** |
| Auth | Google Identity Services + verificación del ID token contra el JWKS de Google; sesión JWT HS256 en cookie `httpOnly` |
| Fotos | Recorte/compresión en el navegador; validación por **magic bytes** y re-codificación a WebP sin EXIF con **sharp** (héroe 512×512; progreso encajada en 1080×1440 sin recortar) |
| Persistencia | **Vercel Blob** privado en producción; archivo JSON en Docker; memoria en local. Repositorio intercambiable |
| Tests | **Vitest** + Testing Library + cobertura v8: 457 tests, umbrales ≥ 80 % |
| Despliegue | Vercel (frontend estático + funciones serverless) con despliegue continuo desde GitHub; imagen **Docker** única para local u otro host |

### Traducciones: tecnología i18n y control

Español e inglés en landing, página del método, web app e iOS, con la
estructura lista para italiano después.

- **Web — i18next**: `i18next` + `react-i18next` +
  `i18next-browser-languagedetector`, configurado en
  `src/i18n/index.ts`. Los recursos viven en
  `src/i18n/locales/{es,en}/{common,landing,app}.ts` (namespaces:
  compartido, landing pública y app con sesión) con **claves
  semánticas tipadas contra el recurso español**: una clave ausente o
  mal escrita no compila, y el test de paridad falla si a un idioma le
  falta una clave o la deja vacía.
- **Detección y control manual**: el detector lee primero el idioma
  de la URL (`/en` es la landing en inglés, la raíz en español),
  después la elección guardada (`localStorage`, clave
  `hst-quest-language`) y el idioma del navegador, y cae a español.
  El selector ES/EN (cabecera de la landing y Ajustes) fuerza el
  idioma y lo persiste entre visitas; en la landing lleva además a
  la URL de cada idioma, para que al compartir salga la tarjeta
  social en ese idioma. `document.documentElement.lang` sigue al
  idioma activo. La landing y la página del método son estáticas
  por idioma (`/`, `/en`, `/metodo-hst`, `/en/hst-method`) con
  alternates `hreflang` cruzados y sitemap bilingüe.
- **iOS — String Catalogs**: catálogos nativos `.xcstrings`
  (`Localizable.xcstrings`, `InfoPlist.xcstrings`) con español como
  idioma de desarrollo; se autodetecta el idioma del sistema y en
  Ajustes hay Automático / Español / English, persistente y aplicado
  sin reiniciar.
- **Añadir un idioma** (p. ej. italiano): crear
  `src/i18n/locales/it/{common,landing,app}.ts` con la misma forma
  tipada, sumar `it` a `SUPPORTED_LANGUAGES` y a `resources` en
  `src/i18n/index.ts`, añadir la página estática del método con su
  `hreflang` y la localización `it` en los catálogos iOS. Nada más.

## Arquitectura

```mermaid
flowchart LR
  subgraph Cliente
    UI[React 19 + MobX + React Router]
  end
  subgraph Servidor
    API[Express + DTOs Zod 4]
    OAS[OpenAPI / Swagger]
    REPO[Repository]
  end
  UI -->|REST tipado, cookie de sesión| API
  API --> REPO
  REPO --> BLOB[(Vercel Blob privado)]
  REPO --> FILE[(Archivo JSON / Docker)]
  API -. genera .-> OAS
  OAS -. codegen de tipos .-> UI
  UI -->|ID token| GOOGLE[Google Identity Services]
  API -->|verifica firma| JWKS[JWKS de Google]
```

El mismo código Express corre en los dos entornos: en Vercel como funciones
serverless (`api/*.ts`, una entrada por ruta) y en Docker/local como servidor
único que también sirve el frontend compilado. Docker no corre en Vercel; es
la vía para local o cualquier host con Docker.

### Estado: MobX + hooks

El estado compartido vive en **stores MobX por dominio** (`src/stores/`),
inyectadas con contexto React y consumidas con el hook tipado `useStores()`;
los componentes que leen observables se envuelven en `observer`.

| Store | Qué guarda | Derivados / reacciones |
| --- | --- | --- |
| `AuthStore` | Configuración de acceso, usuario, carga inicial | `isAuthenticated`, `googleEnabled` |
| `QuestStore` | Estado de la aventura y sincronización con el servidor (debounce 350 ms) | `computed`: sesiones, bloques, nivel, racha, medallas, misión actual, % del ciclo |
| `UiStore` | Tema, gráfico del widget, hoja de sesión, celebración | `autorun`: persiste preferencias en `localStorage`, aplica el tema, sincroniza entre pestañas |
| `ProgressPhotosStore` | Fotos de progreso por sesión, carga perezosa compartida | `sorted` cronológico, `photoFor(ciclo, sesión)` |
| `ToastStore` | Notificaciones flotantes (Radix Toast solo pinta) | — |
| `RootStore` | Raíz: crea las stores y las conecta por callbacks (guardado → toast, 401 → cerrar sesión) | `logout()` coordinado |

**Criterio `useState` frente a MobX:** si el estado lo leen varias pantallas,
sobrevive a la navegación o tiene derivados que otros calculan, va a una
store. Si es efímero y de un solo componente —el borrador del formulario, el
peso tecleado, el `busy` del login, la animación de los anillos— se queda en
`useState`, que es donde menos ceremonia cuesta.

Hooks propios (`src/hooks/`), todos usados de verdad:
`useMediaQuery`/`useIsMobile`; `useOnlineStatus` con aviso al perder o
recuperar la conexión.

### Rutas y lazy loading

| Ruta | Página | Acceso |
| --- | --- | --- |
| `/login` | Acceso con Google | Pública |
| `/mapa` | Mapa del ciclo y widget Actividad | Protegida |
| `/mision` | Misión del día | Protegida |
| `/heroe` | Nivel, medallas, foto y peso | Protegida |
| `/ajustes` | Cuenta, ciclo, ejercicios y versión | Protegida |
| `/` y cualquier otra | Redirige a `/mapa` | — |

`RequireAuth` redirige a `/login` sin sesión conservando el destino para
volver tras entrar; con sesión, `/login` redirige a `/mapa`. Sin quest
creada, cualquier ruta protegida muestra la configuración inicial. Las cuatro
páginas protegidas se importan con `React.lazy`: Vite genera un chunk por
ruta que solo se descarga al visitarla. El menú es un componente reutilizable
(`NavigationMenu` con `NavLink`); el estado activo sale de la ruta actual.
En Vercel, `vercel.json` reescribe todo lo que no empieza por `/api/` a
`index.html`, así que recargar en `/mision` o compartir el enlace funciona
sin romper la API ni Swagger.

### Contrato: DTOs → OpenAPI → tipos del frontend

1. El backend define los DTOs con **Zod** en `server/dtos.ts` y valida cada
   petición con ellos. Son la fuente de verdad de la API.
2. `server/openapi.ts` genera la especificación **OpenAPI** desde esos mismos
   DTOs (`@asteasolutions/zod-to-openapi`); la UI de **Swagger** vive en
   `/api/docs` y la especificación en `/api/openapi.json`. Ambas van
   protegidas en producción (sesión iniciada) y abiertas en
   Preview/local, automáticamente por entorno (`VERCEL_ENV`, con
   `NODE_ENV` como respaldo fuera de Vercel).
3. `npm run generate:api` escribe `openapi.json` (versionado) y regenera los
   tipos TypeScript del frontend en `src/services/api-types.ts` con
   **openapi-typescript**. El cliente (`src/services/api.ts`) consume tipos
   generados: no hay DTOs escritos a mano duplicados que puedan desincronizarse.

## Decisiones técnicas

- **DTOs como fuente de verdad, no al revés.** Validación, documentación y
  tipos del cliente salen de una sola definición; un cambio de contrato se
  propaga con un comando y el compilador señala lo que rompe.
- **MobX frente a estado global con reducers.** El dominio es rico en
  derivados (sesiones, nivel, racha, medallas, misión actual): `computed`
  los mantiene siempre consistentes sin recalcular a mano ni sincronizar
  copias. El estado efímero sigue en `useState` por criterio explícito.
- **Radix UI frente a librería de componentes cerrada.** Primitivas accesibles
  sin imponer aspecto: el Liquid Glass es CSS propio sobre comportamiento
  probado (foco, teclado, ARIA), en vez de pelear con temas ajenos.
- **Animaciones CSS puras, sin librería.** `translate3d` + opacidad con
  easing suave y `prefers-reduced-motion`. La hoja de sesión centra fuera de
  `transform` para que la animación de entrada no pise el centrado (bug real
  corregido y cubierto por test de regresión).
- **Repositorio intercambiable.** La interfaz `Repository` separa los
  endpoints del almacenamiento: Blob privado en producción, archivo en
  Docker, memoria en local y Postgres el día que el volumen lo pida, sin
  tocar la API.
- **Sesión propia tras Google.** Google solo autentica; la sesión es un JWT
  HS256 en cookie `httpOnly` emitido por el backend tras verificar el ID
  token contra el JWKS. Sin sesión, la API responde `401` y la app solo
  muestra el login.
- **Selector de cuenta sin popup.** `use_fedcm_for_button` + `itp_support`:
  en Chrome de escritorio el selector lo muestra el navegador (FedCM) y no
  depende de que un popup sobreviva al bloqueador; donde FedCM no existe se
  cae al flujo clásico, y un `error_callback` avisa con toast si aun así
  falla, en vez de silencio.
- **La foto nunca se guarda tal cual.** El cliente recorta y comprime; el
  servidor no se fía de extensión ni de Content-Type (magic bytes), limita
  tamaño y megapíxeles, y re-codifica con sharp descartando EXIF y GPS. Lo
  almacenado es siempre un WebP generado por el servidor, privado por
  cuenta y sin URL pública: 512×512 cuadrado para el héroe y encajado en
  1080×1440 sin recortar para las fotos de progreso de cuerpo completo
  (una por hueco ciclo+sesión, sustituible, con tope de 200 por cuenta).
- **Caché explícita.** HTML y rutas SPA revalidan siempre (al recargar entra
  la versión nueva); los assets con hash son inmutables un año.
- **Todo cambio crea sus tests.** Regla del proyecto, aplicada en el mismo
  commit, con umbrales de cobertura que hacen fallar la suite.

## API

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| GET | `/api/health` | — | Estado del servicio |
| GET | `/api/docs` | Cookie en producción | Swagger UI (abierta en Preview/local) |
| GET | `/api/openapi.json` | Cookie en producción | Especificación OpenAPI (abierta en Preview/local) |
| GET | `/api/auth/config` | — | Client ID de Google (web e iOS) |
| POST | `/api/auth/google` | — | Entrar con Google (`{ credential }`) |
| POST | `/api/auth/logout` | — | Cerrar sesión |
| GET | `/api/auth/me` | Cookie | Usuario de la sesión |
| GET | `/api/state` | Cookie | Estado de la quest de la cuenta |
| PUT | `/api/state` | Cookie | Guardar estado (DTO validado) |
| DELETE | `/api/state` | Cookie | Hard reset: borra estado y fotos de progreso |
| POST | `/api/avatar` | Cookie | Subir la foto del héroe (multipart, campo `avatar`) |
| GET | `/api/avatar` | Cookie | Foto del héroe (solo su dueño, sin URL pública) |
| DELETE | `/api/avatar` | Cookie | Quitar la foto propia |
| GET | `/api/progress-photos` | Cookie | Fotos de progreso de la cuenta, en orden cronológico |
| POST | `/api/progress-photos` | Cookie | Subir la foto de una sesión (multipart `photo` + `cycle`/`block`/`session`; sustituye el hueco) |
| GET | `/api/progress-photos/:id` | Cookie | Foto de progreso (solo su dueño, sin URL pública) |
| DELETE | `/api/progress-photos/:id` | Cookie | Borrar una foto de progreso |

Errores siempre con el mismo formato y el código HTTP correcto:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "profile.decond: Too big: expected number to be <=14" } }
```

El cliente muestra errores y éxitos como notificaciones flotantes (toasts
Radix). Documentación interactiva completa en
https://hstquest.com/api/docs

## Autenticación y foto del héroe

El login real con Google está activo en producción. El flujo: Google Identity
Services entrega un ID token, el backend lo verifica contra las claves
públicas de Google (firma, emisor, audiencia y caducidad) y emite la sesión.
Google es el único acceso: el modo demo anterior a Google se retiró
como código muerto; una sesión demo heredada aún puede salir desde
Ajustes y volver a entrar con Google.

**Precedencia de la foto del héroe:** foto propia subida por el usuario >
foto de perfil de Google (por defecto al conectar la cuenta, desde el claim
`picture` del ID token) > placeholder con iniciales. Quitar la foto propia
restaura la de Google. En el móvil, el selector ofrece Archivos, fototeca o
cámara (`accept="image/*"` sin `capture`, para que la hoja nativa de
iOS/Android dé las tres opciones). El flujo completo de subida securizada
está descrito en [Decisiones técnicas](#decisiones-técnicas); la foto se ve
en Héroe, en la cabecera del Mapa y en la fila de cuenta de Ajustes.

Para activar el login en un despliegue propio hace falta un OAuth Client ID
creado por el dueño del proyecto en
[Google Cloud Console](https://console.cloud.google.com/apis/credentials):
pantalla de consentimiento externa («HST Quest»), credencial de tipo
**Aplicación web** y orígenes autorizados de JavaScript
`https://hstquest.com` (producción),
`https://hst-quest.vercel.app` (alias de producción de Vercel),
`https://hst-quest-git-develop-stefano-dos-projects.vercel.app` (alias
estable del Preview de la rama `develop`), `http://localhost:5173` y
`http://localhost:3001`. Cada origen desde el que se abra el login debe
estar en esa lista: si falta, Google bloquea el acceso con
`Error 400: origin_mismatch`. Las URL únicas de cada despliegue Preview
cambian en cada push y no se autorizan; para probar el login en Preview
se usa el alias de rama. El Client ID se define como `GOOGLE_CLIENT_ID`
en el entorno del servidor, nunca en el código.

El botón va en **modo popup en todos los navegadores, iOS incluido**
(Safari y Chrome en iOS también), como en la v1.8.2 con COOP
`same-origin-allow-popups`. En `develop` se probó un modo redirect
para iOS y se revirtió entero: sin detección de navegador, sin
`login_uri`, sin endpoint `/api/auth/google/redirect` y sin necesidad
de URI de redirección autorizadas en Google Cloud (las registradas
para aquel experimento quedan simplemente sin uso). La CSP mantiene
`form-action 'self'`; la única cabecera que se conserva de aquel
experimento es la delegación de `identity-credentials-get` a
`accounts.google.com` en la `Permissions-Policy`, porque el iframe de
Google la necesita para el selector FedCM del botón en modo popup en
Chrome. En iOS el popup seguirá tan intermitente como antes del
experimento: es el comportamiento aceptado. Un test de regresión
exige una entrada serverless en `api/` por cada ruta de
`server/app.ts`.

## Desarrollo local

Requisitos: Node ≥ 20.

```bash
npm install
npm run dev:api   # backend en http://localhost:3001 (tsx, recarga en caliente)
npm run dev       # frontend Vite con proxy /api -> :3001
```

Sin variables de entorno funciona con persistencia en memoria;
para entrar hace falta `GOOGLE_CLIENT_ID` (ver `.env.example`).

Con Docker, el mismo backend y el frontend compilado en una imagen única,
con persistencia en volumen:

```bash
docker compose up --build
# http://localhost:3001  ·  Swagger en http://localhost:3001/api/docs
```

## Variables de entorno

Solo nombres; los valores viven en Vercel (cifrados) o en el entorno local,
nunca en el repositorio. Plantilla en `.env.example`.

| Variable | Para qué | Obligatoria |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth Client ID web de Google; activa el login real | En producción |
| `GOOGLE_IOS_CLIENT_ID` | OAuth Client ID iOS (bundle ID `com.stefanodo.hstquest`); lo sirve `/api/auth/config` a la app SwiftUI | Opcional: la app ya lo lleva en `Info.plist` |
| `AUTH_SECRET` | Firma las sesiones JWT; sin él son efímeras | En producción |
| `BLOB_READ_WRITE_TOKEN` | Persistencia en Vercel Blob; lo inyecta Vercel al conectar el store | En Vercel |
| `DATA_FILE` | Ruta del archivo JSON en Docker (`/data/hst-quest.json`) | En Docker |
| `VITE_GOOGLE_CLIENT_ID` | Solo build local; en Vercel la app pide el Client ID a `/api/auth/config` | No |

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Frontend Vite en desarrollo (proxy `/api` → `:3001`) |
| `npm run dev:api` | Backend Express con recarga en caliente |
| `npm run build` | Typecheck del frontend + build de producción a `dist/` |
| `npm run build:server` | Compila el backend a `dist-server/` |
| `npm start` | Sirve backend + frontend compilado (Docker/local) |
| `npm run preview` | Previsualiza el build del frontend |
| `npm test` | Suite completa de Vitest (457 tests) |
| `npm run coverage` | Suite con cobertura v8 y umbrales ≥ 80 % |
| `npm run generate:api` | Regenera `openapi.json` y los tipos del frontend desde los DTOs |
| `npm run ios:assets` | Regenera las capas SVG del icono iOS (clara y oscura) desde `resources/icon.svg` |
| `npm run ios:open` | Abre el proyecto iOS SwiftUI en Xcode (solo Mac) |

## Tests y cobertura

```bash
npm test           # 457 tests
npm run coverage   # cobertura medida con umbrales que hacen fallar la suite
```

**Regla del proyecto: todo cambio introducido crea sus tests en el mismo
commit** —lógica, endpoint, DTO, adaptador de persistencia, componente,
store, hook, ruta o configuración— manteniendo la cobertura ≥ 80 % de líneas
y funciones. Sin tests, no se sube. La CI de GitHub Actions
(`.github/workflows/ci.yml`, check **Tests and builds**) corre la suite
completa y los builds web y servidor en cada pull request hacia `main` y
`develop` y en cada push a `develop`.

Cobertura medida con Vitest (v8) sobre lógica, stores, hooks y backend:
**92,71 % de líneas y 94,21 % de funciones** en el conjunto medido
(medido en la v1.8.2); la lógica pura del método (`src/lib/hst.ts`) y la
de fotos de progreso (`src/lib/progress-photos.ts`) están al **100 % de
líneas y funciones**, las stores MobX al 99,31 % / 97,14 % y los hooks
al 100 % / 100 %.
`vitest.config.ts` fija umbrales del 80 % en líneas y funciones.

La suite cubre, por área: lógica del método HST (escalera, bloques, ciclos,
regeneración), API/DTO/auth/Swagger con errores uniformes, repositorio Blob,
stores MobX (estado inicial, acciones, `computed`, reacciones), hooks con
`renderHook`, rutas protegidas y lazy loading, menú según ruta, hoja de
sesión, foto del héroe y fotos de progreso en cliente (recorte, carrusel,
visor, reinicio sin fantasmas) y servidor (magic bytes, sharp, límites, hueco
ciclo+sesión, sustitución y borrado), login de Google (pintado del botón,
FedCM, aviso de error),
`.gitignore`, versión del release y flujo de ramas documentado. Los bugs
reales encontrados en producción
—botón de Google que no se pintaba, popup bloqueado en escritorio, arrays
dispersos convertidos en `null`, salto de la hoja de sesión— tienen su test
de regresión.

## Seguridad

- **Secretos solo en Vercel**, cifrados y entregados al servidor en tiempo de
  ejecución. Auditoría del repositorio, de su historial y del bundle servido:
  ningún secreto ni valor de variable; el código solo referencia nombres.
  `.gitignore` ignora cualquier variante de `.env` (`.env*` con excepción
  `!.env.example`), verificado por test.
- **Dependencias auditadas** (421 paquetes del lockfile contra la base OSV):
  sin vulnerabilidades conocidas. La migración a Zod 4.6.7 cerró la
  vulnerabilidad alta GHSA-mrhx-c7xc-m3w5, sin parche en la rama 3.x; los DTO
  acotan los arrays y el cuerpo JSON está limitado a 1 MB.
- **Rutas securizadas**: sin sesión, `401` en la API y solo login en la app.
  Sesión JWT HS256 en cookie `httpOnly`.
- **Cabeceras de seguridad y límite de peticiones**: la API responde
  con `nosniff`, marcos denegados, referrer recortado, permisos del
  navegador cerrados y CSP cerrada (Swagger con la suya para su
  CDN); el sitio estático lleva las suyas en `vercel.json`, abriendo
  Google solo para el login. Su COOP es `same-origin-allow-popups`:
  el `same-origin` a secas corta el popup de Google en navegadores
  sin FedCM (Safari en iPhone) y la credencial nunca vuelve. Límites por IP en memoria: 300
  peticiones/minuto en la API y 20/minuto en el login, con `429` y
  `Retry-After` al superarlo.
- **Copia de seguridad diaria automática**: un cron de Vercel
  (03:00 UTC) llama a `/api/cron/backup`, protegido con el Bearer de
  `CRON_SECRET`; copia todo el prefijo privado de Blob a
  `hst-quest-backups/<fecha>/` y poda las copias de más de 14 días.
- **Subida de foto endurecida**: sesión obligatoria, límite multipart,
  magic bytes, tope de megapíxeles, re-codificación sin EXIF/GPS y
  almacenamiento privado por cuenta sin URL pública. Aplica igual a la foto
  del héroe y a las fotos de progreso de cuerpo completo (estas últimas con
  tope de 200 por cuenta y borrado individual; el soft reset y el hard
  reset las borran todas).
- **Datos por cuenta**: estado y fotos viven en un store Blob privado, un
  JSON por usuario; nadie accede a los datos de otra cuenta.

## Despliegue

El código vive en el repositorio `stefanodo/hstquest`, conectado al proyecto
`hst-quest` de Vercel: **despliegue continuo**. La rama de producción es
`main`: cada push a `main` que pasa la suite y el build despliega
automáticamente en https://hstquest.com (con
https://hst-quest.vercel.app como alias de producción de Vercel;
configuración en
`vercel.json`). Cualquier otra rama (`develop`, `feature/*`, `release/*`,
`hotfix/*`) genera un despliegue **Preview** con su URL propia en cada push,
para probar el cambio en un entorno real antes de fusionarlo; producción
nunca despliega desde una rama que no sea `main`. En producción
los datos viven en **Vercel Blob** (store privado `hst-quest-data`, región
`fra1`): el progreso sobrevive a cold starts y redeploys.

## Versionado y releases

[Versionado Semántico](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.
La versión vive en `package.json` como única fuente de verdad; el build la
inyecta en el frontend (`define` de Vite) y la página de Ajustes la muestra
(`HST Quest v1.11.11`). La versión de la API OpenAPI coincide con la del
release, y un test vigila que `package.json`, Ajustes, OpenAPI, README y
CHANGELOG no se desincronicen.

El primer release formal fue **v1.0.0** (27 de diciembre de 2026): producto
completo en producción, API pública definida en OpenAPI y protegida por
tests. La **v1.1.0** (27 de diciembre de 2026) añade las fotos de progreso
de cuerpo completo como funcionalidad nueva compatible, sin cambios
incompatibles de API, y por eso sube la versión menor. Un cambio
incompatible de API o de formato de datos subirá la mayor; las correcciones,
el parche. La **v1.2.0** (28 de diciembre de 2026) es el release de la app
iOS nativa en SwiftUI con Liquid Glass —login con Google, Apple Health,
medallas 3D rotables con reverso grabado, soft/hard reset y anillos de
Actividad en tiempo real en iOS y en la web—, funcionalidad nueva compatible
sin cambios incompatibles de API, y por eso sube la versión menor. La
**v1.3.0** (28 de diciembre de 2026) es el release de la landing pública:
«HST sin la libreta» como primera vista antes de la app, con el flujo de
entrada exacto —landing primero, login solo tras «Entrar a entrenar», con
sesión dentro de la app y al salir de vuelta a la landing—, más la CI de
GitHub Actions con el check obligatorio **Tests and builds** y el README
bilingüe. Funcionalidad nueva compatible sin cambios incompatibles de
API, y por eso sube la versión menor. La **v1.4.0** (28 de diciembre
de 2026) es el release del dominio propio: hstquest.com como casa
canónica, SEO (robots, sitemap y página estática del método HST) y
tarjeta social Open Graph grande para que al compartir el enlace se
vea «HST sin la libreta» sin rastro del alias de Vercel.
Funcionalidad nueva compatible sin cambios incompatibles de API, y
por eso sube la versión menor. La **v1.4.1** (28 de diciembre de 2026)
corrige el texto de la tarjeta social en producción (trazados vectoriales,
sin fuentes del servidor). La **v1.5.0** (28 de diciembre de 2026) añade
español e inglés en landing, web app e iOS, con autodetección y selector
manual, y deja las versiones web e iOS siempre sincronizadas. La **v1.6.0**
(28 de diciembre de 2026) añade la landing en inglés en `/en` con su
tarjeta social, canonical y `hreflang` propios. La **v1.6.1** (28 de
diciembre de 2026) corrige un error de compilación iOS y el espaciado de
Ajustes. La **v1.7.0** (28 de diciembre de 2026) añade la página 404
bilingüe, cabeceras de seguridad y límite de peticiones, documentación de
la API protegida en producción, copia de seguridad diaria automática y
borrado de cuenta desde Ajustes en web e iOS (escribir **BORRAR CUENTA** /
**DELETE ACCOUNT**). La **v1.8.0** (28 de diciembre de 2026) añade el
correo de soporte oficial support@hstquest.com y el justificante de baja
por correo con su medalla de participación, enviado de verdad con Resend.
La **v1.8.1** (28 de diciembre de 2026) deja la entrada de borrado de
cuenta en iOS solo en la sección de reinicios, nunca en la tarjeta de
cuenta. La **v1.8.2** (28 de diciembre de 2026) corrige el login de Google en
el móvil: el COOP del sitio estático es `same-origin-allow-popups` para
que el popup de Google pueda devolver la credencial en navegadores sin
FedCM. La **v1.8.3** (29 de diciembre de 2026)
retira el código muerto del antiguo acceso demo y otros huérfanos, y
añade el fichero `LICENSE` de escaparate en la raíz; Google queda como
único acceso. La **v1.8.4** (29 de diciembre de 2026) hace que Google enseñe el logo real y el nombre «HST Quest»
en los resultados: favicon PNG raster en vez del SVG incrustado y
structured data `WebSite` en la home. La **v1.8.5** (29 de diciembre
de 2026) añadió brevemente Vercel Web Analytics, nunca activado en el
panel, y la **v1.8.6** (29 de diciembre de 2026)
lo retira por completo: sin paquete de analítica, eventos ni tracking.
La **v1.9.0** (30 de diciembre de 2026) añade reordenar ejercicios desde el asa derecha de tres rayas
con drag and drop dentro de la sesión —saltar una máquina ocupada
sin perder series marcadas; solo agarran las tres rayas cuando el usuario decide reordenar, el scroll normal sobre el resto de la sección no lo activa; el orden que dejas persiste como nuevo
orden base y se puede volver a cambiar en el momento o al día
siguiente (id estable más campo `order` entero reindexado en el
mismo documento de estado por cuenta)— y compartir la rutina
usuario a usuario: enlace revocable `/rutina/<código>` con
ejercicios, grupos, orden y series sin pesos, para que la otra
cuenta cargue la estructura y ponga sus kilos. También añade
descanso de 3 minutos ajustable entre series, con Hecha
secuencial bloqueado mientras cuenta, y reset por ejercicio al
estado 0 sin tocar otros ejercicios, kilos ni orden. Boost
Performance pasa a ser el método por defecto (solo se introduce el
15RM habitual; 10RM y 5RM se intuyen), el método anterior es Pro
para expertos con todos los campos personalizables, compartir rutina
gana un QR junto al enlace, las Hecha se deshacen en orden inverso
(3→2→1) y el Mapa muestra el calendario real de lunes, miércoles y
viernes con descansos, fin de semana, sesión bloqueada hasta su día
planeado y recálculo al terminar tarde. La **v1.9.1** (30 de diciembre de 2026) oscurece el tono de texto acento solo en modo claro (eyebrow y etiquetas con contraste AA); modo oscuro sin cambios. La **v1.9.2** (30 de diciembre de 2026) es el hard reset único con copia previa verificada, para que cada usuario escoja Boost +10 %, Boost +20 % o Pro desde una configuración limpia. La **v1.9.3** (30 de diciembre de 2026) anuncia Boost y Pro en la landing ES/EN —solo añadir el peso que actualmente levantas para conseguir ese boost que tanto buscas, con una progresión realista y sin forzar, manteniendo Pro para personalizar los pesos con más experiencia— y corrige el drag and drop en Misión como inserción entre cajas, con el hueco resaltado también al inicio y al final de la lista. La **v1.10.0** (1 de enero de 2027) trae el logo nuevo vectorial —H crema con dos chevrones ámbar planos que terminan en la medianía de los montantes sobre azul noche, como flecha de aventura— como fuente SVG única para favicon, cabeceras, manifest, tarjeta OG, correo e icono iOS en variantes light, dark y tinted, con las cuatro variaciones de marca versionadas en `brand/`; y la capa SEO ampliada: landing ES/EN prerenderizada sin flash visible, una sola 404 real (inglés bajo `/en/*`, español en el resto), método con Boost frente a Pro y preguntas frecuentes, y página editorial de culturismo clásico (ES/EN) enlazada desde el método y el sitemap, con enlaces sin subrayado. Historial completo en [CHANGELOG.md](CHANGELOG.md), con formato
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## Flujo de ramas y contribución

Flujo tipo GitFlow adaptado a despliegue continuo; detalle completo en
[CONTRIBUTING.md](CONTRIBUTING.md):

- **`main`**: solo código publicado y etiquetado (`vX.Y.Z`). Es la rama de
  producción de Vercel; en ella no se trabaja directamente.
- **`develop`**: integración del trabajo diario. Las ramas
  **`feature/<nombre>`** nacen de `develop` y vuelven a `develop` al
  terminar.
- **`release/x.y.z`**: se crea desde `develop` solo cuando toca preparar la
  siguiente versión (no se mantiene una rama de release vacía). Ahí solo
  entran correcciones, la subida de versión y el cierre del CHANGELOG. Al
  cerrar, se fusiona en `main`, se etiqueta `vX.Y.Z`, se crea el release en
  GitHub y se fusiona `main` de vuelta en `develop`.
- **`hotfix/x.y.z`**: corrección urgente desde `main`, fusionada en `main`
  con su etiqueta y de vuelta en `develop`.
- Cada push fuera de `main` genera un despliegue **Preview** en Vercel;
  producción solo despliega desde `main`. Todo cambio crea sus tests en el
  mismo commit y entra en el `[Unreleased]` del CHANGELOG.

## Estructura del proyecto

```
src/                  Frontend React + TypeScript
  stores/             MobX: RootStore + AuthStore, QuestStore, ProgressPhotosStore, UiStore, ToastStore
  hooks/              useMediaQuery, useOnlineStatus
  components/         ActivityWidget, DraftForm, ExerciseEditor, HeroAvatar, NavigationMenu,
                      NegativesSwitch, ProgressPhotos, RegenCard, Toasts, Icons
  pages/              Landing, Login, SetupPage, MapaPage, MisionPage, HeroePage, AjustesPage,
                      NotFound (404 bilingüe); lazy por ruta
  i18n/               Configuración i18next + recursos ES/EN tipados (common, landing, app)
  routes/             routes.tsx (mapa de rutas) + QuestLayout (layout securizado, RequireAuth, diálogos)
  services/           api.ts (cliente tipado) + api-types.ts (GENERADO desde OpenAPI)
  lib/hst.ts          Lógica pura del método HST (compartida y testeada al 100 %)
  lib/avatar-crop.ts  Matemáticas del recorte cuadrado de la foto (puras y testeadas)
  lib/progress-photos.ts  Orden y etiquetas de las fotos de progreso (puras)
  lib/version.ts      Versión del release inyectada desde package.json
server/               Backend Express + TypeScript
  dtos.ts             DTOs Zod: fuente de verdad de la API
  openapi.ts          Especificación OpenAPI generada desde los DTOs + Swagger UI
  auth.ts             Sesión JWT, verificación Google, middleware de rutas securizadas
  avatar.ts           Foto del héroe: magic bytes, límites y re-codificación sharp sin EXIF
  progress-photo.ts   Foto de progreso: mismo patrón, WebP encajado en 1080×1440 sin recortar
  repository.ts       Repositorio intercambiable (Vercel Blob / archivo / memoria; Postgres sin tocar endpoints)
  email.ts            Justificante de baja por correo vía Resend (medalla/logo incrustados, remitente con nombre, reply-to)
  backup.ts           Copia diaria de Blob + poda a 14 días (cron, protegida con CRON_SECRET)
  security.ts         Cabeceras de seguridad de la API, CSP y límite de peticiones por IP
  medal-card.ts       PNG de la medalla de participación generado en servidor (sharp)
  og-card.ts          PNG de la tarjeta social (ES/EN) generado en servidor
  errors.ts           Errores uniformes { error: { code, message } }
  app.ts              Endpoints (mismo app en Vercel y en Docker)
  index.ts            Entrada Docker/local (API + frontend compilado)
api/*.ts              Entradas serverless de Vercel (una por ruta, mismo Express): auth, state,
                      account, avatar, progress-photos, og, medal, docs, health, cron/backup
public/               Landing y método estáticos por idioma, robots.txt, sitemap.xml
tests/                457 tests: lógica, API, repositorio, stores, hooks, rutas, componentes,
                      foto del héroe, fotos de progreso, login Google, .gitignore y versión
scripts/              write-openapi.ts (codegen) + generate-ios-assets.mjs (icono iOS) + generate-favicon.mjs (favicon PNG)
ios/                  App iOS SwiftUI nativa (Xcode); fuera del despliegue web (.vercelignore)
resources/            Icono iOS en SVG (el PNG se genera)
brand/                Maestros del logo en SVG (oscuro, blanco, mono) + README de marca; no se sirve
openapi.json          Especificación generada (versionada)
README.md             README principal en inglés
README.es.md          README en español (esta versión)
CHANGELOG.md          Historial de versiones (Keep a Changelog + SemVer)
CONTRIBUTING.md       Flujo de ramas (develop / feature / release / hotfix), SemVer y regla de tests
Dockerfile            Imagen única frontend + backend
```

## App iOS SwiftUI nativa

La versión iOS es **SwiftUI nativa** (`ios/HSTQuest.xcodeproj`), con el
**Liquid Glass del sistema** de iOS 26 —`.glassEffect`,
`GlassEffectContainer`, botones `.glass` y `.glassProminent`, TabView y
toolbar del sistema— y las capacidades de Apple, en vez de una web
envuelta. Paridad con la web: login; Mapa con foto de perfil, racha,
widget Actividad (anillos ciclo/semana/nivel en tiempo real por
serie marcada y gráfico Semana · Ciclo · Peso) y sendero de sesiones
con jefes RM; Misión con kilos exactos, anillos de Actividad
compactos que se mueven con cada «Hecha», series marcables y
completar solo con todas las series hechas; Héroe
con foto grande, nivel y XP, estadísticas, medallas, archivo
fotográfico con la primera foto fija y peso corporal con curva,
registro e historial; Ajustes con cuenta, ciclo y ejercicios con sus
máximos 15RM/10RM/5RM y soft reset al bloque 1 / hard reset a día 0
con las mismas confirmaciones que la web. La foto de perfil sigue la precedencia de la
web: foto subida propia (`/api/avatar`, con la sesión), foto de Google
e iniciales, y al subirla abre el mismo diálogo **«Encuadra tu foto»**
que la web: recorte cuadrado con arrastre para mover, pinza y slider
de zoom 1–3, renderizado a 512×512 comprimido antes de subir (el
original nunca sale del iPhone). Todas las hojas que se cierran
arrastrando llevan el **asa de arrastre del sistema**
(`presentationDragIndicator(.visible)`), la rayita arriba que avisa
de que se puede arrastrar hacia abajo para cerrar: detalle de sesión
en Mapa (detents medio y grande, abre en grande, con aire generoso
tras la rayita y márgenes laterales amplios), celebración al
completar la sesión con su foto de progreso (medio y grande) y
«Encuadra tu foto» (grande).

Consume la **misma API de Vercel** que la web
(`https://hst-quest.vercel.app`) con modelos Swift que espejan los DTO
del backend; la sesión httpOnly persiste en el almacén de cookies de
URLSession. La lógica del método vive en Swift
(`ios/HSTQuest/Models/HSTLogic.swift`, espejo de `src/lib/hst.ts`) con
sus tests en `ios/HSTQuestTests`.

Sin conflicto con Vercel, verificado por test: `.vercelignore` excluye
`ios/` y `resources/` del despliegue, el build web sigue siendo
`npm run build` con salida `dist/`, producción solo despliega desde
`main`, y Docker tampoco incluye `ios/` (`.dockerignore`).

- **Bundle ID provisional pero pensado como definitivo:**
  `com.stefanodo.hstquest`. Tras subir el primer build a App Store
  Connect ya no se puede cambiar; hay que confirmarlo antes de ese
  momento. Con cuenta gratuita en un iPhone propio todavía se puede
  ajustar.
- **Icono** Liquid Glass de Icon Composer (`ios/HSTQuest/AppIcon.icon`,
  `icon.json` + capas SVG del logo: columnas griegas crema con
  estrías mínimas y dos chevrones ámbar planos juntos tocándose,
  delgados y un poco por encima del medio — el logo «gym clásico de
  Atenas» aprobado el 2 de enero de 2027, primero en develop para
  aprobarlo antes de producción), versionado en el repo: clonar y
  ejecutar no necesita generar nada. Sigue el modo del sistema del
  iPhone: la variante clara es la predeterminada (fondo blanco y
  columnas azul noche para contrastar), la oscura conserva las
  columnas crema sobre azul noche y la tintada es monocroma por
  luminancia (columnas blancas, chevrones en grises más oscuros). En
  `icon.json` son `fill-specializations` e
  `image-name-specializations` sin clave plana, porque la plana
  sombrearía a las especializaciones. `npm run ios:assets` solo
  regenera las capas si cambia `resources/icon.svg`.
- Permisos de cámara, fototeca y Apple Health declarados en
  `Info.plist`.

### Probarla en un iPhone con cuenta gratuita (sin pagar todavía)

Requisitos: un Mac con Xcode 26 o posterior (la app usa Liquid Glass
de iOS 26) y una cuenta de Apple gratuita (Personal Team). El
deployment target es iOS 26.0, así que se instala en iOS 26 y
posteriores (p. ej. 27.4). Si Xcode marca el iPhone como incompatible,
comprueba que el destino no sea «My Mac» —el proyecto declara
`SDKROOT = iphoneos` y trae scheme compartido— y que tu Xcode soporta
la versión de iOS del dispositivo: si el iPhone va por delante de
Xcode, actualiza Xcode o descarga la plataforma iOS en
Settings → Components.

```bash
git clone https://github.com/stefanodo/hstquest.git
cd hstquest && git checkout develop
open ios/HSTQuest.xcodeproj
```

En Xcode: target **HSTQuest** → **Signing & Capabilities** → marca
*Automatically manage signing* y elige tu Personal Team (el que lleva
tu nombre; si no aparece, entra primero con tu cuenta de Apple en
Xcode → Settings → Accounts). Hasta elegirlo, Xcode avisa «Signing for
"HSTQuest" requires a development team»: es normal, el equipo no se
versiona en el repo (`DEVELOPMENT_TEAM` va vacío a propósito) y se
elige una vez en cada Mac; si tras un `git pull` Xcode lo
vuelve a marcar sin equipo, vuelve a elegir tu Personal Team en
Signing & Capabilities, es el mismo paso. Conecta el
iPhone por cable o wifi, selecciónalo como destino y pulsa **Run**.
La primera vez, el iPhone puede pedir confiar en el desarrollador en
Ajustes → General → VPN y gestión de dispositivos. Los tests Swift se
ejecutan con **Product → Test**.

Límites de la cuenta gratuita: la firma caduca a los **7 días** (hay que
volver a ejecutar desde Xcode), máximo 3 apps por dispositivo y solo
tus dispositivos. No hay TestFlight ni App Store hasta pagar la
membresía del Apple Developer Program.

Si Xcode falla con «Command SwiftCompile failed with a nonzero exit
code» sin línea de error y avisos «Could not read serialized
diagnostics file … .dia», el error real está enmascarado: o es caché
corrupta o el frontend del compilador cayó comprobando tipos (pasó
con los cuerpos grandes de Misión y del flujo de foto, ya
descompuestos en subvistas). Procedimiento en el Mac, en orden:
1) Product → Clean Build Folder; 2) cierra Xcode y borra la carpeta
`HSTQuest-…` de `~/Library/Developer/Xcode/DerivedData` (la abre la
flecha junto a Derived Data en Xcode → Settings → Locations);
3) File → Packages → Reset Package Caches; 4) reabre el proyecto,
elige tu Personal Team si se deseleccionó y Run. Para ver el error
concreto si persiste: Report Navigator (último icono de la barra
lateral) → último Build → All Messages → despliega la línea
«Compiling …» en rojo; o compila desde Terminal en la raíz del repo
con `xcodebuild -project ios/HSTQuest.xcodeproj -scheme HSTQuest
-destination 'generic/platform=iOS' build 2>&1 | grep -E 'error:|warning:'`,
que imprime el diagnóstico sin pasar por los .dia.

Un error concreto para reconocer: **«Type '()' cannot conform to
'View'»** señalando una asignación dentro de un `@ViewBuilder` (pasó
en `MapaView.chartView` configurando un `DateFormatter`). Una
asignación suelta en un view builder se lee como una vista de tipo
`()`; los formateadores y objetos parecidos se configuran en una
función auxiliar fuera del builder y se llaman con un `let` simple.
Un test de regresión vigila que `chartView` no lleve asignaciones
sueltas.

### Login: Google nativo ya; Sign in with Apple con la cuenta de pago

**Google nativo está integrado** con el SDK oficial
(`GoogleSignIn-iOS` por SPM, hoja nativa del sistema, nunca un
WebView). La app se configura con el cliente OAuth de tipo iOS y
`serverClientID` = cliente web, así el ID token lleva audiencia =
cliente web y entra por el mismo endpoint `/api/auth/google` de la
web: misma cuenta, misma sesión httpOnly persistente en URLSession y
cierre de sesión que también cierra el SDK. El backend acepta además
la audiencia del cliente iOS (`GOOGLE_IOS_CLIENT_ID`).

El cliente OAuth de tipo **iOS** ya está creado en Google Cloud
(nombre «HST Quest iOS», bundle ID **`com.stefanodo.hstquest`**) y su
Client ID —identificador público, no un secreto— vive en
`ios/HSTQuest/Info.plist`: en `GIDClientID` y en su forma invertida
como esquema URL, como pide el SDK. Con `git pull` en `develop` y
**Run** en Xcode, «Continuar con Google» abre la hoja nativa y entra
con la misma cuenta de la web.

Opcional pero recomendado: crear la variable `GOOGLE_IOS_CLIENT_ID`
en Vercel con ese mismo Client ID, para que `/api/auth/config` lo
sirva a la app y el backend acepte también su audiencia. No es
imprescindible para entrar: el token iOS lleva audiencia = cliente
web (`serverClientID`) y producción ya la verifica.

**Sign in with Apple exige la cuenta de pago incluso para
probarlo**: es una capability que el Personal Team gratuito no puede
firmar (Xcode rechaza el build si se añade el entitlement), y además
requiere habilitarla en el App ID de la cuenta de desarrollador. Por
eso el proyecto no incluye todavía el entitlement: añadirlo
rompería la firma gratuita, y el botón avisa de ello sin prometer
acceso.

Cuando se pague la membresía, el paso exacto es:

1. En Xcode, target HSTQuest → Signing & Capabilities → **+ Capability**
   → **Sign in with Apple** (Xcode añade el entitlement y, con firma
   automática, habilita la capability en el App ID).
2. Enviar el identity token al backend, que lo verificará contra las
   claves públicas de Apple comprobando firma, emisor, audiencia (el
   bundle ID) y caducidad, igual que hoy verifica el de Google, y
   publicar ese backend en un release.

Convivencia en la misma cuenta: una sola cuenta HST Quest con
proveedores enlazados. Al entrar con Apple, si el correo verificado
coincide con una cuenta Google existente, se enlaza a ella y se
conserva todo el progreso; si el usuario oculta su correo (relay
privado de Apple), no habrá coincidencia automática y se le ofrecerá
enlazar entrando también con Google. En la web seguirá el login de
Google; en iOS, Sign in with Apple junto a Google, como exige Apple
cuando hay login de terceros.

### Apple Health conectado (HealthKit)

La conexión con la app Salud está integrada
(`ios/HSTQuest/Services/HealthKitManager.swift`): capability y
entitlement (`ios/HSTQuest/HSTQuest.entitlements`) en el proyecto,
que a diferencia de Sign in with Apple **sí se firman con el
Personal Team gratuito**, así que se prueba en el iPhone sin pagar.

- El permiso se pide **solo al tocar «Conectar con Apple Health» en
  Ajustes**, nunca al abrir la app. La hoja del sistema pide leer el
  peso corporal y guardar peso y entrenamientos, con los textos de
  propósito de `Info.plist` en español. Si se deniega, la app sigue
  igual con el registro manual.
- **Peso**: el último peso de Salud precarga el campo de Héroe, y el
  peso registrado en la app se guarda también en Salud, sin
  duplicar (identificador de sincronización determinista y no se
  reescribe si Salud ya tiene el mismo valor en las últimas 12 h).
- **Entrenamiento**: al completar una sesión se guarda en Salud como
  fuerza tradicional en interior, con duración estimada por series
  (4 min por serie, entre 30 y 75 min; la app no cronometra) e
  identificador por ciclo y sesión para no duplicarlo.
- **Ajustes** muestra el estado y permite conectar y desconectar.
  Desconectar detiene el uso en la app; revocar el permiso del
  sistema se hace en Ajustes de iOS → Salud → HST Quest (Apple no
  permite hacerlo desde la app).
- **Privacidad**: los datos de salud solo se leen y escriben en el
  dispositivo, contra la app Salud. Nada de salud sale a la API ni a
  terceros, sin publicidad ni minería de datos.
- **Éxito visible**: conectar, guardar peso y guardar entrenamiento
  se confirman en pantalla (Ajustes, Héroe y la celebración de
  Misión); antes de escribir se comprueba por identificador de
  sincronización que la muestra no exista ya en Salud, y un permiso
  parcial se anuncia como tal.

### Componentes y rendimiento iOS

La interfaz es SwiftUI nativa con Liquid Glass del sistema: TabView,
NavigationStack, Picker segmentado, Toggle, Slider, PhotosPicker,
SignInWithAppleButton, ProgressView, Swift Charts para Actividad y
la curva de peso, y `.glassEffect`/`.glass`/`.glassProminent` para el
cristal. Los anillos de Actividad son forma propia porque Apple no
publica un componente de anillos reutilizable. Sin WebView.

Apariencia: Auto sigue el modo claro u oscuro del iPhone y Claro u
Oscuro lo fuerzan, al instante desde Ajustes, con paleta Liquid
Glass clara completa (texto adaptativo `hstPrimary`, fondo ambiental
por esquema) y el diseño oscuro intacto.

Rendimiento: imágenes remotas con caché en memoria y decodificación
reducida con ImageIO al tamaño pintado, subidas reducidas antes de
enviar, listas perezosas, arranque en paralelo y guardado coalescido
al marcar series.

Marcado fiable: tocar «Hecha» marca la serie al instante y no se
desmarca sola. Cada cambio local sube una revisión, un solo PUT viaja
en vuelo (los demás guardados se encolan, nunca llegan al servidor
fuera de orden) y la confirmación del servidor solo se aplica si
nadie tocó nada desde que salió la petición; con cambios más nuevos
la respuesta vieja se descarta y manda lo local. La espera se ve en
el propio botón de la serie —ProgressView del sistema y «Guardando…»
sobre Liquid Glass— hasta quedarse Hecha, y un indicador
«Guardando…» discreto cubre el resto de guardados sin bloquear
toques.


## Roadmap

HST Quest existe en tres versiones:

- **Muse**: espacio dentro de Muse, con datos por persona y el Muse de
  cada usuario como héroe guerrero.
- **Web (este repositorio)**: https://hstquest.com
- **App Store (en preparación)**: app iOS SwiftUI nativa con Liquid
  Glass del sistema (ver «App iOS SwiftUI nativa»), primero en el
  iPhone con cuenta gratuita —con Apple Health ya conectado—,
  después TestFlight y tienda con Sign in with Apple. La web no
  puede leer Health; la app sí.

En la web, los siguientes pasos naturales son migrar la persistencia a
Postgres cuando el volumen lo pida (la interfaz `Repository` ya lo permite
sin tocar endpoints) y seguir iterando el diseño Liquid Glass.

## Soporte

Dudas o problemas: [support@hstquest.com](mailto:support@hstquest.com).
La misma dirección se enlaza desde el pie de la landing, las páginas del
método HST, la página 404 y Ajustes en web e iOS, con un color de enlace
que se adapta al modo claro y oscuro en vez del del navegador. El
enlace del método HST de la cabecera usa la misma pastilla sin el
punto que llevan los demás: el punto solo se genera en enlaces sin la
clase `no-dot`, así que no puede reaparecer por especificidad ni por
orden de reglas.
Al eliminar la cuenta se envía un justificante de baja que deja
constancia de que, a petición del usuario, sus datos ya no constan en
la base de datos, con una invitación animosa a regresar cuando desee
y una medalla de participación incrustada en el propio correo
(adjunto inline CID, sin URL de imagen externa que se rompa)
como recuerdo, bajo el logo de la app y enviado como
**HST Quest Support** <support@hstquest.com>, solo al usuario
(sin cc ni bcc) y con las respuestas a support@hstquest.com.

## Licencia

Repositorio público de escaparate profesional: el código se muestra con
fines de portfolio. Todos los derechos reservados; sin licencia de uso,
copia o distribución salvo autorización expresa del autor. Véase
[LICENSE](LICENSE).
