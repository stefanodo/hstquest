/*
 * Medalla de participación de HST Quest: imagen PNG generada en el
 * servidor desde este SVG con sharp, servida en
 * https://hstquest.com/api/medal. Va dentro del correo justificante
 * de baja como recuerdo de despedida: cinta, esmalte dorado y los
 * tres anillos 15 · 10 · 5. Sin <text>: el servidor de Vercel no
 * tiene fuentes y saldría en cajitas; el pie con el nombre de la
 * medalla lo pone el HTML del correo.
 */

export const MEDAL_IMAGE_URL = "https://hstquest.com/api/medal";

export function participationMedalSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="560" viewBox="0 0 480 560">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe27a"/><stop offset=".45" stop-color="#ffb020"/>
      <stop offset=".75" stop-color="#ff7a00"/><stop offset="1" stop-color="#c75b00"/>
    </linearGradient>
    <radialGradient id="enamel" cx=".35" cy=".3" r="1">
      <stop offset="0" stop-color="#2a3358"/><stop offset=".6" stop-color="#141a33"/>
      <stop offset="1" stop-color="#0b0e1a"/>
    </radialGradient>
    <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff4d7e"/><stop offset=".5" stop-color="#ffb020"/>
      <stop offset="1" stop-color="#2e6bff"/>
    </linearGradient>
  </defs>
  <path d="M168 0 L240 150 L312 0 L372 0 L268 196 L212 196 L108 0 Z" fill="url(#ribbon)" opacity=".92"/>
  <circle cx="240" cy="368" r="158" fill="url(#gold)"/>
  <circle cx="240" cy="368" r="158" fill="none" stroke="#8a4a00" stroke-width="3"/>
  <circle cx="240" cy="368" r="132" fill="url(#enamel)"/>
  <circle cx="240" cy="368" r="132" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/>
  <g fill="none" stroke-linecap="round">
    <circle cx="240" cy="368" r="96" stroke="#ff7a00" stroke-width="17" stroke-dasharray="540 64" transform="rotate(-90 240 368)"/>
    <circle cx="240" cy="368" r="70" stroke="#ff4d7e" stroke-width="17" stroke-dasharray="392 48" transform="rotate(-90 240 368)"/>
    <circle cx="240" cy="368" r="44" stroke="#2ee6c8" stroke-width="17" stroke-dasharray="246 31" transform="rotate(-90 240 368)"/>
  </g>
  <ellipse cx="186" cy="286" rx="92" ry="46" fill="rgba(255,255,255,.20)" transform="rotate(-24 186 286)"/>
  <circle cx="240" cy="196" r="17" fill="url(#gold)" stroke="#8a4a00" stroke-width="3"/>
</svg>`;
}
