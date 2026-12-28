/*
 * Tarjeta social de HST Quest (Open Graph / Twitter): imagen
 * 1200×630 generada en el servidor desde este SVG con sharp,
 * servida en https://hstquest.com/api/og. Al compartir el enlace
 * se ve el pitch y el dominio propio, sin rastro de vercel.app.
 */

export const OG_IMAGE_URL = "https://hstquest.com/api/og";
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export function ogCardSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <defs>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd23e"/>
      <stop offset="1" stop-color="#ff7a00"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.05" r="0.9">
      <stop offset="0" stop-color="#ff7a00" stop-opacity="0.35"/>
      <stop offset="0.55" stop-color="#ff7a00" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#ff7a00" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="0.05" cy="1" r="0.8">
      <stop offset="0" stop-color="#3b5bff" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#3b5bff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0b0e1a"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect width="1200" height="630" fill="url(#glow2)"/>

  <!-- Anillos de actividad, a la derecha y descentrados -->
  <g fill="none" stroke-linecap="round" transform="rotate(-90 930 300)">
    <circle cx="930" cy="300" r="196" stroke="#ffffff" stroke-opacity="0.10" stroke-width="34"/>
    <circle cx="930" cy="300" r="196" stroke="url(#brand)" stroke-width="34" stroke-dasharray="1010 1232"/>
    <circle cx="930" cy="300" r="146" stroke="#ffffff" stroke-opacity="0.10" stroke-width="34"/>
    <circle cx="930" cy="300" r="146" stroke="#ff5c8a" stroke-width="34" stroke-dasharray="640 918"/>
    <circle cx="930" cy="300" r="96" stroke="#ffffff" stroke-opacity="0.10" stroke-width="34"/>
    <circle cx="930" cy="300" r="96" stroke="#35d0ba" stroke-width="34" stroke-dasharray="470 604"/>
  </g>
  <text x="930" y="322" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="64" font-weight="800" fill="#f4f6ff">15·10·5</text>

  <!-- Texto, asimétrico a la izquierda -->
  <g font-family="DejaVu Sans, Arial, sans-serif">
    <rect x="72" y="86" width="54" height="54" rx="15" fill="#141a30"/>
    <circle cx="99" cy="113" r="16" fill="none" stroke="url(#brand)" stroke-width="7" stroke-linecap="round" stroke-dasharray="76 30" transform="rotate(-90 99 113)"/>
    <text x="144" y="124" font-size="31" font-weight="800" letter-spacing="3" fill="#f4f6ff">HST QUEST</text>
    <text x="70" y="252" font-size="96" font-weight="800" fill="#f4f6ff">HST sin la</text>
    <text x="70" y="356" font-size="96" font-weight="800" fill="url(#brand)">libreta.</text>
    <text x="72" y="426" font-size="32" fill="#a7aec7">Tus kilos calculados, tu ciclo</text>
    <text x="72" y="472" font-size="32" fill="#a7aec7">en el bolsillo. Abrir y entrenar.</text>
    <rect x="72" y="516" width="392" height="58" rx="29" fill="url(#brand)"/>
    <text x="268" y="555" text-anchor="middle" font-size="29" font-weight="800" fill="#1a1206">GRATIS · hstquest.com</text>
  </g>
</svg>`;
}
