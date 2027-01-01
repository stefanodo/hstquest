import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { formatWeight, type Medal, type MedalId } from "../lib/hst";
import { useStores } from "../stores/context";
import { formatCalendarDate } from "../lib/dates";

/*
 * Nombre y descripción se traducen por id de medalla; el nombre
 * español que trae el objeto Medal (lógica pura de lib/hst) no se
 * pinta directamente.
 */
function useMedalCopy(medal: Medal): { name: string; desc: string } {
  const { t, i18n } = useTranslation("app");
  const { ui } = useStores();
  return {
    name: t(`medals.${medal.id}.name`),
    desc: t(`medals.${medal.id}.desc`, {
      amount: formatWeight(10000, ui.weightUnit, i18n.language),
      unit: ui.weightUnit,
    }),
  };
}

/*
 * Medallas de esmalte y metal, estilo premios de Fitness: cada una
 * con su forma (círculo, escudo o hexágono), su esmalte de color y
 * su borde metálico con brillo. Sin conseguir, solo el contorno
 * gris; al ganarla se enciende el esmalte. Al tocar una ganada se
 * abre en grande y se gira con el dedo o el ratón: el reverso es
 * gris metálico con el nombre y la fecha grabados. La medalla
 * tiene grosor fino con canto liso metálico (sin estrías), la
 * mitad del primer intento grueso, para que al girarla de canto
 * no se vea plana; el brillo se mueve con el giro. La ventana en
 * grande se monta en un portal sobre <body>: dentro de la página,
 * el contenedor animado (.fade-in) convertía su position:fixed en
 * relativo a la página entera y la medalla quedaba abajo, tapada
 * por la barra de pestañas, con el cierre fuera de pantalla.
 */

type Shape = "circle" | "shield" | "hexagon";
type Pattern = "rings" | "circles" | "steps" | "facets" | "triple" | "numeral";

interface MedalDesign {
  shape: Shape;
  pattern: Pattern;
  /** Fondo interior (crema o tinta) y esmalte. */
  bg: string;
  enamel: [string, string];
  gold?: boolean;
}

const DESIGNS: Record<MedalId, MedalDesign> = {
  "primera-mision": { shape: "circle", pattern: "rings", bg: "#2b2f38", enamel: ["#ffb25e", "#e85d04"] },
  cazajefes: { shape: "shield", pattern: "circles", bg: "#f3ead9", enamel: ["#ff7a6b", "#d90429"] },
  "escalera-perfecta": { shape: "hexagon", pattern: "steps", bg: "#f3ead9", enamel: ["#c6f16d", "#7ac70c"] },
  "en-racha": { shape: "shield", pattern: "rings", bg: "#f3ead9", enamel: ["#ff8fb2", "#ef476f"] },
  "ciclo-completo": { shape: "circle", pattern: "circles", bg: "#f6efdd", enamel: ["#7dd8f0", "#118ab2"], gold: true },
  renacido: { shape: "hexagon", pattern: "facets", bg: "#10222e", enamel: ["#4cc9f0", "#06d6a0"] },
  "semana-perfecta": { shape: "hexagon", pattern: "facets", bg: "#f3ead9", enamel: ["#5eead4", "#0d9488"] },
  "negativas-superadas": { shape: "shield", pattern: "circles", bg: "#17122b", enamel: ["#c4b5fd", "#6d28d9"] },
  tonelaje: { shape: "circle", pattern: "rings", bg: "#141a2e", enamel: ["#93c5fd", "#1d4ed8"] },
  "archivo-vivo": { shape: "shield", pattern: "triple", bg: "#f3ead9", enamel: ["#fcd34d", "#d97706"] },
  "nivel-10": { shape: "hexagon", pattern: "numeral", bg: "#f6efdd", enamel: ["#fda4af", "#e11d48"], gold: true },
  veterano: { shape: "circle", pattern: "rings", bg: "#f6efdd", enamel: ["#7dd8f0", "#0369a1"], gold: true },
};

const SHIELD = "M10 12 Q10 3 19 3 L81 3 Q90 3 90 12 L90 64 L50 97 L10 64 Z";
const SHIELD_INNER = "M14 12 Q14 6 20 6 L80 6 Q86 6 86 12 L86 62 L50 92 L14 62 Z";
const HEX = "50,3 90,26 90,74 50,97 10,74 10,26";
const HEX_INNER = "50,8 86,29 86,71 50,92 14,71 14,29";

function shapePath(shape: Shape, inner: boolean) {
  if (shape === "circle")
    return <circle cx="50" cy="50" r={inner ? 42 : 47} />;
  if (shape === "shield") return <path d={inner ? SHIELD_INNER : SHIELD} />;
  return <polygon points={inner ? HEX_INNER : HEX} />;
}

/**
 * Medio grosor de la medalla en grande, en píxeles: canto liso
 * fino aprobado por Stefano («canto liso pero la mitad de ancha»).
 */
export const MEDAL_HALF_THICKNESS = 6;
const EDGE_OFFSETS = [-6, -4.8, -3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6, 4.8, 6];

/** Una medalla en SVG: metal, esmalte y brillo; o solo contorno. */
export function MedalBadge({
  medal,
  size = 88,
  glossShift = 0,
}: {
  medal: Medal;
  size?: number;
  /** Desplaza el brillo al girar la medalla en grande. */
  glossShift?: number;
}) {
  const { t } = useTranslation("app");
  const copy = useMedalCopy(medal);
  const d = DESIGNS[medal.id];
  const uid = medal.id;
  if (!medal.got) {
    return (
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        role="img"
        aria-label={t("medals.lockedAria", { name: copy.name })}
        className="medal-badge locked"
      >
        <g fill="none" stroke="currentColor" strokeWidth="3">
          {shapePath(d.shape, false)}
        </g>
        <g fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.7">
          {shapePath(d.shape, true)}
          <circle cx="50" cy="50" r="16" />
          <circle cx="50" cy="50" r="7" />
        </g>
      </svg>
    );
  }
  const metal = d.gold ? ["#fff3c4", "#c9962e", "#f7dd8a"] : ["#f7f9fc", "#8d96a6", "#e6ebf2"];
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={copy.name}
      className="medal-badge"
    >
      <defs>
        <linearGradient id={`metal-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal[0]} />
          <stop offset="0.5" stopColor={metal[1]} />
          <stop offset="1" stopColor={metal[2]} />
        </linearGradient>
        <radialGradient id={`enamel-${uid}`} cx="0.35" cy="0.3" r="1">
          <stop offset="0" stopColor={d.enamel[0]} />
          <stop offset="1" stopColor={d.enamel[1]} />
        </radialGradient>
        <clipPath id={`clip-${uid}`}>{shapePath(d.shape, true)}</clipPath>
      </defs>
      <g fill={`url(#metal-${uid})`}>{shapePath(d.shape, false)}</g>
      <g clipPath={`url(#clip-${uid})`}>
        <rect x="0" y="0" width="100" height="100" fill={d.bg} />
        {d.pattern === "rings" && (
          <>
            <circle cx="50" cy="50" r="38" fill={`url(#enamel-${uid})`} />
            <circle cx="50" cy="50" r="27" fill={`url(#metal-${uid})`} />
            <circle cx="50" cy="50" r="20" fill={d.bg} />
            <circle cx="50" cy="50" r="11" fill={`url(#metal-${uid})`} />
            <circle cx="50" cy="50" r="5" fill={d.bg} />
          </>
        )}
        {d.pattern === "circles" && (
          <>
            <circle cx="63" cy="36" r="26" fill={`url(#enamel-${uid})`} />
            <circle cx="39" cy="54" r="20" fill={`url(#enamel-${uid})`} opacity="0.88" />
            <circle cx="63" cy="36" r="26" fill="none" stroke={`url(#metal-${uid})`} strokeWidth="3" />
            <circle cx="39" cy="54" r="20" fill="none" stroke={`url(#metal-${uid})`} strokeWidth="3" />
          </>
        )}
        {d.pattern === "triple" && (
          <>
            <circle cx="38" cy="36" r="19" fill={`url(#enamel-${uid})`} />
            <circle cx="62" cy="36" r="19" fill={`url(#enamel-${uid})`} opacity="0.85" />
            <circle cx="50" cy="56" r="19" fill={`url(#enamel-${uid})`} opacity="0.7" />
            <circle cx="38" cy="36" r="19" fill="none" stroke={`url(#metal-${uid})`} strokeWidth="3" />
            <circle cx="62" cy="36" r="19" fill="none" stroke={`url(#metal-${uid})`} strokeWidth="3" />
            <circle cx="50" cy="56" r="19" fill="none" stroke={`url(#metal-${uid})`} strokeWidth="3" />
          </>
        )}
        {d.pattern === "steps" && (
          <>
            <polygon
              points="0,100 0,62 34,62 34,46 58,46 58,30 100,30 100,0 0,0"
              fill={`url(#enamel-${uid})`}
            />
            <polyline
              points="0,62 34,62 34,46 58,46 58,30 100,30"
              fill="none"
              stroke={`url(#metal-${uid})`}
              strokeWidth="3.5"
            />
          </>
        )}
        {d.pattern === "facets" && (
          <>
            <polygon points="0,0 62,0 44,44 70,44 40,100 0,100" fill={`url(#enamel-${uid})`} />
            <polyline
              points="62,0 44,44 70,44 40,100"
              fill="none"
              stroke={`url(#metal-${uid})`}
              strokeWidth="3.5"
            />
          </>
        )}
        {d.pattern === "numeral" && (
          <>
            <polygon points="0,100 0,44 44,44 62,0 100,0 100,100" fill={`url(#enamel-${uid})`} />
            <polyline
              points="0,44 44,44 62,0"
              fill="none"
              stroke={`url(#metal-${uid})`}
              strokeWidth="3.5"
            />
            <text
              x="58"
              y="76"
              fontSize="27"
              fontWeight="800"
              fill="#fff"
              textAnchor="middle"
              fontFamily="-apple-system, sans-serif"
            >
              10
            </text>
          </>
        )}
        <ellipse
          cx={36 + glossShift}
          cy="24"
          rx="21"
          ry="9"
          fill="#fff"
          opacity="0.28"
          transform="rotate(-22 36 24)"
        />
      </g>
    </svg>
  );
}

/**
 * Silueta de la medalla con su forma (círculo, escudo o
 * hexágono): las capas del canto liso y la placa gris del
 * reverso comparten forma con el anverso en las doce.
 */
function MedalPlate({
  medal,
  variant,
  size = 248,
}: {
  medal: Medal;
  variant: "edge" | "back";
  size?: number;
}) {
  const d = DESIGNS[medal.id];
  const uid = `${variant}-${medal.id}`;
  const edgeStops = d.gold
    ? ["#8a6414", "#f7dd8a", "#c9962e", "#fff3c4", "#8a6414"]
    : ["#59606c", "#d3dae4", "#7c8494", "#e8edf3", "#646b78"];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        {variant === "edge" ? (
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="0">
            {edgeStops.map((stop, i) => (
              <stop key={stop + i} offset={i / (edgeStops.length - 1)} stopColor={stop} />
            ))}
          </linearGradient>
        ) : (
          <radialGradient id={uid} cx="0.35" cy="0.3" r="1">
            <stop offset="0" stopColor="#e8ebf0" />
            <stop offset="0.45" stopColor="#aab2c0" />
            <stop offset="0.78" stopColor="#79828f" />
            <stop offset="1" stopColor="#9aa3b1" />
          </radialGradient>
        )}
      </defs>
      <g fill={`url(#${uid})`}>{shapePath(d.shape, false)}</g>
      {variant === "back" && (
        <>
          <g fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2.4">
            {shapePath(d.shape, true)}
          </g>
          <g fill="none" stroke="rgba(90,98,112,.4)" strokeWidth="1.4" opacity="0.8">
            <circle cx="50" cy="50" r="34" />
          </g>
        </>
      )}
    </svg>
  );
}

/** Fecha grabada en el reverso, en el idioma activo; sin inventar si no hay. */
export function medalDateLabel(earnedAt: string | null): string {
  if (!earnedAt) return i18n.t("medals.dateNotRecorded", { ns: "app" });
  return formatCalendarDate(earnedAt, i18n.language, "longYear");
}

/**
 * Medalla en grande, girable con el dedo o el ratón. El anverso es
 * el esmalte; al dar la vuelta, reverso gris metálico con el
 * nombre y la fecha grabados.
 */
export function MedalDetail({ medal, onClose }: { medal: Medal; onClose: () => void }) {
  const { t } = useTranslation("app");
  const { t: tc } = useTranslation("common");
  const copy = useMedalCopy(medal);
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const lastX = useRef<number | null>(null);
  const showingBack = Math.abs(((angle % 360) + 360) % 360 - 180) < 90;
  const rad = (angle * Math.PI) / 180;
  const frontBrightness = 0.74 + 0.36 * Math.max(0, Math.cos(rad));
  const backBrightness = 0.74 + 0.36 * Math.max(0, -Math.cos(rad));
  const edgeBrightness = 0.82 + 0.28 * Math.abs(Math.sin(rad));
  const design = DESIGNS[medal.id];

  /* Sin scroll de fondo mientras la medalla está en grande, y
     Escape también cierra. */
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="medal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={copy.name}
      style={{ "--medal-glow": design.enamel[1] } as React.CSSProperties}
    >
      <div className="medal-halo" aria-hidden="true" />
      <button type="button" className="medal-close" aria-label={tc("actions.close")} onClick={onClose}>
        ×
      </button>
      <p className="medal-eyebrow">{t("medals.earnedEyebrow")}</p>
      <div
        className="medal-scene"
        data-testid="medal-scene"
        onPointerDown={(e) => {
          lastX.current = e.clientX;
          setDragging(true);
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lastX.current === null) return;
          const dx = e.clientX - lastX.current;
          lastX.current = e.clientX;
          setAngle((a) => a + dx * 0.9);
        }}
        onPointerUp={() => {
          lastX.current = null;
          setDragging(false);
          // Al soltar, la medalla se asienta en anverso o reverso.
          setAngle((a) => Math.round(a / 180) * 180);
        }}
        onPointerCancel={() => {
          lastX.current = null;
          setDragging(false);
        }}
      >
        <div
          className="medal-coin"
          style={{
            transform: `rotateY(${angle}deg)`,
            transition: dragging ? "none" : "transform .65s cubic-bezier(.22,1,.36,1)",
          }}
        >
          {EDGE_OFFSETS.map((z) => (
            <div
              key={z}
              className="medal-edge"
              aria-hidden="true"
              style={{
                transform: `translateZ(${z}px)`,
                filter: `brightness(${edgeBrightness})`,
              }}
            >
              <MedalPlate medal={medal} variant="edge" size={246} />
            </div>
          ))}
          <div
            className="medal-face medal-front"
            style={{
              transform: `translateZ(${MEDAL_HALF_THICKNESS}px)`,
              filter: `brightness(${frontBrightness})`,
            }}
          >
            <MedalBadge medal={medal} size={248} glossShift={Math.sin(rad) * 20} />
          </div>
          <div
            className="medal-face medal-back"
            aria-hidden={!showingBack}
            style={{
              transform: `rotateY(180deg) translateZ(${MEDAL_HALF_THICKNESS}px)`,
              filter: `brightness(${backBrightness})`,
            }}
          >
            <MedalPlate medal={medal} variant="back" size={248} />
            <div className="medal-engraved">
              <span className="medal-engraved-brand">HST QUEST</span>
              <strong>{copy.name}</strong>
              <span>{medalDateLabel(medal.earnedAt)}</span>
            </div>
          </div>
        </div>
      </div>
      <h2>{copy.name}</h2>
      <p>{copy.desc}</p>
      <button
        type="button"
        className="btn ghost medal-flip"
        onClick={() => setAngle((a) => Math.round(a / 180) * 180 + 180)}
      >
        {showingBack ? t("medals.showFront") : t("medals.flip")}
      </button>
      <p className="tiny">{t("medals.dragHint")}</p>
    </div>,
    document.body
  );
}

/** Rejilla de medallas estilo Fitness: tres por fila. */
export function MedalsGrid({ medals }: { medals: Medal[] }) {
  const { t, i18n } = useTranslation("app");
  const { ui } = useStores();
  const [selected, setSelected] = useState<Medal | null>(null);
  return (
    <>
      <div className="medals">
        {medals.map((m) => {
          const name = t(`medals.${m.id}.name`);
          // Tonelaje interpola cantidad y unidad; sin opciones el
          // t() tipado no compila y la descripción saldría cruda.
          const desc = t(`medals.${m.id}.desc`, {
            amount: formatWeight(10000, ui.weightUnit, i18n.language),
            unit: ui.weightUnit,
          });
          return m.got ? (
            <button
              key={m.id}
              type="button"
              className="medal got"
              onClick={() => setSelected(m)}
              aria-label={t("medals.earnedAria", { name })}
            >
              <MedalBadge medal={m} />
              <b>{name}</b>
              <span>{desc}</span>
            </button>
          ) : (
            <div key={m.id} className="medal" aria-label={t("medals.lockedAria", { name })}>
              <MedalBadge medal={m} />
              <b>{name}</b>
              <span>{desc}</span>
            </div>
          );
        })}
      </div>
      {selected && <MedalDetail medal={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
