# Changelog

Todos los cambios relevantes de HST Quest se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el
versionado sigue [Versionado Semántico](https://semver.org/lang/es/) (SemVer):
`MAYOR.MENOR.PARCHE` — cambios incompatibles, funcionalidad nueva compatible y
correcciones, respectivamente.

## [Unreleased]

## [1.11.11] - 2027-01-02

### Cambiado

- **Logo nuevo «gym clásico de Atenas» (en develop, pendiente de
  aprobación de Stefano antes de producción)**: dos columnas
  griegas crema con capitel, basa y estrías mínimas como montantes
  de la H, y los chevrones ámbar juntos tocándose, delgados y un
  poco por encima del medio, como una sola flecha. Sustituye a la H
  crema anterior en todas las superficies de develop: SVG maestro
  único (`public/logo.svg` = `resources/icon.svg` =
  `brand/hst-quest-logo-oscuro.svg`), variaciones de marca
  oscuro/blanco/mono en `brand/` con su README de geometría,
  favicon SVG y PNG 192 y apple-touch 180 generados en el build,
  manifest, cabeceras de landing/método/editorial/404, splash,
  logo del correo de baja, tarjeta OG ES/EN (mismo diseño aprobado
  el 1 de enero, anillos casi completos en curva, con el motivo
  monocromático nuevo atenuado detrás) y capas del icono iOS
  light/dark/tinted regeneradas con `npm run ios:assets` (el
  cristal lo sigue aplicando el sistema; el tintado separa por
  luminancia: columnas blancas, chevrones en grises más oscuros).
  Versión 1.11.11 sincronizada en web, OpenAPI e iOS. Producción,
  main y servicios externos (GitHub social, avatar de Vercel,
  Google OAuth, Website Launches) no se tocan hasta su aprobación
  en el Preview de develop.

## [1.11.10] - 2027-01-02

### Corregido

- **Semana y Ciclo reaniman al cambiar de vista**: en iOS las
  barras solo crecían al cargar Mapa, porque el flag de
  animación vivía en `MapaView`; Peso sí repetía al recrearse
  su vista. Ahora `BarsChartView` tiene estado propio y el
  `.id(chart)` del padre lo recrea en cada cambio
  Semana/Ciclo/Peso. La web tenía el mismo patrón de una sola
  vez: el efecto de `ActivityWidget` ahora depende de `chart`,
  reinicia las barras, la curva de Peso se dibuja al remontar
  con `key={chart}` y todo respeta `prefers-reduced-motion`.

## [1.11.9] - 2027-01-02

### Corregido

- **Peso de Mapa en iOS como curva, no barras en bloque**: la
  pestaña Peso de Actividad pintaba dos bloques naranja/rosa,
  mientras la web y Héroe ya mostraban la curva de línea/área.
  Ahora Mapa y Héroe reutilizan el mismo `WeightChartView`
  turquesa con puntos en iOS, con kg/lb e idiomas intactos.
  Semana y Ciclo conservan sus barras y el resto de la tarjeta
  no cambia. La web adopta la misma curva: `LineChart`
  compartido por Mapa y Héroe pasa de línea ámbar recta a
  curva suave Catmull-Rom turquesa con área y puntos, como iOS.
- **Animación iOS de vuelta, sin avisos de cristal**: entrada
  suave de página en las cuatro pestañas, anillos que aparecen
  con escala/fundido y números con transición, gráficos
  Semana/Ciclo/Peso que crecen con spring acotado a las marcas,
  cambio de pestaña de gráfico con fundido y pulso en la sesión
  actual, como la web. Todo respeta Reduce Motion y no anima
  layout ni el fondo tras Liquid Glass.

## [1.11.8] - 2027-01-02

### Corregido

- **Gráfico Semana de iOS vacío con sesiones hechas**: con la
  Sesión 1 (mié 30 dic) y la Sesión 2 (vie 1 ene) completadas y
  el anillo en 2/3, las barras no se veían. Causa: `BarMark` con
  eje X numérico continuo y `width: .ratio(0.62)` (añadido en
  v1.11.6 contra el aviso de Charts) no tiene banda de referencia
  y deja las barras invisibles. Ahora el eje X es categórico
  —una banda por columna, como la web— y la ventana de 7 días
  locales vive en un helper espejo web/iOS (`weekChartValues`)
  con claves locales, sin desplazamiento UTC de madrugada. El
gráfico pinta además descanso (mar/jue, verde azulado) y fin
de semana (sáb/dom, violeta) diferenciados de la sesión, con
leyenda, en web e iOS.

## [1.11.7] - 2027-01-01

### Corregido

- **Consola Xcode: «Invalid frame dimension» y glassEffect por
  frame**: persistían tras v1.11.6. Causas: los marcos de
  tarjeta de Misión se escribían en `@State` desde
  `onGeometryChange`, invalidando toda la pantalla al hacer
  scroll; la animación de guardado iba sobre todo el TabView;
  el asa de arrastre usaba padding negativo; `GradientBar`
  escalaba un `ProgressView` y el cronómetro de descanso lo
  animaba con spring 4 veces por segundo; Mapa envolvía la
  lista larga en un `GlassEffectContainer`; y los gráficos
  crecían con spring dentro de tarjetas de cristal. Ahora los
  marcos viven en una caja no observable, la animación va
  acotada al overlay, sin padding negativo ni scaleEffect,
  barra de descanso sin animación, lista sin contenedor
  fusionador y gráficos sin animación de entrada. Liquid
  Glass y diseño intactos.

## [1.11.6] - 2027-01-01

### Corregido

- **Consola del visitante sin error rojo**: `/api/auth/me` sin
  sesión responde 200 con `user: null` en vez de 401 (las rutas
  con datos siguen exigiendo sesión), y las páginas declaran
  `mobile-web-app-capable` además de la meta de Apple.
- **Aviso de Charts en consola**: las barras de Mapa no declaraban
  ancho y Swift Charts avisaba «Falling back to a fixed dimension
  size for a mark». Ahora `BarMark` lleva `width: .ratio(0.62)`.

## [1.11.5] - 2027-01-01

### Corregido

- **Error de compilación iOS restante en Ajustes**: tras la release anterior,
  Xcode seguía rechazando `app.weightUnit.parseKg` dentro de la
  función anidada del `compactMap` de guardar, porque esa
  clausura no está aislada al actor principal. La unidad (y el
  locale/sesiones donde hacía falta) se captura antes de la
  clausura en Ajustes, Setup, Héroe y Mapa, con test que barre
  todo iOS buscando el patrón.

## [1.11.4] - 2027-01-01

### Corregido

- **Error de compilación iOS en el switch kg/libras**: Xcode
  rechazaba el `Binding(get:set:)` a mano de Ajustes y Setup
  («Main actor-isolated property 'weightUnit' can not be
  referenced from a nonisolated context»), porque esas clausuras
  no están aisladas al actor principal. Ahora el Picker usa
  `@Bindable`, el patrón de Apple para Observation, enlazando
  directo con la propiedad observable; al cambiar se convierten
  los borradores y se sincroniza la unidad igual que antes.
- **Consola de Xcode con avisos de Liquid Glass**: la píldora
  «Guardando…» y la tarjeta de descanso entraban desplazándose
  (`.move`), lo que hace nacer el cristal con altura cero y
  repetía «glassEffect() tried to update multiple times per
  frame» y errores de conversión de frame. Ahora entran solo
  con fundido y la animación de guardado va acotada al overlay,
  no a todo el TabView. Liquid Glass intacto.

## [1.11.3] - 2027-01-01

### Corregido

- **Tarjeta preview en X seguía gris por caché**: X había
  cacheado la tarjeta de hstquest.com y /en de antes del arreglo
  y al republicar servía la genérica, aunque las meta y el PNG
  ya respondían bien a Twitterbot. Las imágenes OG pasan a
  nombres versionados nuevos (`/og-2027.png` y
  `/og-en-2027.png`) en todas las páginas para forzar que X
  las lea de nuevo.

## [1.11.2] - 2027-01-01

### Corregido

- **Tarjeta preview en X sin imagen**: la imagen Open Graph vivía
  en `/api/og` y `robots.txt` bloquea `/api/`, así que el robot
  de X no podía leerla y la tarjeta salía gris con icono
  genérico. Ahora es PNG estático 1200×630 en `/og.png` y
  `/og-en.png`, fuera de `/api/`, en todas las páginas. La
  tarjeta aprobada por Stefano: «Adiós, libreta. Haz un Boost
  a tus entrenos con el método HST. Tus kilos, calculados»,
  puntos clave (ciclo 24 sesiones, 15·10·5 RM, kg/lb, ES/EN),
  anillos casi completos, logo oficial sin recrear y fondo
  monocromático oficial con transparencia. ES en hstquest.com
  (`/og.png`) y EN en hstquest.com/en (`/og-en.png`).

## [1.11.1] - 2027-01-01

### Corregido

- **Web: drag and drop de Misión sin flickering en el borde**.
  Al pasar por encima del borde de la caja siguiente el hueco de
  inserción parpadeaba: «después de una» y «antes de la siguiente»
  se pintaban como destinos distintos y el margen del hueco
  desplazaba la caja bajo el dedo, oscilando el destino. Ahora el
  destino es canónico por hueco, se calcula sobre la geometría
  congelada al empezar el arrastre y con histéresis en el punto
  medio: el indicador cambia una sola vez al cruzar de verdad.
  Se mantiene la regla de soltar solo con caja intermedia visible.
- **Web: drag and drop de Misión solo con caja intermedia visible**.
  El reordenamiento solo se ejecuta si el hueco de inserción que
  marca la posición destino llegó a aparecer en pantalla y sigue
  visible al soltar; soltar sin indicador (arrastre rápido, hueco
  fuera de pantalla, sobre la propia caja o cancelación del
  puntero) ya no posiciona la caja a ciegas: se queda donde estaba.

## [1.11.0] - 2027-01-01

### Añadido

- **Switch kg/libras en Ajustes, web e iOS** (también en el setup):
  kg por defecto e independiente del idioma — en inglés no se
  fuerzan libras, manda el switch del usuario. La preferencia
  (`weightUnit`) vive en el estado de la cuenta y se sincroniza
  entre web e iOS, con caché local para el primer pintado. Todos
  los pesos se muestran y se introducen en la unidad elegida
  (máximos 15RM/10RM/5RM, cargas de sesión, peso corporal y
  gráficas, detalle, medallas, rutina compartida) con la unidad
  visible; por dentro los datos siguen en kg canónicos, así que
  cálculos HST, redondeo de discos y Apple Health no cambian.
  Conversión 1 kg = 2,20462 lb; cargas mostradas a la media libra,
  campos editables con un decimal y entrada en lb guardada en kg
  con dos decimales.
### Corregido

- **iOS: escalera Boost diez veces menor que en web**. La fórmula
  Swift redondeaba sin paréntesis: Sesión 2 Boost +20% salía al
  10,9% (7,5 kg con 15RM 70) en vez de al 100,9% de la web
  (70,5 kg). Corregido el paréntesis; web era la correcta.
- **Tests de develop en verde tras kg/libras**: conteo 437 en las
  aserciones, medallas envueltas en StoresProvider, lectura de
  archivos iOS y tipos API regenerados (`weightUnit` opcional).
- **Web: el despliegue de develop del switch kg/libras fallaba**
  en el build (`Medals.tsx`): la rejilla de medallas pedía la
  descripción de Tonelaje sin la interpolación de cantidad y
  unidad, y el `t()` tipado no compilaba, así que develop seguía
  sirviendo la versión anterior sin el switch en Ajustes. La
  rejilla ahora pasa `amount`/`unit` igual que el detalle.
- **iOS: cambiar de idioma ya no exige reiniciar la app**. El
  idioma se leía de forma estática (`@AppStorage` + lecturas
  directas de UserDefaults), así que las pestañas ya creadas no
  tenían ninguna dependencia que SwiftUI pudiera observar y
  conservaban los textos viejos hasta relanzar. Ahora el idioma
  es observable en `AppState`, las vistas leen
  `app.locale`/`app.localizedBundle` y la raíz aplica el locale
  al entorno: el cambio se refleja al instante.
## [1.10.2] - 2027-01-01

### Corregido

- **Margen iOS desplazado por el fondo ambiental**: tras el
  pull, las capturas en Pro Max (440 pt) mostraron título
  en x≈20,7 pt y tarjetas en x≈10 pt. Los halos de 460 pt
  del fondo, como hijos de un ZStack, ensanchaban el
  contenedor y lo centraban: (460-440)/2 = 10 pt de
  desplazamiento. Ahora van en overlay con recorte, sin
  proponer tamaño, y el margen de 20 pt es real. Chips de
  series con altura proporcionada. Presets de descanso
  (1/2/3/5 min, −30 s, +30 s) en píldora de una línea y
  leyenda de Actividad en curso sin truncar.

- **Margen iOS alineado con el título en Pro Max**: las
  capturas de Stefano mostraron el contenido pegado al
  borde con el título a 20 pt; `.scenePadding` es padding
  de escena y en un ScrollView iPhone da casi cero. Nuevo
  `pageMargin()` con el margen del sistema según ancho
  (20 pt en Pro Max/Plus, 16 en compactos) en las cuatro
  pestañas, setup, login y hojas. Chips de series sin el
  padding que los hinchaba, fuera la cabecera duplicada
  «AJUSTES» y «Salir» con el naranja de contraste AA.
  Solo iOS en develop.

- **Reauditoría iOS punto por punto según Apple
  Design/SwiftUI** (diseño y componentes incluidos):
  la píldora «Guardando…» ya respeta Reducir
  movimiento, los botones de cerrar y papelera llegan
  al área táctil HIG de 44 pt, la medalla y el recorte
  de foto tienen acciones VoiceOver equivalentes a sus
  gestos, el texto secundario sube de opacidad con
  Aumentar contraste y el fondo ambiental se simplifica
  con Reducir transparencia. Solo iOS en develop.


- **Reducir movimiento en iOS según Apple Design/HIG**:
  con «Reducir movimiento» activado en el iPhone, los
  springs de anillos/XP, gráficos, hueco del
  drag-and-drop, descanso, chips de series y giro de
  medalla se sustituyen por fundido suave o cambio
  directo, sin desplazamiento ni escala; el rebote del
  check y la escala de la caja arrastrada también se
  apagan. Con la opción desactivada, todo como antes.
  Solo iOS en develop.

- **Auditoría iOS contra la documentación SwiftUI/HIG de
  Apple**: navegación, márgenes del sistema, Dynamic Type,
  controles nativos y localización conformes. Corregidos
  los controles sin nombre VoiceOver (Toggle de negativas
  con etiqueta vacía, Slider de desacondicionamiento y
  papelera de Setup sin etiqueta) y los anillos de
  Actividad marcados decorativos para VoiceOver, porque el
  dato lo leen las leyendas. Solo iOS en develop.

- **Margen del sistema y Dynamic Type en iOS según Apple
  Design/HIG**: fuera el `pageMargin` fijo de 16 pt (en un
  Pro Max el margen del sistema es el de anchos mayores);
  el contenido usa `.scenePadding(.horizontal)` en las
  cuatro pestañas, setup, login y hojas, con el título
  grande nativo que colapsa y queda fijo. Las fuentes de
  tamaño fijo pasan a estilos semánticos o `@ScaledMetric`
  para responder al tamaño de letra del usuario, y el asa
  de arrastre y los chips de series suben al área táctil
  mínima de 44 pt. Solo iOS en develop, pendiente de la
  prueba de Stefano en su iPhone.

- **Título nativo iOS según Apple Design**: el título
  propio alineaba las tarjetas a 20 pt pero se perdía el
  título grande de navegación que colapsa y queda fijo al
  hacer scroll. Stefano decidió seguir lo que manda Apple
  Design con SwiftUI: vuelve el `navigationTitle` nativo en
  Mapa, Misión, Héroe y Ajustes, fuera `PageTitle` y la
  barra oculta, y el contenido se alinea al margen del
  sistema en iPhone (`AppLayout.pageMargin` 20→16 pt),
  igual a izquierda y derecha. Solo iOS en develop,
  pendiente de la prueba de Stefano en su iPhone.
- **Título de página iOS en la misma línea que las
  tarjetas**: el margen único de 20 pt no bastaba porque el
  título grande era el de navegación de SwiftUI, con inset
  del sistema fuera del padding de página; en la tira de
  Mapa de Stefano el título arrancaba a la derecha de la
  tarjeta ACTIVIDAD. Mapa, Misión y Héroe usan ahora un
  título propio (`PageTitle`) dentro del mismo contenedor
  y la barra de navegación se oculta en las cuatro
  pestañas: título, títulos de sección y borde izquierdo
  de las tarjetas comparten x = 20 pt y el margen derecho
  es el mismo espacio. Solo iOS en develop, pendiente de
  la prueba de Stefano en su iPhone.

- **Margen lateral único en iOS alineado con el título**:
  toda la app comparte la línea donde empieza el título de
  la página («Mapa», «Misión»…) y ese mismo espacio queda
  como margen derecho. Constante compartida
  `AppLayout.pageMargin` (20 pt) en Mapa, Misión, Héroe,
  Ajustes, setup, login y hojas; el detalle de sesión y la
  celebración iban a 24 pt y quedan unificados a 20. El
  padding interno de las tarjetas no cambia. Solo develop,
  pendiente de la prueba de Stefano en su iPhone.
- **Leyendas de Actividad compacta en iOS a la izquierda**:
  tras empujarlas al borde derecho quedaba un hueco raro entre
  el círculo y el texto. Las tres leyendas vuelven junto a los
  anillos, con la misma separación que en Mapa (20) y el
  `Spacer` al final, y el texto sube un paso (valor
  `.subheadline`→`.headline`, etiqueta
  `.footnote`→`.subheadline`) en una sola línea. Anillos
  grandes y variante de Mapa intactos. Solo develop,
  pendiente de la prueba de Stefano en su iPhone.
- **Asa de tres rayas en iOS centrada en su franja**: en la
  tarjeta de ejercicio de Misión había 12 pt del divisor a las
  rayas y 32 pt de las rayas al borde derecho, porque la
  franja medía 48 y el padding de la caja sumaba 20 a la
  derecha. La franja pasa a 68 hasta el borde (48 de layout
  más los 20 recuperados con padding negativo) y las rayas
  quedan centradas con 22 pt a cada lado, con el área táctil
  36×36 y el arrastre intactos. Solo develop, pendiente de la
  prueba de Stefano en su iPhone.
- **Email de la cuenta en iOS con fuente menor**: en la tarjeta
  de cuenta el email partía en dos líneas con guion junto al
  botón Salir. Pasa de `.subheadline` a `.caption` de tamaño
  fijo, sin autoescalado, para que entre en una línea; un email
  aún más largo puede partir en dos. Solo develop, pendiente
  de la prueba de Stefano en su iPhone.
- **Espaciado de la tarjeta de Actividad compacta en iOS**: en
  Misión media caja quedaba vacía a la derecha. La variante
  compacta agranda los anillos (96→120, 70→90, 44→60, trazo
  10→12), sube las fuentes de las leyendas (valor a
  `.subheadline`, etiqueta a `.footnote`), separa más las
  leyendas (10→16) y pone el hueco entre anillos y leyendas
  para que estas lleguen al borde derecho. La variante grande
  de Mapa no cambia. Solo develop, pendiente de la prueba de
  Stefano en su iPhone.
- **Subtítulo de sesión en iOS sin traducir a inglés**: bajo
  «Session 2» salía «15 repeticiones por serie · escalera al
  10.9% de tu 15RM». Causa: `HSTLogic.fmt` devuelve texto, la
  clave en tiempo de ejecución lleva `%@` para el porcentaje y
  el catálogo tenía `%lld`, así que nunca casaba. Corregidas
  esa clave y las dos hermanas (detalle de sesión en Mapa y
  etiqueta de accesibilidad), y añadidas al catálogo las que
  faltaban («Modo», descripción Boost/Pro, «Escanea el QR…»,
  «Compartir enlace», «Arrastrar ejercicio para reordenar»).
  Solo develop, pendiente de la prueba de Stefano en inglés.
- **Leyendas de Actividad en iOS a una sola línea**: valor y
  etiqueta de cada anillo («1/24 sesiones del ciclo»,
  «1/3 esta semana», «Nv 1 100/300 XP») van ahora en la misma
  línea en Mapa y en Misión, con la fuente del valor un paso
  menor y ambas partes fijadas con `lineLimit(1)` y escala
  mínima 0,75. Solo develop, pendiente de la prueba de
  Stefano en su iPhone.
- **Chips de series en iOS a una sola línea**: la fuente del chip
  baja de `.subheadline` a `.footnote` y el título queda fijado
  con `lineLimit(1)` y escala mínima 0,8, para que «Serie 2» y
  «Serie 3» dejen de partir en dos líneas y los tres chips midan
  lo mismo. Solo develop, pendiente de la prueba de Stefano en
  su iPhone.

## [1.10.1] - 2027-01-01

### Corregido

- **iOS no compilaba por un literal de string partido entre
  líneas** en `MapaView.swift` (fila de descanso/fin de semana):
  Swift daba «Unterminated string literal» y errores en cascada
  («Missing argument for parameter 'verbatim'»). El texto de
  detalle se calcula antes en una constante y la interpolación
  queda en una sola línea, con test de regresión que barre
  todos los `.swift` buscando literales sin cerrar. La web no
  cambia; solo sube la versión sincronizada.

## [1.10.0] - 2027-01-01

### Añadido

- **Logo nuevo en SVG vectorial**: H crema con dos chevrones ámbar
  planos (`#ffd23e` arriba, `#ff8a00` abajo) que terminan en la
  medianía de los montantes (x=320/704, módulo 64 en lienzo 1024)
  sobre azul noche `#0b0e1a`, como flecha de aventura. Fuente única
  en `public/logo.svg` (favicon SVG y cabeceras, sin pixelar),
  idéntica en `resources/icon.svg` para iOS y con las cuatro
  variaciones versionadas en `brand/` (oscuro, blanco y monocromos
  con stroke 8) y su README de marca. PNG solo donde la plataforma
  lo exige —favicon 192 de Google, apple-touch-icon 180, tarjeta OG
  y correo—, generado desde el SVG en el build. Manifest web con
  el icono SVG y el PNG de respaldo.

### Corregido

- **Flash del prerender de la landing**: el HTML inicial ES/EN
  replica ahora el primer viewport React completo (fondo ambient,
  contenedor `#app`, cabecera con selector ES/EN, hero y teléfono)
  con fuente del sistema y tema guardado aplicado antes del primer
  pintado; el párrafo SEO del hero se renderiza igual en React y
  los bloques dejan de entrar con animación de montaje. SEO en
  todas las páginas, sin mini salto al montar. La 404 estática única
  responde en inglés bajo `/en/*` y en español en el resto, con
  estado 404 real y `noindex`.

### Añadido

- **404 real, landing prerenderizada, code-splitting y página
  editorial de culturismo clásico** (ES/EN): Vercel solo reescribe
  las rutas SPA conocidas (login, app y `/rutina/<código>`), así
  que una URL desconocida sirve `404.html` con estado 404 real;
  el HTML inicial de la landing ES/EN lleva contenido indexable
  visible antes del JS; login y layout de la app cargan lazy por
  ruta y React/MobX/i18n van en chunks vendor cacheables (chunk
  principal de 582 a 349 kB); y una página editorial separada,
  enlazada desde el método con una tarjeta editorial visible
  antes del cierre y en el sitemap, compara el culturismo
  clásico de Arnold, Mr. Olympia y el Arnold Classic frente a
  HST, sin afiliación ni imágenes, con testosterona y péptidos
  tratados sin protocolos, compra ni promesas. La landing
  principal sigue limpia de esos temas.

### Corregido

- **Una sola 404, simple y estática**: queda solo
  `public/404.html` con estado 404 real y noindex, diseño
  «Error 404 · 15 · 10 · 5 / Esta sesión no existe» sin gráfico
  entre los dos cuatros, enlaces ámbar y botón con texto oscuro
  sobre ámbar. La página 404 de la SPA se elimina y su ruta
  comodín redirige a la estática.

- **Sin página fantasma al volver a inicio y botones legibles**:
  el prerender replica el hero real de la landing (cabecera,
  titular, pitch, botones y tira) con CSS crítico acotado a
  `.prerender`, así no hay flash entre el método y el montaje
  de React ni el CSS crítico pinta el texto de los botones
  ámbar sobre el degradado ámbar en modo noche; el hero ya no
  entra con animación de subida que delataba el cambio.

- **404 estática simple e hipervínculos legibles**: enlaces en
  ámbar legible sobre fondo oscuro, sin azul por defecto ni
  subrayado.

- **Enlaces sin subrayado** en landing, método, editorial, 404
  y pie (ES/EN): la affordance va por color, peso, hover y
  foco visible, sin líneas de hipervínculo.

- **Rewrites de Vercel válidos**: el grupo regex
  `/(login|mapa|…)/?` hacía que Vercel rechazara los
  despliegues de develop; ahora cada ruta SPA tiene su rewrite
  propio y el enlace editorial se ve en develop oficial.

- **SEO de landing y método orientado a métodos de entrenamiento,
  fitness y musculación** (ES/EN): títulos y descripciones cortas
  con Boost/Pro e hipertrofia, Open Graph/Twitter alineados,
  páginas del método con Boost frente a Pro y preguntas frecuentes
  de masa muscular y rutina full body de 3 días, schema sin
  precios Plus aún no vendibles, sitemap con `lastmod` al día,
  `robots.txt` cierra `/rutina/` y app/login/rutinas compartidas
  llevan `X-Robots-Tag: noindex`. Sin keyword stuffing ni páginas
  puerta; marca y «HST sin la libreta» intactos.

## [1.9.3] - 2026-12-30

### Corregido

- **Drag and drop en Misión por inserción entre cajas**: soltar un
  ejercicio sobre otra tarjeta insertaba siempre antes del
  destino, así que mover de arriba hacia abajo no hacía nada.
  Ahora es inserción entre cajas, no intercambio: al arrastrar
  desde las tres rayas se abre y resalta el hueco entre las dos
  cajas destino —también al inicio y al final de la lista— y al
  soltar la tarjeta entra exactamente en ese espacio, en ambos
  sentidos (primero→último, último→primero e intermedios con
  tests); en iOS un solo gesto puede bajar/subir varias
  posiciones. Solo agarra desde las tres rayas; scroll normal,
  series, kilos y cronómetro intactos. Suite en **400 tests**.

### Añadido

- **Landing ES/EN anuncia Boost y Pro**: nueva sección «Última
  actualización · Ya disponible» — ahora es mucho más fácil con
  Boost +10 % y Boost +20 % (solo agregas tu ejercicio con tu
  15RM habitual y la app calcula el viaje del ciclo hasta esa
  meta) y se mantiene el método Pro para personalizar los pesos
  con más experiencia. Meta SEO actualizado. Suite en **393
  tests**.

## [1.9.2] - 2026-12-30

### Añadido

- **Hard reset único con copia previa verificada**: endpoint
  protegido por `CRON_SECRET` con dry-run por defecto; al
  ejecutar copia todo el store privado a
  `hst-quest-backups/pre-hard-reset-2026-12-30/` con manifiesto
  SHA-256, verifica la copia releyéndola y solo entonces borra
  estados, fotos de progreso y enlaces de rutina, conservando
  cuenta, login y foto de perfil para que cada usuario escoja
  Boost +10/+20 o Pro desde la configuración inicial.
  Idempotente. Suite en **390 tests**.

## [1.9.1] - 2026-12-30

### Corregido

- **Contraste en modo claro**: los eyebrow y etiquetas en
  ámbar («CYCLE 1 · HST QUEST», «ACTIVITY», «15 REPS»,
  «TODAY'S MISSION» y equivalentes en Mapa, Misión, Héroe,
  Ajustes y landing) no se leían sobre fondo claro. Nuevo
  token de texto acento (`--amber-text` web, `hstAccent` iOS)
  oscurecido solo en light a #8a3d00, contraste AA sobre los
  fondos claros; dark, rellenos, gradientes, botones y
  anillos sin cambios. Suite en **387 tests**.

## [1.9.0] - 2026-12-30

### Corregido

- **Fechas en inglés en orden mes-día**: función central de
  formato por idioma (`formatCalendarDate` web e iOS) para
  todas las fechas visibles del Mapa, calendario, bloqueo,
  atraso, detalle de sesión, peso, fotos y medallas. En
  inglés «Wed, Jan 1» y «Wednesday, January 1», nunca
  «Wed 1 Jan»; en español «mié, 1 ene». Web e iOS, con tests
  ES/EN de fechas concretas. Suite en **384 tests**.

- **Indicador de modo en Mapa y Misión**: bajo el nombre, en
  la misma línea de la racha, y en Misión tras «Bloque x»,
  ahora se ve el modo activo: «Boost 10%», «Boost 20%» o
  «Pro». Web e iOS, español e inglés.

- **Mensaje de sesión iniciada según método**: al crear la
  aventura (y al cargar una rutina compartida) el aviso decía
  siempre «sesión 1 al 70%». Con Boost Performance (+10% o
  +20%) la sesión 1 es el peso habitual, así que ahora dice
  «sesión 1 al 100%»; en método Pro se mantiene el 70%. El
  texto se compone en front/iOS (no viene del backend), en
  español e inglés, web e iOS. Suite en **384 tests**.


- **Anillo verde de XP al crear ejercicios**: en Boost
  Performance, guardar un ejercicio nuevo en Ajustes y aterrizar
  en Mapa hacía crecer el círculo verde de experiencia como si
  crear el ejercicio diera XP. La fracción no subía (crear
  ejercicios no da XP y, con series marcadas, se diluye); el
  anillo se montaba vacío y animaba hasta su valor en cada
  entrada a Mapa/Misión. Ahora los anillos de Actividad nacen en
  su fracción real, sin animación de entrada desde cero, y solo
  animan los cambios ya en pantalla (cada «Hecha»). Web e iOS.

- **Deshacer secuencial inverso en Misión**: con 3 Hecha solo
  se puede deshacer la 3, luego la 2, luego la 1; las Hecha
  anteriores quedan bloqueadas para deshacer mientras haya una
  posterior marcada (siguen viéndose Hecha). Deshacer todas de
  golpe sigue siendo solo con «Reiniciar ejercicio». Refuerzo
  en botón, store web y AppState iOS para que ningún toggle
  cree huecos; deshacer la última detiene el descanso y el
  cronómetro mantiene su comportamiento (Hecha 1 → descanso
  entre anterior y activo, cancelar/terminar habilita solo la
  siguiente, cancelar→reiniciar→Hecha 1 lo vuelve a mostrar).
  Web e iOS. Suite en **363 tests**.

- **Cronómetro tras cancelar y reiniciar**: cancelar el
  descanso corriendo, reiniciar el ejercicio y marcar la Serie 1
  vuelve a mostrar el cronómetro entre el ejercicio anterior y
  el activo, con la Serie 2 bloqueada hasta terminar o
  cancelar. La señal de parada del reset ya no apaga el
  descanso nuevo al remontarse.

### Añadido

- **Descansos y fin de semana en el Mapa, con fechas reales**:
  el recorrido entre sesiones muestra el calendario del método
  — entreno fijo lunes, miércoles y viernes, martes y jueves
  descanso, sábado y domingo fin de semana — con la fecha de
  cada sesión y día libre. Empezar cualquier día funciona: la
  sesión 1 cae el primer lun/mié/vie desde el inicio del ciclo
  (inicio miércoles: sesión, descanso, sesión, fin de semana,
  sesión…; inicio viernes: sesión, fin de semana, sesión…; en
  día libre ese día se ve primero) y el bloque se estira los
  días calendario que necesite. La fecha de inicio del ciclo
  se persiste en el perfil (`cycleStartDate`, fecha local) al
  crear el mapa, reiniciar, cambiar la estructura, importar
  una rutina o empezar ciclo nuevo; en cuentas existentes se
  deriva de la primera sesión completada o de la creación sin
  reescribir historia. Son nodos visuales de recuperación, sin
  ser sesiones: no dan XP, no se marcan, no cuentan en
  progreso, anillos, racha ni medallas. Web e iOS, ES/EN.
  Suite en **371 tests**.

- **Bloqueo hasta el día planeado y recálculo al terminar
  tarde**: la siguiente sesión queda deshabilitada hasta su día
  planeado (fecha local) en Mapa y Misión, con refuerzo en
  lógica/store web y AppState iOS: ni Hecha ni completar antes.
  Si el día pasa sin realizarla, queda disponible/atrasada, no
  se pierde ni se salta. Al terminarla, el calendario se
  recalcula desde la última sesión completada y su fecha real:
  la siguiente cae el primer lunes/miércoles/viernes dejando al
  menos un día de descanso (lunes→miércoles, martes→viernes,
  miércoles→viernes, jueves→lunes, viernes→lunes,
  sábado→lunes, domingo→miércoles). El historial completado no
  se reescribe y los descansos/fin de semana se mueven con el
  nuevo plan. Martes, jueves y fin de semana se explican en el
  Mapa como día libre de Cardio, estiramientos, ejercicio suave o descanso, sin cargar peso, no descanso estricto obligatorio. Web e iOS,
  ES/EN.

- **QR para compartir rutina**: además del enlace, QR bonito
  en tarjeta naranja en Misión y Ajustes, generado en el
  cliente (web) y con CoreImage nativo (iOS).

- **Modo Boost Performance por defecto** al crear el mapa
  (Boost +10%, solo 15RM) y selector en Ajustes. El método
  habitual pasa a llamarse **Pro**, para expertos, con
  15/10/5RM personalizables, y sigue meta→inicio con la
  escalera 70→100%; Boost +10%/+20% se genera inicio→meta:
  día 1 en tu peso habitual (100%) y +10/+20% al final del
  ciclo, repartido entre todas las sesiones, nunca más del
  20%. En Boost solo se introduce el 15RM habitual: 10RM y
  5RM se intuyen según HST (×1,25 y ×1,5) y se muestran
  calculados, no editables; en Pro los tres campos
  siguen editables. Web e iOS. Suite en **360 tests**.

- **Reset por ejercicio en Misión**: «Reiniciar ejercicio»
  deselecciona todas las series Hecha de ese ejercicio y lo
  vuelve al estado 0, sin tocar otros ejercicios, kilos ni
  orden; el cronómetro de descanso desaparece y el secuencial
  se desbloquea desde la Serie 1. Web e iOS. Suite en
  **353 tests**.

- **Reordenar ejercicios en la sesión con drag and drop**: asa de
  arrastre en la sección derecha de cada tarjeta de Misión
  (separador fino y tres rayas claras, web e iOS; solo las
  tres rayas agarran, el resto de la sección deja pasar el
  scroll normal sin activar el reordenado) para
  saltar una máquina ocupada y seguir con otro ejercicio sin
  perder series marcadas ni kilos. El orden no es fijo: se puede
  cambiar en el momento del entrenamiento o al día siguiente, y
  el orden que dejas persiste como nuevo orden base. Decisión:
  id estable por ejercicio (las series van por id) más campo
  `order` entero reindexado 0..n-1 en el mismo documento de
  estado por cuenta (Blob/archivo/memoria); estados anteriores
  se migran por su posición en el array. Enteros reindexados en
  vez de claves fraccionarias porque la rutina vive en un solo
  documento: reordenar es una sola escritura atómica del estado.
- **Compartir rutina usuario a usuario**: «Compartir mi rutina»
  en Misión y Ajustes crea un enlace `/rutina/<código>` (caduca
  en 30 días, revocable) con ejercicios, grupos, orden y
  series, **sin pesos**. Quien lo abre ve la estructura, entra
  con Google, pone sus kilos y la carga en su cuenta sin
  teclear ejercicio a ejercicio; si ya tenía aventura conserva
  héroe, XP, medallas y peso corporal y se reinicia el progreso
  del ciclo. API nueva `POST/GET/DELETE /api/routine-shares` y
  `POST /api/routine-shares/:code/import`, con OpenAPI
  regenerado; borrar la cuenta borra también sus enlaces.
  Suite en **353 tests**.
- **Descanso entre series de 3 minutos, ajustable al vuelo**: entre
  series del ejercicio activo arranca un temporizador visible
  de 3:00 por defecto, con animación de aparición justo encima
  del ejercicio activo, entre el anterior y este, para verlo sin
  scroll al principio de Misión; al terminar el ejercicio
  desaparece; tras la serie que completa el ejercicio
  no arranca y cualquier cuenta en curso se detiene, con presets
  1/2/3/5 min y ±30 s durante la sesión; el preset elegido queda
  guardado como preferencia. Pausable y cancelable; mientras
  cuenta (también en pausa) los botones Hecha restantes de ese
  ejercicio quedan bloqueados y al terminar o cancelar se
  habilita solo la siguiente serie, secuencialmente (Serie 2 y
  luego Serie 3); no bloquea reordenar. Vibra al terminar en la
  web y tiene paridad en iOS.

## [1.8.6] - 2026-12-29

### Retirado

- **Vercel Web Analytics fuera**: el paquete `@vercel/analytics`, el
  wrapper de eventos y los eventos de click se retiran por completo
  (en Pro se cobra por evento y no se quiere pagar analítica). Nunca
  se activó en el panel de Vercel, así que no registró ni cobró
  nada. Test de regresión `tests/no-analytics.test.ts`. Suite en
  **336 tests**.

## [1.8.5] - 2026-12-29

### Añadido

- **Vercel Web Analytics con eventos de click**, sin cookies ni
  datos personales: visitas más `enter_train_click` («Entrar a
  entrenar», con zona), `method_click` («El método HST»),
  `plus_click` (tarjeta Plus), `language_change` (selector ES/EN)
  y `login_completed` (login con Google). El script va por el
  mismo origen (`/_vercel/insights/*`), cubierto por la CSP
  actual sin abrir dominios; solo registra cuando Web Analytics
  está activado en el panel de Vercel del proyecto. Suite en
  **339 tests**.

## [1.8.4] - 2026-12-29

Corrección sobre la v1.8.3, sin cambios incompatibles de API ni de
formato de datos: por SemVer sube la versión de parche. Suite web
en **335 tests**.

### Corregido

- **Favicon visible en Google**: el único icono declarado era un SVG
  en `data:` URI, formato que Google Search no admite para mostrar
  favicon en resultados (enseñaba el globo genérico). Ahora las
  cuatro páginas HTML declaran `favicon-192.png` (192×192, múltiplo
  de 48) y `apple-touch-icon.png` (180×180), generados en cada build
  con `scripts/generate-favicon.mjs` (mismo arte que
  `resources/icon.svg`, incrustado porque `.vercelignore` excluye
  `resources/` del despliegue) y
  excluidos del catch-all de la SPA en `vercel.json`. Y nombre del
  sitio en resultados: faltaba el structured data `WebSite` en la
  home (solo había `SoftwareApplication` y `og:site_name`), así que
  Google enseñaba «hstquest.com» en vez de «HST Quest»; añadido en
  `index.html` y `en.html`. Suite en **335 tests**.

## [1.8.3] - 2026-12-29

Limpieza sobre la v1.8.2, sin cambios incompatibles de API ni de
formato de datos: por SemVer sube la versión de parche. Suite web
en **334 tests** (cobertura 92,71 % líneas / 94,21 % funciones).

### Eliminado

- **Código muerto: acceso demo y huérfanos**: retirado entero el modo
  demo anterior a Google (endpoint `POST /api/auth/demo`, `DemoLoginDto`,
  `demoEnabled` en `/api/auth/config`, `ALLOW_DEMO_AUTH`, UI web e iOS,
  textos i18n y la clave `hst-quest:demo-name`), la página huérfana
  `src/pages/Quest.tsx` (699 líneas sin ruta ni import), los hooks sin
  uso `useLocalStorage` y `useDebouncedCallback` y helpers sin uso
  (`forbidden`, `MEDAL_IMAGE_URL`, tipos `Avatar`/`ApiErrorBody`).
  Google queda como único acceso; las sesiones demo heredadas
  (`provider: "demo"`) se conservan para poder salir y entrar con
  Google. Los tests de API firman la sesión con un arnés propio
  (`tests/session-cookie.ts`) en vez del login demo, y
  `tests/dead-code.test.ts` impide que el código retirado vuelva.
  OpenAPI y tipos regenerados; README bilingüe y conteo al día
  (334 tests, cobertura 92,71 % líneas / 94,21 % funciones). Sin
  cambio de comportamiento visible con Google activo.

### Añadido

- **Fichero `LICENSE` en la raíz**: la licencia de escaparate solo
  constaba en la sección «Licence»/«Licencia» del README bilingüe, sin
  fichero `LICENSE`, así que GitHub mostraba la licencia del repo
  vacía. Ahora el aviso completo (todos los derechos reservados, sin
  licencia de uso, copia o distribución salvo autorización expresa
  del autor; dependencias de terceros bajo sus propias licencias) vive
  en `LICENSE`, enlazado desde ambos README, con regresión en el test
  de paridad bilingüe en el mismo commit. No es una licencia open
  source: GitHub la mostrará como licencia propia («Other»), no como
  MIT ni similar.

### Corregido

- **Revertido el login de Google por redirect en iOS; popup para
  todos**: a orden de Stefano («revierte toda la locura en `develop`
  con el redirect URI, antes funcionaba a ratos») se deshace entero
  el experimento de los PR #64–#66, que nunca llegó a producción. El
  botón de Google vuelve a modo popup en todos los navegadores,
  incluido iOS/Safari y Chrome iOS, como en la v1.8.2: fuera la
  detección de navegador (`src/lib/google-login-mode.ts`), el
  endpoint POST/GET `/api/auth/google/redirect` con su CSRF de doble
  envío, su entrada serverless `api/auth/google/redirect.ts`, el
  aviso de vuelta con `?error=google` y la apertura de `form-action`
  a `accounts.google.com` en la CSP; OpenAPI y tipos regenerados sin
  esa ruta. Se conservan el COOP `same-origin-allow-popups` de la
  v1.8.2 y la delegación `identity-credentials-get` a Google en la
  `Permissions-Policy`, porque no era solo del redirect: el iframe de
  Google la necesita para el selector FedCM del botón en modo popup
  en Chrome. También se conserva, adaptado, el test genérico que
  exige una entrada serverless en `api/` por cada ruta de
  `server/app.ts`. Las URI de redirección registradas en Google Cloud
  para el experimento quedan sin uso, inofensivas; no hace falta
  tocar Google Cloud. En iOS el popup seguirá intermitente como
  antes: es el comportamiento aceptado. Suite en **338 tests**
  (cobertura medida de nuevo: **93,05 % de líneas y 94,24 % de
  funciones**, como en la v1.8.2), con regresión de popup en iPhone
  (Safari y Chrome iOS) y de ausencia de la ruta de redirect.

- **Changelog y README bilingüe al día con la v1.8.2**: el historial de
  versiones del README (inglés y español) se había quedado en la v1.4.0
  y ahora resume también v1.4.1–v1.8.2; la cobertura anunciada era la de
  la v1.6.0 (93,87 % / 95,60 %) y pasa a la medida en la v1.8.2
  (**93,05 % de líneas y 94,24 % de funciones**, stores MobX
  99,32 % / 97,22 %), con el test de paridad bilingüe actualizado en el
  mismo commit; la estructura del proyecto recoge `src/i18n`, la landing
  y la 404, `server/email.ts`, `server/backup.ts`, `server/security.ts`,
  las tarjetas generadas en servidor y las entradas `api/` actuales; y
  los enlaces de comparación del final del changelog apuntan al último
  tag publicado. Sin cambios de código de producto: suite en
  **333 tests**.

## [1.8.2] - 2026-12-28

Hotfix sobre la v1.8.1, sin cambios incompatibles de API ni de
formato de datos: por SemVer sube la versión de parche. Suite web
en **333 tests**.

### Corregido

- **Login de Google en el móvil**: el sitio estático llevaba la
  cabecera COOP `same-origin`, que corta `window.opener` del popup
  de Google en navegadores sin FedCM (Safari en iPhone): el usuario
  elegía cuenta y el popup se quedaba varado en
  `accounts.google.com/gsi/transform`, sin que la credencial
  volviera a la página. Ahora es `same-origin-allow-popups`, que
  mantiene el aislamiento y deja pasar el popup de login, con test
  de regresión sobre `vercel.json`.

## [1.8.1] - 2026-12-28

Hotfix sobre la v1.8.0, sin cambios incompatibles de API ni de
formato de datos: por SemVer sube la versión de parche. Suite web
en **333 tests**.

### Corregido

- **Borrado de cuenta en iOS solo abajo**: la fila «Eliminar mi cuenta
  y mis datos» no va en la tarjeta de cuenta, arriba de Ajustes, donde
  resultaba muy agresiva; queda solo en la sección de reinicios, al
  final, igual que en la web. Un test de regresión vigila que no
  vuelva a la tarjeta de cuenta.

## [1.8.0] - 2026-12-28

Funcionalidad nueva compatible sobre la v1.7.0, sin cambios incompatibles
de API ni de formato de datos: por SemVer sube la versión menor. Es el
release del correo propio: soporte oficial en `support@hstquest.com`
enlazado donde hace falta y justificante de baja por correo con medalla
de participación, enviado de verdad con Resend. Suite web en **333 tests**.

### Añadido

- **Correo de soporte oficial**: `support@hstquest.com` (Zoho Mail
  sobre el dominio propio) enlazado donde hace falta, en español e
  inglés y sin página de contacto personal: pie de la landing,
  páginas del método HST, página 404, Ajustes en web e iOS, datos
  estructurados de la landing, contacto de OpenAPI y firma del
  correo de confirmación de borrado. Suite web en **333 tests**.

- **Justificante de baja por correo**: la confirmación de borrado es
  ahora un justificante en español e inglés que deja constancia de
  que, a petición del usuario, su cuenta y sus datos ya no constan
  en la base de datos (con la purga de copias de seguridad en 14
  días), le invita a regresar cuando desee, con la puerta abierta,
  y lleva dentro una medalla de participación como recuerdo.

### Corregido

- **Cabeceras del justificante de baja**: el correo lleva ahora
  `reply_to` explícito a `support@hstquest.com`, para que responder
  vaya al buzón de soporte y no salga un «Responder a» raro en el
  cliente de correo; va solo al usuario, sin cc ni bcc.

- **Medalla del justificante incrustada en el correo**: la imagen
  de la medalla de participación salía rota en Mail porque el
  correo la pedía por URL al Preview de develop, que está tras el
  SSO de Vercel. Ahora el PNG se genera en el servidor y viaja
  dentro del propio correo como adjunto inline (CID de Resend),
  sin depender de ninguna URL ni de que producción sirva
  `/api/medal`; esa ruta pública se conserva. Si la generación
  fallara, el correo sale igual con la URL pública de respaldo.
  El remitente se presenta como **HST Quest Support**
  <support@hstquest.com> y la cabecera del correo lleva el logo
  de la app, también incrustado.

- **Justificante de baja diagnosticable**: si el proveedor de correo
  no está configurado en el despliegue que atiende el borrado (las
  variables creadas en Vercel no llegan a despliegues anteriores:
  hay que redeployar) o Resend rechaza el envío (p. ej. dominio sin
  verificar), el motivo queda ahora en los logs del servidor, sin
  datos del usuario ni la clave; antes el fallo era silencioso.

- **Color del enlace de soporte según el modo**: el hipervínculo
  `support@hstquest.com` de Ajustes, la landing y la 404 ya no usa
  el azul/morado por defecto del navegador, que se perdía sobre el
  fondo claro y sobre el oscuro; ahora es ámbar en oscuro y naranja
  oscuro en claro, también tras visitarlo, y sin el subrayado
  clásico: pastilla de cristal con borde y fondo de ese color.
  El enlace «El método HST» de la cabecera va sin el punto amarillo;
  los demás enlaces lo conservan. El punto solo se genera en enlaces
  sin la clase `no-dot` (sin `::before` que ocultar después) y la
  pastilla va en fila, sin heredar la columna del menú flotante que
  apilaba el punto sobre el texto.

## [1.7.0] - 2026-12-28

Funcionalidad nueva compatible sobre la v1.6.1, sin cambios incompatibles
de API ni de formato de datos: por SemVer sube la versión menor. Es el
release de la cuenta en manos del usuario y el blindaje de producción:
eliminar cuenta y datos desde Ajustes, página 404 propia, documentación
de la API protegida, cabeceras de seguridad, límite de peticiones y copia
de seguridad diaria automática. Suite web en **327 tests**.

### Añadido

- **Cabeceras de seguridad y límite de peticiones**: cada respuesta
  de la API lleva `nosniff`, `X-Frame-Options: DENY`, referrer
  recortado, permisos del navegador cerrados y CSP cerrada (Swagger
  con la suya para su CDN); el sitio estático lleva las suyas en
  `vercel.json`, con CSP que solo abre Google para el login. Límite
  por IP en memoria: 300 peticiones/minuto en la API y 20/minuto en
  el login, con `429` y `Retry-After` al superarlo.
- **Copia de seguridad diaria automática**: cron de Vercel cada día
  a las 03:00 UTC a `/api/cron/backup`, protegido con el Bearer de
  `CRON_SECRET` (sin secreto configurado no copia nada). Duplica
  todo `hst-quest/` del store Blob privado bajo
  `hst-quest-backups/<fecha>/` y poda las copias de más de 14 días.
  Suite web en **327 tests**.

- **Documentación de la API protegida en producción**: `/api/docs`
  y `/api/openapi.json` exigen sesión iniciada en producción y
  quedan abiertos en el Preview de develop y en local,
  automáticamente por entorno (`VERCEL_ENV` de cada despliegue;
  fuera de Vercel, `NODE_ENV`), sin tocar nada a mano al publicar.
  Suite web en **323 tests**.

- **Página 404 propia en español e inglés**: la ruta desconocida
  deja de caer en la landing y muestra «Esta serie no existe» /
  "This set doesn't exist", con el cero del 404 hecho con los tres
  anillos de actividad (15 · 10 · 5) entre los dos cuatros y el
  mismo hueco a cada lado del círculo. Salida a la landing del
  idioma activo y enlace al método HST; selector ES/EN en la
  esquina superior derecha, como en la landing. Nunca al login.
  Suite web en **321 tests**.

- **Eliminar mi cuenta y mis datos** en Ajustes, web e iOS: con
  un botón en la sección de reinicios y un diálogo de confirmación
  (escribir BORRAR CUENTA / DELETE ACCOUNT, igual en web e iOS),
  `DELETE /api/account` borra en el servidor el
  usuario, el estado de la quest, la foto del héroe y las fotos de
  progreso de quien lo solicite y cierra su sesión, sin vuelta atrás.
  Confirmación por correo al titular preparada (`server/email.ts`):
  se activa con un proveedor transaccional (`RESEND_API_KEY` +
  `EMAIL_FROM` en Vercel), aún sin contratar; hasta entonces no se
  envía nada y el borrado nunca depende del correo.
  Suite web en **317 tests**.

### Corregido

- **Diálogo de borrado centrado en altura**: dejaba de ser hoja
  inferior pegada abajo, donde el teclado del móvil lo tapaba al
  escribir BORRAR CUENTA; ahora va centrado verticalmente con
  altura máxima según el viewport dinámico y el viewport
  redimensiona con el teclado (`interactive-widget=resizes-content`).

## [1.6.1] - 2026-12-28

### Corregido

- **Compilación iOS en `MapaView`**: Xcode fallaba con «Type '()'
  cannot conform to 'View'» en `chartView`, al configurar el
  `DateFormatter` de las iniciales de día con una asignación suelta
  dentro del `@ViewBuilder` (se interpreta como vista de tipo `()`).
  Las iniciales se calculan ahora en la función auxiliar
  `weekdayLetters()`, fuera del builder, con test de regresión.
- **Espaciado en Ajustes web**: la tarjeta de Idioma tocaba la de
  arriba (los chips de ejercicios), sin separación; lleva ahora el
  margen superior de 16 px del ritmo entre tarjetas, con test
  renderizado. Suite web en **308 tests**.

## [1.6.0] - 2026-12-28

### Añadido

- **Landing en inglés en `/en` con su tarjeta social**: la raíz
  sigue en español y `https://hstquest.com/en` sirve la landing en
  inglés con metadatos, canonical y tarjeta Open Graph propios
  («HST without the notebook», imagen en `/api/og?lang=en`), para
  que al compartir cada URL salga la tarjeta en su idioma.
  `hreflang` cruzado es/en/x-default entre ambas, sitemap
  actualizado con `/en` y sus alternates, y la página del método en
  inglés comparte ya la tarjeta inglesa.
- **El selector de idioma lleva a la URL de cada idioma**: en la
  landing, ES va a `/` y EN a `/en`; la detección lee primero el
  idioma de la URL y quien llega a la raíz con el inglés detectado
  o guardado aterriza en `/en`. Suite web en **306 tests**.

## [1.5.0] - 2026-12-28

### Añadido

- **Verificación de Google Search Console**: la etiqueta meta
  `google-site-verification` de `hstquest.com` ya va activa en
  `index.html`, sustituyendo el hueco comentado; el hueco de Bing
  (`msvalidate.01`) sigue preparado. La verificación de la
  propiedad solo funcionará cuando el release que la lleva esté en
  producción; entonces toca pulsar «Verificar» en Search Console y
  enviar `https://hstquest.com/sitemap.xml`.
- **Español e inglés en landing, web app e iOS**: autodetección del
  idioma del navegador/sistema con español por defecto y selector
  manual ES/EN que fuerza el idioma y persiste. Web con i18next
  (claves semánticas tipadas, namespaces common/landing/app,
  estructura lista para italiano) y página del método también en
  inglés (`/en/hst-method`, con hreflang y sitemap bilingüe); iOS con
  String Catalogs nativos y selector Automático/Español/English en
  Ajustes. Suite web en **303 tests**.
- **Versiones web e iOS siempre sincronizadas**: Ajustes iOS muestra la
  versión del bundle (ya no escrita a mano) y un test vigila que
  `MARKETING_VERSION` coincide con `package.json` en todas las
  configuraciones; la regla queda escrita en CONTRIBUTING.

## [1.4.1] - 2026-12-28

### Corregido

- **Texto de la tarjeta social en producción**: el servidor de
  Vercel no tiene fuentes y el texto del SVG salía en cajitas.
  La tarjeta lleva ahora el texto convertido a trazados
  vectoriales, idéntica en cualquier servidor.

## [1.4.0] - 2026-12-28

Funcionalidad nueva compatible sobre la v1.3.0, sin cambios incompatibles
de API ni de formato de datos: por SemVer sube la versión menor. Es el
release del dominio propio: `hstquest.com` como casa canónica, SEO
completo y tarjeta social grande al compartir el enlace, sin rastro de
`vercel.app`. Suite web en **297 tests**, cobertura medida
**93,83 % de líneas y 95,60 % de funciones**.

### Añadido

- **Tarjeta social al compartir `hstquest.com`**: imagen Open Graph
  grande (1200×630, PNG generado en el servidor desde SVG con
  sharp en `/api/og`) con el pitch «HST sin la libreta», los
  anillos de actividad y «GRATIS · hstquest.com», en la landing y
  en la página del método, con `twitter:summary_large_image`.
  Canonical, `og:url` e imagen en el dominio propio: al compartir
  el enlace ya no aparece `vercel.app` por ninguna parte.
  Suite web en **297 tests**.

- **SEO en `hstquest.com`**: `robots.txt` (lo público abierto, la app
  y la API cerradas a los robots) y `sitemap.xml` apuntando al dominio
  propio, canonical y metadatos sociales ya en el dominio nuevo, y
  página pública estática del método HST en `/metodo-hst` —qué es,
  bloques 15/10/5, negativas, regeneración y preguntas frecuentes—,
  enlazada desde la landing para captar búsquedas sin pasar por la
  SPA. Huecos comentados en `index.html` para pegar la verificación
  de Google Search Console (`google-site-verification`) y Bing
  Webmaster Tools (`msvalidate.01`) y enviar el sitemap en ambos.
  Suite web en **294 tests**.

### Cambiado

- **Dominio propio `hstquest.com`**: canonical, `og:url` y datos
  estructurados de la landing apuntan al dominio nuevo, y el README
  bilingüe enlaza la demo y la API en `https://hstquest.com`, con
  `https://hst-quest.vercel.app` como alias de producción de Vercel.
  El login con Google exige añadir `https://hstquest.com` a los
  orígenes autorizados de JavaScript en Google Cloud Console.

## [1.3.0] - 2026-12-28

Funcionalidad nueva compatible sobre la v1.2.0, sin cambios incompatibles
de API ni de formato de datos: por SemVer sube la versión menor. Es el
release de la landing pública: «HST sin la libreta» como primera vista
antes de la app, con el flujo de entrada exacto, la CI de GitHub Actions
con check obligatorio y el README bilingüe. Suite web en **289 tests**,
cobertura medida **93,81 % de líneas y 95,59 % de funciones**.

### Añadido

- **Landing pública en la raíz**: primera vista antes de la app con el
  pitch «HST sin la libreta» —hero asimétrico con el móvil, kilos
  calculados, ciclo gamificado y Apple Health, comparativa libreta
  contra app y precios con Gratis destacado y Plus (5,99 €/mes o
  39,99 €/año) después, sin empujar—, botón «Entrar a entrenar», SEO y
  metadatos sociales. Con sesión, la raíz va directa a la misión sin
  pasar por la landing. Suite web en **289 tests**.
- **CI de GitHub Actions**: `.github/workflows/ci.yml` corre la suite
  completa (289 tests) y los builds web y servidor en cada pull request
  hacia `main` y `develop` y en cada push a `develop`, con caché de npm y
  permisos mínimos de solo lectura. El check se llama **Tests and builds**,
  listo para marcarse obligatorio en el ruleset que protege `main`.
- **README bilingüe**: `README.md` en inglés como principal y
  `README.es.md` en español, enlazados entre sí al principio de cada
  uno, con la misma versión, número de tests y cobertura en ambos.

### Corregido

- **Flujo de entrada exacto**: la primera página es la landing, el
  login va después de pulsar «Entrar a entrenar», con sesión la
  persona se mantiene en la app y al salir vuelve a la landing.
  Llegar a `/login` sin pulsar el botón (historial o pestaña
  restaurada) y las rutas desconocidas caen en la landing, nunca en
  el login; cerrar sesión ya no aterriza en el login por el guard
  de rutas protegidas. Cinco tests nuevos del flujo completo con la
  App entera.

## [1.2.0] - 2026-12-28

Funcionalidad nueva compatible sobre la v1.1.0, sin cambios incompatibles
de API ni de formato de datos (los campos nuevos del estado son opcionales):
por SemVer sube la versión menor. Es el release de la app iOS nativa: HST
Quest llega al iPhone con SwiftUI y Liquid Glass, Apple Health, medallas 3D
rotables y reinicios soft/hard, compartiendo cuenta y datos con la web.

### Añadido

- **Medallas 3D rotables con reverso grabado, en iOS y en la web**: doce medallas de esmalte y metal estilo premios de
  Fitness en rejilla de tres por fila en Héroe —las seis históricas
  (Primera misión, Cazajefes, Escalera perfecta, En racha, Ciclo
  completo, Renacido) y seis nuevas (Semana perfecta, Negativas
  superadas, Tonelaje con 10.000 kg acumulados entre ciclos,
  Archivo vivo con 6 fotos de progreso, Nivel 10 y Veterano con 3
  ciclos completados)—, cada una con su forma y su esmalte. Sin
  conseguir, solo el contorno gris; al ganarla se enciende. Al
  tocar una ganada se abre en grande y se gira con el dedo (3D
  real en iOS, giro 3D en la web): el reverso es gris metálico
  con el nombre y la fecha grabados. El estado registra cuándo se
  gana cada medalla (`medals`, permanente entre ciclos) y el
  tonelaje acumulado (`stats.tonnageKg`), ambos opcionales en el
  DTO para estados y clientes antiguos; una medalla ya ganada
  antes del registro se anota sin fecha, nunca se inventa. Soft y
  hard reset los borran con el progreso. La medalla en grande
  tiene **grosor fino con canto liso metálico** en las doce
  (círculos, escudos y hexágonos, en iOS y en la web): capas de
  la silueta entre anverso y reverso, sin estrías y con la mitad
  del grosor del primer intento, brillo que se mueve con el giro
  y reverso gris con la forma de cada medalla. Suite web en
  **269 tests**.
- **Soft reset y hard reset en Ajustes, en iOS y en la web**: hacía falta reiniciar hasta el bloque 1, prístino,
  sin perder los ejercicios guardados. **Soft reset** conserva
  héroe, configuración del ciclo, ejercicios con series y máximos
  exactos, apariencia y foto de perfil, y borra sesiones y series
  marcadas, XP, nivel, medallas, racha, peso corporal e historial
  y fotos de progreso (lista autoritativa del servidor, también
  las subidas desde otro dispositivo; si alguna foto falla, el
  aviso dice que repetir el soft reset termina el borrado).
  **Hard reset** es el día 0: borra también ejercicios, máximos y
  configuración y vuelve a la configuración inicial, conservando
  cuenta y foto de perfil. Misma lógica pura en ambas plataformas
  (`softResetState` / `HSTLogic.softReset`), mismas confirmaciones
  con qué se conserva y qué se pierde, y ningún guardado en vuelo
  resucita el progreso borrado: antes de reiniciar se cancela el
  coalescido y se espera al PUT que ya viaje. Sin endpoint nuevo:
  el soft reset usa el PUT y el borrado de fotos de siempre, así
  la app iOS lo tiene contra la API actual sin esperar release.
  Suite web en **251 tests**.
- **Conexión con Apple Health en la app iOS**: HealthKit
  de verdad, con capability y entitlement
  (`ios/HSTQuest/HSTQuest.entitlements`) firmables con el Personal
  Team gratuito. El permiso se pide solo al tocar «Conectar con
  Apple Health» en Ajustes (leer peso; guardar peso y
  entrenamientos), con textos de propósito en español, y la app
  sigue con registro manual si se deniega. El último peso de Salud
  precarga el campo de Héroe y el peso registrado se guarda en
  Salud sin duplicados (identificador de sincronización y mismo
  valor reciente). Al completar una sesión se guarda el
  entrenamiento en Salud (fuerza tradicional en interior, duración
  estimada por series, sin duplicar por ciclo y sesión). Ajustes
  muestra estado y conectar/desconectar. Nada de salud sale del
  dispositivo: sin publicidad, sin minería de datos y sin enviar
  datos de salud a ningún servidor. Suite web en **230 tests**, más
  los tests Swift de la lógica de Health.
- **Login nativo de Google en la app iOS**: SDK oficial
  `GoogleSignIn-iOS` por SPM con hoja nativa, ID token al mismo
  endpoint `/api/auth/google` de la web (`serverClientID` = cliente
  web, misma cuenta y sesión httpOnly), cierre de sesión del SDK y
  errores honestos. El backend acepta las audiencias de los clientes
  web e iOS y sirve `googleIosClientId` en `/api/auth/config`
  (variable `GOOGLE_IOS_CLIENT_ID`). Cliente OAuth de tipo iOS
  creado en Google Cloud con el bundle ID `com.stefanodo.hstquest` y
  su Client ID (identificador público) en `Info.plist`
  (`GIDClientID` + esquema URL invertido), cubierto por test exacto.
  Sign in with Apple sigue esperando la cuenta
  de pago. Producción no necesita release para entrar: el endpoint
  actual ya verifica la audiencia web del token iOS. Suite web en
  **218 tests**.
- **App iOS SwiftUI nativa** (`ios/HSTQuest.xcodeproj`):
  Liquid Glass del sistema de iOS 26, pantallas de login, Mapa, Misión,
  Héroe y Ajustes, misma API de Vercel con modelos que espejan los DTO,
  lógica HST en Swift con sus tests, bundle ID provisional
  `com.stefanodo.hstquest` e icono desde el anillo del favicon. Sign in
  with Apple junto a Google y HealthKit previstos en la arquitectura;
  Sign in with Apple exige la cuenta de pago de Apple incluso para
  probarlo, así que el entitlement no va todavía. Sin conflicto con
  Vercel: `ios/` y `resources/` quedan fuera del despliegue web y de
  Docker. Suite web en **211 tests**, más los tests Swift de lógica.

### Mejorado

- **Anillos de Actividad en tiempo real por serie, en iOS y en la
  web** : el círculo de Actividad solo actualizaba al
  terminar la sesión. Ahora cada «Hecha» en Misión mueve los tres
  anillos al instante por la fracción de la sesión en curso
  (ciclo, semana y XP anticipado en proporción con tope en el
  nivel actual), también visibles en Misión en compacto junto a
  las series, y las barras de Semana/Ciclo suman esa fracción.
  Cálculo de presentación en la lógica pura de ambas plataformas
  (`activityProgressOf` / `HSTLogic.activityProgress`): no otorga
  XP, no cuenta dos veces una sesión completada y no toca el
  guardado fiable. Suite web en **247 tests**.
- **Icono iOS claro predeterminado y oscuro según el sistema**: el icono era el diseño oscuro por defecto y no
  reflejaba el modo del iPhone. Ahora la variante clara es la
  predeterminada en Icon Composer (fondo degradado crema a azul,
  coherente con el fondo ambiental claro de la app, y anillo con
  paradas más profundas para contrastar) y el diseño anterior
  pasa a ser la especialización oscura explícita sobre azul tinta,
  ya no `automatic`. Sin `fill` ni `image-name` planos en
  `icon.json`, porque la clave plana sombrea a las
  especializaciones. Suite web en **244 tests**.
- **Asa de arrastre en las hojas iOS**: la ventana
  emergente de detalle de sesión no llevaba el diseño recomendado
  de SwiftUI, la rayita arriba que avisa de que se puede arrastrar
  con el dedo hacia abajo para cerrar. Ahora todas las hojas que
  se cierran arrastrando llevan el asa del sistema
  (`presentationDragIndicator(.visible)`): detalle de sesión en
  Mapa, con detents medio y grande abriendo en grande y los
  espacios de la hoja ajustados a esa proporción: aire generoso
  tras la rayita, antes del eyebrow y del título, y márgenes
  laterales amplios, sin texto explicativo dentro de la hoja;
  celebración
  al completar la sesión, con su foto de progreso, en medio y
  grande; y «Encuadra tu foto», que ya la llevaba, en grande.
  Suite web en **243 tests**.
- **Auditoría SwiftUI y optimización iOS**: confirmado con
  evidencia que la interfaz es SwiftUI nativa con Liquid Glass del
  sistema (TabView, NavigationStack, Picker, Toggle, Slider,
  PhotosPicker, SignInWithAppleButton, `.glassEffect`); los gráficos
  de Actividad y la curva de peso pasan de dibujo a mano a **Swift
  Charts** y la barra de progreso a **ProgressView** del sistema. Los
  anillos de Actividad se quedan como forma propia porque Apple no
  publica un componente de anillos reutilizable. Optimización real:
  imágenes con caché en memoria y decodificación reducida con ImageIO
  (avatar y fotos ya no se descargan ni decodifican enteros en cada
  pantalla), subidas reducidas antes de enviar (1024 px avatar,
  1600 px progreso), listas perezosas (`LazyVStack`/`LazyHStack`),
  arranque con config, sesión, aventura y fotos en paralelo, y
  guardado coalescido al marcar series (un PUT tras 600 ms sin
  toques, no uno por serie). Suite web en **237 tests**.

### Corregido

- **La ventana de la medalla en grande cabe entera en el móvil**: en el Preview web desde el iPhone la ventana
  desbordaba —medalla abajo, tapada por la barra de pestañas y la
  de Safari, y el cierre fuera de pantalla— porque dentro de la
  página el contenedor animado (`.fade-in`) anclaba su
  `position:fixed` a la página entera. Ahora se monta en un
  portal sobre `<body>`, a pantalla completa real (`100dvh`) y
  por encima de la barra de pestañas, con todo dentro sin scroll
  y respetando las áreas seguras; la medalla escala con el ancho
  y el alto. Y bellissima: halo del color de su esmalte, cierre
  y «Dar la vuelta» de cristal, entrada con resorte y eyebrow
  «Medalla conseguida»; en iOS, tamaño según la pantalla útil y
  el mismo halo. Verificado renderizado en 390×844 y 390×640.
  Suite web en **269 tests**.
- **Diálogo «Encuadra tu foto» en iOS**: era el
  pendiente exacto de la paridad con la web. Al elegir la foto de
  perfil en Héroe ya no se sube directa: abre la hoja nativa con el
  mismo título y texto de la web, recorte cuadrado con arrastre
  para mover, pinza y slider de zoom 1–3 sobre Liquid Glass, y
  solo se sube el recorte renderizado a 512×512 comprimido; el
  original nunca sale del iPhone y el servidor vuelve a validar.
  Cancelar no sube nada y, si la subida falla, el error se queda
  dentro del diálogo conservando el encuadre.
- **Marcado de series fiable y espera en el propio botón**: al tocar «Hecha», a veces la serie se deseleccionaba
  sola hasta estabilizarse. Era la confirmación del servidor: la
  respuesta del PUT se aplicaba sobre el estado local y pisaba los
  toques hechos mientras viajaba, y podían viajar varios PUT que
  llegaran fuera de orden. Ahora cada cambio local sube una
  revisión, un solo PUT viaja en vuelo (los demás guardados se
  encolan) y la respuesta solo se aplica si nadie tocó nada desde
  que salió la petición; con cambios más nuevos se descarta y
  manda lo local, que ya tiene su guardado en camino. La serie se
  queda marcada al instante y la espera vive en su propio botón
  —ProgressView del sistema y «Guardando…» sobre Liquid Glass, con
  spring y check que rebota al confirmarse— hasta quedarse Hecha;
  un indicador «Guardando…» discreto cubre el resto de guardados
  sin bloquear toques. Suite web en **242 tests**.
- **Guardado iOS que se cancelaba a sí mismo, apariencia local y
  aviso de concurrencia** : al marcar una serie como
  Hecha o cambiar de oscuro a claro saltaba «Algo no salió: Sin
  conexión con el servidor». La causa raíz no era la red ni la API
  (ruta, método, cuerpo y cookie son los mismos que en la web, y
  cargar y entrar funcionaban): el guardado coalescido se cancelaba
  a sí mismo, porque la tarea que tras 600 ms llama a guardar era
  la misma que guardar cancela, y URLSession abortaba el PUT. La
  tarea deja de ser el guardado pendiente antes de guardar, una
  cancelación ya no alerta, y el cliente solo dice «sin conexión»
  ante un fallo de transporte, con su código; si el servidor
  responde, manda su estado y su mensaje, y una respuesta ilegible
  se dice como tal. Además, la apariencia ahora
  es una preferencia local persistida en el iPhone (UserDefaults,
  como la preferencia local de la web), manda sobre la copia de la
  cuenta y su copia al servidor viaja en silencio: sin red se queda
  aplicada, sin alerta, y al reabrir no la pisa un tema viejo del
  servidor. Y la etiqueta de `PhotosPicker` en Héroe ya no
  referencia `app.user` dentro de su clausura `Sendable` (aviso
  «Main actor-isolated property 'user'…» de Xcode): título y estado
  se calculan fuera y la clausura solo captura valores simples.
  Suite web en **240 tests**.
- **Compilación iOS de Misión y foto de progreso**: tras
  borrar DerivedData y resetear paquetes, Xcode fallaba compilando
  `MisionView.swift` y `ProgressPhotoFlow.swift` con «SwiftCompile
  failed» sin línea de error y diagnósticos `.dia` ausentes. Los
  símbolos referenciados existen y los patrones ya compilaban en
  Mapa, Héroe y Ajustes; el problema era el tamaño de los cuerpos
  (ternarios anidados, `.tint` con opcional y ramas grandes en el
  mismo ViewBuilder) ahogando el type-checker de SwiftUI, que al
  caer no escribe el diagnóstico. Ambas vistas quedan descompuestas
  en subvistas pequeñas con tipos explícitos y textos calculados
  fuera del ViewBuilder, sin cambio de comportamiento. El README
  documenta el procedimiento exacto para el Mac si el SwiftCompile
  genérico vuelve. Suite web en **239 tests**.
- **Compilación iOS de HeroeView**: faltaba cerrar el
  `else` del archivo fotográfico en `progressPhotos` y `photoTile`,
  `weightSection` y el resto de miembros quedaban dentro del cuerpo
  de la propiedad, con la cascada de errores de Xcode («private» en
  ámbito local, `photoViewer` fuera de ámbito y avisos derivados).
  Test nuevo de balance de llaves para todo el Swift en el mismo
  commit. Suite web en **238 tests**.
- **Foto de progreso con preview en iOS**: al completar
  una sesión, la celebración muestra la preview de la foto antes de
  guardarla, con Guardar, Elegir otra y Omitir, igual que el flujo de
  la web y en el detalle de sesión del Mapa. Si la subida falla, el
  error se ve dentro de la ventana, la preview se conserva y se
  reintenta sin volver a elegirla; antes la celebración se cerraba
  aunque fallara y la foto se perdía sin explicación. La foto se
  reduce a 1440 px antes de subir, sin superar el límite del
  servidor. Y en Héroe se ven todas las fotos del archivo, primera
  fija y resto en scroll: el carril no llevaba ancho y desbordaba la
  tarjeta, dejando visibles solo la primera y la última. Y las
  subidas de foto se garantizan por debajo del límite del servidor
  (5 MB avatar, 8 MB progreso) comprimiendo por pasos en la app,
  como la web: el 413 al cambiar la foto de perfil era tamaño de
  subida, no un despliegue de Vercel.
- **Modo claro, oscuro y automático en iOS**: la app
  forzaba oscuro en el punto de entrada y pisaba la preferencia, y
  todo el texto era blanco fijo. Ahora Auto sigue el modo del
  iPhone, Claro y Oscuro fuerzan el suyo al instante desde Ajustes
  (sin esperar a Guardar), con paleta Liquid Glass clara completa y
  legible en todas las pantallas y el diseño oscuro intacto.
- **Éxito de Apple Health visible y verificado**: la
  lectura del último peso ahora espera a que HealthKit responda
  (antes devolvía el control al instante y guardar peso decidía si
  duplicaba con un valor viejo); antes de escribir peso o
  entrenamiento se comprueba por identificador de sincronización que
  no exista ya en Salud; conectar, guardar peso y guardar
  entrenamiento confirman el éxito en pantalla (Ajustes, Héroe y la
  celebración de Misión), y un permiso parcial se dice como tal, con
  qué falta, en vez de un «conectado» genérico.
- **Compilación iOS limpia tras la paridad**: error
  «Value of type 'Int' has no member 'data'» en `APIClient` —el
  parámetro `session: Int` de `uploadProgressPhoto` sombreaba la
  `URLSession` del cliente; ahora se llama `sessionIndex`— y aviso
  de `UIRequiresFullScreen` deprecado desde iOS 26, retirado de
  `Info.plist` sin reintroducir el aviso de orientaciones (app
  iPhone en vertical, `TARGETED_DEVICE_FAMILY = 1`). El aviso de
  firma sin equipo se resuelve eligiendo el Personal Team en cada
  Mac, también tras un pull si se deselecciona.
- **Guardado iOS y paridad visual con la web**: al tocar
  «Hecha» o completar la sesión saltaba «regenStart: Invalid input:
  expected string, received undefined», porque la codificación
  sintetizada de Swift omitía el opcional nil y el DTO exige la clave
  `string | null`; `QuestState` ahora se codifica completo, con
  `regenStart: null` cuando no hay regeneración, igual que la web.
  Foto de perfil recuperada con la precedencia de la web (subida
  propia, Google, iniciales) en Mapa, Héroe y Ajustes, y pantallas a
  la altura de la web: widget Actividad con anillos y gráfico
  Semana · Ciclo · Peso, sendero con jefes RM, Misión con progreso de
  series y completar solo con todas hechas, Héroe con nivel/XP,
  estadísticas, medallas, archivo fotográfico con la primera foto fija
  y peso con curva, registro e historial, y Ajustes con ciclo y
  ejercicios con máximos. Sin cambios de backend: no necesita release
  para producción. Suite web en **225 tests**.
- Compilación iOS en el Mac: error «Value of optional type 'String?'
  must be unwrapped» en `GIDConfiguration` (la inferencia de
  `compactMap { $0 }` dejaba un opcional anidado; ahora los candidatos
  son `[String]` explícitos, sin force unwrap), aviso de orientaciones
  (`UIRequiresFullScreen` en `Info.plist`, app iPhone en vertical) y
  aviso de `Info.plist` en Copy Bundle Resources (excepción de
  membresía en el grupo sincronizado del proyecto). El aviso de firma
  («requires a development team») se resuelve eligiendo el Personal
  Team en cada Mac; paso exacto en el README. Suite web en **219
  tests**.
- Aviso de Xcode «all interface orientations must be supported»: el
  target declaraba familia iPhone+iPad y en iPad la multitarea exige
  todas las orientaciones. HST Quest es app iPhone en vertical:
  `TARGETED_DEVICE_FAMILY = 1` y solo retrato en `Info.plist`.
- Icono iOS: el PNG del appiconset clásico no viajaba en el repo y
  Xcode avisaba al clonar de que `AppIcon-1024.png` no existía. El
  icono es ahora un paquete Icon Composer versionado
  (`ios/HSTQuest/AppIcon.icon`: `icon.json` + capa SVG del anillo del
  favicon) con el Liquid Glass del sistema, sin paso de generación
  antes de ejecutar. Suite web en **211 tests**.
- Proyecto iOS: faltaba `SDKROOT = iphoneos`, así que Xcode trataba el
  target como app de Mac («My Mac») y el iPhone salía como destino
  incompatible. Declaradas las plataformas `iphoneos iphonesimulator`
  y añadido scheme compartido. El deployment target sigue en iOS 26.0
  (Liquid Glass del sistema), instalable en iOS 27.4.

## [1.1.0] - 2026-12-27

Funcionalidad nueva compatible sobre la v1.0.0, sin cambios incompatibles
de API ni de formato de datos: por SemVer sube la versión menor.

### Añadido

- **Fotos de progreso de cuerpo completo**: al completar cada sesión, la
  celebración ofrece tomar/subir la foto de esa sesión (omisible y
  sustituible si ya existe), asociada a ciclo, bloque y sesión con su
  fecha. El detalle de una sesión ya completada en el Mapa ofrece lo
  mismo, para añadir la foto de una sesión pasada —p. ej. tras
  borrarla— o sustituirla; en sesiones no completadas la opción no
  aparece.
- En Héroe, carrusel deslizable en orden cronológico con la **primera
  foto fija al inicio** y las siguientes desplazándose junto a ella
  para comparar siempre contra la primera, con etiqueta de ciclo,
  bloque, sesión y fecha; clic para ampliar en visor con
  anterior/siguiente, contador y borrado. Sin fotos todavía, la
  sección muestra el mismo cuadro con un marco vacío que explica que
  al finalizar la sesión podrás agregar la foto de fin de sesión y
  mantener un archivo fotográfico de progreso.
- Backend con endpoints `GET/POST /api/progress-photos` y
  `GET/DELETE /api/progress-photos/:id` (DTOs Zod, Swagger/OpenAPI y
  tipos del frontend regenerados), con el mismo patrón securizado que
  la foto del héroe: selector móvil `accept="image/*"` sin `capture`
  (Archivos, fototeca o cámara), compresión en cliente encajada en
  1080×1440 sin recortar (el original nunca sale del dispositivo),
  sesión obligatoria, límite multipart de 8 MB, validación por magic
  bytes, tope de 40 MP, re-codificación con sharp a WebP sin EXIF ni
  GPS, almacenamiento privado por cuenta en Vercel Blob (archivo en
  Docker) sin URL pública, una foto por hueco ciclo+sesión
  sustituible, tope de 200 fotos por cuenta y borrado al reiniciar
  la quest. Nueva store MobX `ProgressPhotosStore` y lógica pura
  testeada al 100 %.
- **Flujo de ramas** tipo GitFlow adaptado a despliegue continuo:
  `develop` para el trabajo diario y las `feature/*`,
  `release/x.y.z` creada desde `develop` solo al preparar cada
  versión, `main` solo con lo publicado y etiquetado, y
  `hotfix/x.y.z` desde `main` para urgencias. Vercel despliega
  producción solo desde `main` y genera un Preview automático por
  cada push a cualquier otra rama. Proceso documentado en el README
  y en `CONTRIBUTING.md`.

### Cambiado

- Repositorio público de escaparate profesional: la sección de
  licencia del README refleja que el código se muestra con fines de
  portfolio, con todos los derechos reservados y sin licencia de uso.

### Corregido

- Reinicio sin fotos fantasma: al reiniciar HST Quest, el servidor
  borraba las fotos de progreso pero la store del cliente conservaba
  la lista, así que seguían viéndose en Héroe y al intentar
  borrarlas respondía que ya no existían. Ahora el reinicio limpia
  también la store de fotos en el mismo gesto
  (`RootStore.resetQuest`), la interfaz deja de mostrarlas sin
  recargar, y borrar una foto que ya no existe en el servidor la
  quita de la interfaz sin error.
- Margen izquierdo de la primera foto fija del carrusel de progreso:
  deja de flotar sobre el scroll, cuyo fondo opaco se extendía sobre
  el padding de la tarjeta y se cortaba como un área negra por
  dentro del cuadro de la sección; ahora vive fuera del carril
  desplazable, alineada con el margen de la sección y sin fondo,
  mientras las demás fotos se desplazan en su propio carril junto a
  ella.
- Documentados los orígenes de JavaScript a autorizar en Google
  Cloud Console para el login en Preview: sin el alias estable de
  `develop`
  (`https://hst-quest-git-develop-stefano-dos-projects.vercel.app`)
  en la lista, Google bloquea el acceso con
  `Error 400: origin_mismatch`. Las URL únicas por despliegue no se
  autorizan. README y CONTRIBUTING lo explican, con test de
  regresión documental.

### Eliminado

- Sección «antes y después» de Héroe, ensayada en `develop` durante
  el desarrollo de las fotos de progreso: duplicaba la comparación
  que ya da el carrusel con la primera foto fija. Fuera su código,
  la lógica pura y los tests que solo la cubrían.

### Tests y calidad

- Suite en **202 tests** con Vitest, Testing Library y cobertura v8
  medida: **92,69 % de líneas y 95,29 % de funciones** en el
  conjunto medido, con umbrales del 80 % que hacen fallar la suite.
  Todo cambio de la release creó sus tests en el mismo commit,
  incluidas las fotos de progreso en cliente y servidor, el flujo
  de ramas y los orígenes de Google.

## [1.0.0] - 2026-12-27

Primer release formal de HST Quest web. Se publica como **1.0.0** y no como 0.x
porque el producto está completo y en producción con usuarios reales, la API
pública está definida y documentada en OpenAPI, la autenticación es real
(Google) y la suite de tests con umbrales de cobertura protege el contrato:
a partir de aquí, cualquier cambio incompatible de la API o del formato de
datos obligará a subir la versión mayor.

### Producto y método HST

- App gamificada del método **HST (Hypertrophy-Specific Training)** de Bryan
  Haycock: entrenamiento full-body 3 veces por semana en bloques de dos
  semanas de 15, 10 y 5 repeticiones, con escalera de cargas del 70 % al
  100 % hasta el «jefe RM» de cada bloque.
- Variante corta (10/5) y bloque opcional de negativas (semanas 7–8 en el
  ciclo completo, 5–6 en el corto), activable desde Ajustes con un switch
  Radix con estado y texto dinámico según la variante.
- Series configurables: el usuario elige 1, 2 o 3 series por ejercicio, en la
  configuración inicial y en Ajustes; la misión muestra y guarda hasta tres.
- Fase de regeneración (desacondicionamiento estratégico de 9–14 días) con
  cuenta atrás; al terminar, el mismo ciclo continúa con +2,5 kg en tren
  superior y +5 kg en tren inferior, conservando héroe, XP, medallas e
  historial. Empezar antes es posible con confirmación.
- Gamificación: XP, niveles, medallas, racha semanal, mapa del ciclo con
  nodos de sesión y jefes RM, misión del día con kilos calculados y series
  marcables persistidas en el servidor.
- Widget «Actividad» estilo Salud de Apple: tres anillos animados (ciclo,
  semana y nivel/XP) y gráfico animado con selector Semana · Ciclo · Peso,
  calculado desde las sesiones y registros reales; la curva de peso corporal
  del héroe reutiliza el mismo gráfico. Registro manual de peso e historial.
- Configuración de ejercicios con máximos 15RM/10RM/5RM y ejemplo incluido.

### Frontend

- **React 19 + Vite + TypeScript** con diseño Liquid Glass propio: superficies
  translúcidas con blur, brillos especulares, fondo ambiental, barra de
  navegación flotante, tipografía grande, numeración editorial, modos claro
  y oscuro y cajas alineadas a un mismo margen.
- **MobX** (`mobx` + `mobx-react-lite`) con stores por dominio
  (`AuthStore`, `QuestStore`, `UiStore`, `ToastStore`, `RootStore`), valores
  `computed` y reacciones `autorun`; sincronización con el servidor con
  debounce de 350 ms. Criterio documentado de `useState` frente a MobX: solo
  el estado efímero de un componente se queda en `useState`.
- Hooks propios usados de verdad: `useLocalStorage` tipado y sincronizado
  entre pestañas, `useMediaQuery`/`useIsMobile`, `useOnlineStatus` y
  `useDebouncedCallback`.
- **React Router** con rutas reales y protegidas (`/login`, `/mapa`,
  `/mision`, `/heroe`, `/ajustes`), redirección a `/login` sin sesión
  conservando el destino, y **lazy loading** por ruta (`React.lazy` +
  `Suspense`): un chunk por página que solo se descarga al visitarla.
- Menú de navegación como componente reutilizable (`NavigationMenu` con
  `NavLink`; el estado activo sale de la ruta, no de un estado de pestaña).
- **Radix UI** como librería de componentes accesibles: Toast para
  notificaciones flotantes de éxito y error, Dialog para la hoja de sesión y
  la celebración, Switch para el bloque de negativas, Slider para los días
  de regeneración y el zoom del recorte de foto, Label donde aplica.
- Animaciones con CSS puro (`translate3d` + opacidad, easing suave,
  `prefers-reduced-motion`), sin librería de animación.
- La página de Ajustes muestra la versión del release (`HST Quest v1.0.0`),
  inyectada en build desde `package.json` como única fuente de verdad.

### Backend y API

- **Express + TypeScript** con endpoints REST y **DTOs validados con Zod 4** como fuente de verdad de la API; errores uniformes
  `{ error: { code, message } }` con el código HTTP correcto.
- **Swagger / OpenAPI 3** generado desde los propios DTOs
  (`@asteasolutions/zod-to-openapi`): UI en `/api/docs` y especificación en
  `/api/openapi.json`, con DTOs de entrada y salida, formato de error y
  esquema de autenticación documentados.
- **Codegen de tipos en el frontend**: `npm run generate:api` escribe
  `openapi.json` y regenera `src/services/api-types.ts` con
  `openapi-typescript`; el cliente consume tipos generados, sin DTOs escritos
  a mano duplicados. Cambiar un DTO y regenerar deja el frontend tipado al día.
- Persistencia con repositorio intercambiable: **Vercel Blob privado** en
  producción (un JSON privado por cuenta), archivo JSON con volumen en
  Docker y memoria en local; cambiar a Postgres no toca los endpoints.
- **Docker**: `Dockerfile` y `docker-compose.yml` ejecutan el mismo backend y
  el frontend compilado en una imagen única para local o cualquier host con
  Docker. En Vercel el backend corre como funciones serverless (`api/*.ts`)
  compartiendo el mismo código Express, DTOs y servicios.

### Autenticación y seguridad

- **Login real con Google** (Google Identity Services) activo en producción:
  el backend verifica cada ID token contra el JWKS de Google (firma, emisor,
  audiencia y caducidad) y emite sesión propia JWT HS256 en cookie
  `httpOnly`. Rutas securizadas: sin sesión la app solo muestra el login y la
  API responde `401`.
- Selector de cuenta sin popup en escritorio (`use_fedcm_for_button` +
  `itp_support`): en Chrome lo muestra el propio navegador (FedCM) y donde
  FedCM no existe se cae al flujo clásico; si Google no puede abrir el
  selector, un toast lo avisa en vez de fallar en silencio.
- Modo demo claramente etiquetado solo mientras no haya Client ID de Google;
  al configurarlo, el demo se desactiva por defecto y Ajustes ofrece salir de
  una sesión demo heredada para entrar con Google.
- **Foto del héroe securizada y optimizada**, como en las apps profesionales:
  precedencia foto propia > foto de perfil de Google (por defecto al conectar
  la cuenta) > iniciales; quitar la foto propia restaura la de Google.
  Selector móvil con Archivos, fototeca o cámara; recorte cuadrado y
  compresión en el navegador (el original nunca sale del dispositivo);
  en el servidor, sesión obligatoria, límite multipart de 5 MB, validación
  del formato real por **magic bytes**, límite anti bomba de descompresión y
  re-codificación con **sharp** a WebP 512×512 **sin EXIF ni GPS**, guardada
  en privado por cuenta y servida solo a su dueño, sin URL pública.
- Secretos y variables de entorno **solo en Vercel** (cifrados): auditoría
  del repositorio, del historial y del bundle servido sin ningún secreto ni
  valor de variable; el código solo referencia nombres. `.gitignore`
  endurecido a `.env*` con excepción `!.env.example`, verificado por test.
- Auditoría de dependencias (421 paquetes del lockfile contra OSV): sin
  vulnerabilidades conocidas tras migrar a **Zod 4.6.7** y
  `@asteasolutions/zod-to-openapi` 9.3.0, cerrando la vulnerabilidad alta
  **GHSA-mrhx-c7xc-m3w5** (agotamiento de memoria validando colecciones sin
  límite; sin parche en la rama 3.x). Los DTO ya acotaban los arrays y el
  cuerpo JSON está limitado a 1 MB; la regresión de arrays sobredimensionados
  quedó cubierta por test.
- Cabeceras de caché explícitas: HTML y rutas SPA con revalidación (al
  recargar siempre entra la versión nueva) y assets con hash inmutables.

### Correcciones incluidas

- El botón de Google no se pintaba: el efecto que carga Google Identity
  Services corría mientras la página aún mostraba la pantalla de carga y
  nunca se repetía. Corregido con carga idempotente y test de regresión.
- En escritorio el popup de Google quedaba bloqueado en silencio; el
  selector de cuenta ahora lo muestra el navegador (FedCM) y cualquier fallo
  se avisa con un toast.
- Marcar la serie 2 o 3 antes que las anteriores creaba arrays dispersos que
  JSON convertía en `null` y el DTO rechazaba («expected boolean, received
  null»): normalización densa en cliente y servidor, con recuperación de
  datos ya guardados.
- La hoja de detalle de sesión saltaba al entrar desde la derecha (el
  centrado vivía en `transform` y la animación lo pisaba): centrado fuera de
  `transform`, entrada y salida suaves con `translate3d` y contenido retenido
  al cerrar.
- El reinicio de ciclo sumaba +2,5/+5 kg también a ejercicios de peso
  corporal (máximo 0); ya no aumentan. La clave de semana mezclaba fecha
  local con UTC y podía desplazar el lunes según la zona horaria; ahora se
  formatea en local.

### Tests y calidad

- **Regla del proyecto: todo cambio introducido crea sus tests en el mismo
  commit.** Suite de **156 tests** con Vitest, Testing Library y cobertura
  v8 medida, con umbrales del 80 % en líneas y funciones que hacen fallar la
  suite si se baja de ahí.
- Cobertura medida: lógica HST 100 % de líneas y funciones; conjunto medido
  (lógica + stores + hooks + backend) por encima del 90 % de líneas y del
  93 % de funciones. Cifras exactas y cómo reproducirlas, en el README.
- Tests por área: lógica del método, API/DTO/auth/Swagger, repositorio Blob,
  stores MobX, hooks, rutas y menú, hoja de sesión, foto del héroe en cliente
  y servidor, login de Google, `.gitignore` y versión del release.

### Despliegue

- Repositorio `stefanodo/hstquest` conectado a Vercel: **despliegue continuo**,
  cada push a `main` despliega automáticamente en
  https://hst-quest.vercel.app tras pasar la suite y el build.
- Tres versiones del producto: espacio dentro de Muse (datos por persona),
  esta web pública y una futura versión nativa para App Store con
  HealthKit (la web no puede leer Apple Health; el peso se registra a mano).

[Unreleased]: https://github.com/stefanodo/hstquest/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/stefanodo/hstquest/releases/tag/v1.8.0
[1.3.0]: https://github.com/stefanodo/hstquest/releases/tag/v1.3.0
[1.2.0]: https://github.com/stefanodo/hstquest/releases/tag/v1.2.0
[1.1.0]: https://github.com/stefanodo/hstquest/releases/tag/v1.1.0
[1.0.0]: https://github.com/stefanodo/hstquest/releases/tag/v1.0.0
