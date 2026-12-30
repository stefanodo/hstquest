const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const IconMapa = () => (
  <svg {...base}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></svg>
);
export const IconMision = () => (
  <svg {...base}><path d="M4 4l11 11M20 4L9 15M14 14l6 6M10 14l-6 6M17 3l4 4M7 3 3 7" /></svg>
);
export const IconHeroe = () => (
  <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
);
export const IconAjustes = () => (
  <svg {...base}><circle cx="12" cy="12" r="3.2" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" /></svg>
);
export const IconTrash = () => (
  <svg {...base}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg>
);
export const IconMedal = () => (
  <svg {...base}><circle cx="12" cy="15" r="6" /><path d="M8.5 10 5 3h5l2 4 2-4h5l-3.5 7" /></svg>
);
export const IconCamera = () => (
  <svg {...base}><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="14" r="3.5" /></svg>
);
export const IconCheck = ({ size = 24 }: { size?: number }) => (
  <svg {...base} width={size} height={size} strokeWidth={3}><path d="M4 12.5 9.5 18 20 6" /></svg>
);

export const IconGrip = () => (
  <svg {...base} strokeWidth={3.4}><path d="M5 7h14" /><path d="M5 12h14" /><path d="M5 17h14" /></svg>
);

export const IconMoon = () => (
  <svg {...base} width={22} height={22}><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" /></svg>
);
export const IconWeekend = () => (
  <svg {...base} width={22} height={22}><circle cx="8" cy="12" r="3.2" /><circle cx="16" cy="12" r="3.2" /></svg>
);
