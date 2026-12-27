# HST Quest — versión web

App gamificada del método HST (Hypertrophy-Specific Training de Bryan Haycock), versión web pública de la app que también vive como espacio de Muse. La versión nativa para App Store (Swift + HealthKit) es una fase futura.

## Qué incluye

- Configuración del héroe, variante del ciclo (completo 15/10/5 o corto 10/5), bloque opcional de negativas y días de desacondicionamiento (9–14).
- Ejercicios con tren superior/inferior, 1/2/3 series y máximos 15RM/10RM/5RM; ejemplo precargado.
- Mapa del ciclo con sesiones como nodos y jefe RM al final de cada bloque; escalera de kilos del 70% al 100%.
- Misión del día con kilos calculados y series marcables; XP, niveles, medallas y rachas.
- Widget «Actividad» estilo Salud de Apple: tres anillos animados (ciclo, semana, nivel/XP) y gráfico Semana · Ciclo · Peso.
- Registro de peso corporal con historial y exportación CSV.
- Fase de regeneración con cuenta atrás y reinicio del ciclo con +2,5 kg (tren superior) / +5 kg (tren inferior).
- Diseño Liquid Glass, claro/oscuro, adaptado a iPhone.

## Datos

Sin backend ni cuentas: todo se guarda en `localStorage` del navegador de cada persona. El progreso no se sincroniza entre dispositivos y se pierde si se borran los datos del navegador. Apple Health no es accesible desde la web.

## Desarrollo

Un solo `index.html` sin dependencias. Servir la carpeta con cualquier servidor estático y desplegar en Vercel como sitio estático.
