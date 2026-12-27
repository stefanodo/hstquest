# HST Quest — versión web

App gamificada del método HST (Hypertrophy-Specific Training de Bryan Haycock): convierte el ciclo de hipertrofia en una aventura con mapa de sesiones, jefes RM, XP, niveles, medallas y rachas. Versión web pública de la app que también vive como espacio de Muse; la versión nativa para App Store (Swift + HealthKit) es una fase futura.

**En vivo:** https://hst-quest.vercel.app

## Qué incluye

- Configuración del héroe, variante del ciclo (completo 15/10/5 o corto 10/5), bloque opcional de negativas y días de desacondicionamiento (9–14).
- Ejercicios con tren superior/inferior, 1/2/3 series y máximos 15RM/10RM/5RM; ejemplo precargado.
- Mapa del ciclo con sesiones como nodos y jefe RM al final de cada bloque; escalera de kilos del 70% al 100% del RM, redondeada a discos de 0,5 kg.
- Misión del día con kilos calculados y series marcables; XP, niveles, medallas y racha semanal.
- Widget «Actividad» estilo Salud de Apple: tres anillos animados (ciclo, semana, nivel/XP) y gráfico Semana · Ciclo · Peso.
- Registro de peso corporal con historial y exportación CSV.
- Fase de regeneración con cuenta atrás y reinicio del ciclo con +2,5 kg (tren superior) / +5 kg (tren inferior); los ejercicios a peso corporal no suben.
- Diseño Liquid Glass, claro/oscuro, adaptado a iPhone.

## Arquitectura

Sin framework ni dependencias, con la lógica separada de la interfaz:

- `hst-logic.js` — lógica pura del método HST (bloques y sesiones del ciclo, escalera de kilos, XP y niveles, racha semanal, desacondicionamiento, reinicio de ciclo, medallas). No toca el DOM ni `localStorage`. Es un módulo UMD: el navegador lo carga como script clásico (`window.HSTLogic`) y Node lo importa con `require()` para los tests.
- `index.html` — interfaz completa (vistas, diseño Liquid Glass y persistencia en `localStorage`), que consume la lógica de `hst-logic.js`.
- `tests/hst-logic.test.js` — suite de tests de la lógica pura.

## Tests

Runner nativo de Node (`node:test`), sin nada que instalar:

```bash
npm test          # ejecuta la suite
npm run coverage  # suite + informe de cobertura integrado de Node
```

La suite (46 tests) cubre el comportamiento real del método: sesiones por variante con y sin negativas (18/24 y 12/18), escalera exacta del 70% al 100% con jefe RM, redondeo a discos de 0,5 kg, XP y umbrales de nivel, límites de desacondicionamiento 9–14 y cuenta atrás de regeneración, reinicio de ciclo +2,5/+5 kg (incluidos ejercicios a peso corporal), normalización de ejercicios, racha semanal y medallas.

Cobertura medida sobre `hst-logic.js` con `npm run coverage`: **99,28% de líneas y 100% de funciones** (91,18% de ramas).

## Datos

Sin backend ni cuentas: todo se guarda en `localStorage` del navegador de cada persona. El progreso no se sincroniza entre dispositivos y se pierde si se borran los datos del navegador. Apple Health no es accesible desde la web.

## Desarrollo

Servir la carpeta con cualquier servidor estático (por ejemplo `python3 -m http.server`) y desplegar en Vercel como sitio estático. Requiere Node ≥ 20 solo para los tests.
