import { observer } from "mobx-react-lite";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { LanguageSelector } from "../components/LanguageSelector";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "../lib/support";
import { useStores } from "../stores/context";

/*
 * Landing pública: primera vista antes de la app.
 *
 * Orden acordado con Stefano: primero invitar a usar la app y
 * destacar que es gratis; el plan Plus aparece después, presente
 * sin empujar. Pitch: «HST sin la libreta» — nada de soluciones
 * engorrosas, mejor que la hoja de papel con los apuntes.
 * Sin emoticonos en el diseño: numeración editorial.
 * Quien ya tiene sesión no pasa por aquí: HomeGate lo manda
 * directo a su misión.
 *
 * Todos los textos salen del namespace "landing" (es/en); el
 * selector de idioma va en la cabecera y el enlace al método
 * apunta a la página estática del idioma activo.
 */

function Telefono() {
  const { t } = useTranslation("landing");
  return (
    <div className="landing-phone" aria-hidden="true">
      <div className="landing-phone-screen">
        <p className="eyebrow">{t("phone.eyebrow")}</p>
        <p className="landing-phone-title">{t("phone.title")}</p>
        <div className="landing-rings">
          <svg viewBox="0 0 120 120" role="presentation">
            <circle cx="60" cy="60" r="52" className="ring-track" />
            <circle cx="60" cy="60" r="52" className="ring ring-cycle" style={{ strokeDasharray: 326 }} />
            <circle cx="60" cy="60" r="40" className="ring-track" />
            <circle cx="60" cy="60" r="40" className="ring ring-week" style={{ strokeDasharray: 251 }} />
            <circle cx="60" cy="60" r="28" className="ring-track" />
            <circle cx="60" cy="60" r="28" className="ring ring-level" style={{ strokeDasharray: 176 }} />
          </svg>
          <div className="landing-rings-legend">
            <span>{t("phone.rings.cycle")}</span>
            <span>{t("phone.rings.week")}</span>
            <span>{t("phone.rings.level")}</span>
          </div>
        </div>
        <div className="landing-phone-row">
          <span>{t("phone.exercises.squat")}</span>
          <b className="num">{t("phone.weights.squat")}</b>
        </div>
        <div className="landing-phone-row">
          <span>{t("phone.exercises.benchPress")}</span>
          <b className="num">{t("phone.weights.benchPress")}</b>
        </div>
        <div className="landing-phone-row done">
          <span>{t("phone.exercises.row")}</span>
          <b className="num">{t("phone.done")}</b>
        </div>
        <div className="landing-phone-cta">{t("phone.cta")}</div>
      </div>
      <span className="landing-chip chip-a">15 · 10 · 5</span>
      <span className="landing-chip chip-b">{t("phone.chipFree")}</span>
    </div>
  );
}

export function Landing() {
  const { t, i18n } = useTranslation("landing");
  const navigate = useNavigate();
  const methodHref = i18n.language?.startsWith("en") ? "/en/hst-method" : "/metodo-hst";
  const blocks = t("how.blocks", { returnObjects: true });
  const notebook = t("compare.notebook", { returnObjects: true });
  const app = t("compare.app", { returnObjects: true });
  return (
    <main className="landing">
      <header className="landing-nav">
        <span className="landing-brand">
          <img src="/logo.svg" alt="" width={26} height={26} />
          HST Quest
        </span>
        <nav aria-label={t("nav.ariaLabel")}>
          <a href="#como">{t("nav.howItWorks")}</a>
          <a className="support-link no-dot" href={methodHref}>{t("nav.method")}</a>
          <a href="#planes">{t("nav.plans")}</a>
        </nav>
        <Link className="landing-nav-cta" to="/login" state={{ entrar: true }}>
          {t("nav.enter")}
        </Link>
        {/* Selector en la esquina superior derecha, último de la cabecera. */}
        <LanguageSelector
          className="landing-language"
          onSelect={(lng) => navigate(lng === "en" ? "/en" : "/")}
        />
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="eyebrow">{t("hero.eyebrow")}</p>
          <h1>
            {t("hero.titleLine1")}
            <br />
            {t("hero.titleLine2Prefix")}
            <em>{t("hero.titleEmphasis")}</em>
            {t("hero.titleSuffix")}
          </h1>
          <p className="landing-pitch">{t("hero.pitch")}</p>
          <p className="landing-free">
            <strong>{t("hero.freeStrong")}</strong>
            {t("hero.freeRest")}
          </p>
          <div className="landing-actions">
            <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
              {t("ctaTrain")}
            </Link>
            <a className="btn ghost landing-cta-ghost" href="#como">
              {t("hero.seeHow")}
            </a>
          </div>
          <ul className="landing-strip">
            {t("hero.strip", { returnObjects: true }).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {/* Mismo párrafo SEO del prerender: visible e idéntico
              antes y después de montar React, sin salto. */}
          <p className="landing-seo">
            {t("hero.seo")}
            <a href={methodHref}>{t("hero.seoLink")}</a>
          </p>
        </div>
        <Telefono />
      </section>

      <section className="landing-section landing-update" id="boost">
        <p className="eyebrow">{t("update.eyebrow")}</p>
        <h2>{t("update.title")}</h2>
        <p className="landing-update-pitch">{t("update.pitch")}</p>
        <div className="landing-blocks landing-update-cards">
          {t("update.cards", { returnObjects: true }).map((card, i) => (
            <article key={card.tag} className={`glass landing-block landing-update-card${i === 1 ? " featured" : ""}`}>
              <span className="landing-update-tag num">{card.tag}</span>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </article>
          ))}
        </div>
        <p className="landing-update-note">{t("update.note")}</p>
      </section>

      <section className="landing-section" id="como">
        <p className="eyebrow">{t("how.eyebrow")}</p>
        <h2>{t("how.title")}</h2>
        <div className="landing-blocks">
          {blocks.map((b, i) => (
            <article key={b.title} className="glass landing-block">
              <span className="landing-block-n num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{b.title}</h3>
              <p>{b.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-compare">
        <p className="eyebrow">{t("compare.eyebrow")}</p>
        <h2>{t("compare.title")}</h2>
        <div className="landing-compare-grid">
          <article className="landing-compare-col notebook">
            <h3>{t("compare.notebookTitle")}</h3>
            <ul>
              {notebook.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
          <article className="glass landing-compare-col app">
            <h3>{t("compare.appTitle")}</h3>
            <ul>
              {app.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="landing-section" id="planes">
        <p className="eyebrow">{t("plans.eyebrow")}</p>
        <h2>{t("plans.title")}</h2>
        <div className="landing-plans">
          <article className="glass landing-plan featured">
            <span className="landing-plan-tag">{t("plans.free.tag")}</span>
            <h3>{t("plans.free.name")}</h3>
            <p className="landing-price num">
              {t("plans.free.price")}
              <span>{t("plans.free.priceSuffix")}</span>
            </p>
            <ul>
              {t("plans.free.features", { returnObjects: true }).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
              {t("ctaTrain")}
            </Link>
          </article>
          <article className="glass landing-plan">
            <span className="landing-plan-tag plus">{t("plans.plus.tag")}</span>
            <h3>{t("plans.plus.name")}</h3>
            <p className="landing-price num">
              {t("plans.plus.price")}
              <span>{t("plans.plus.priceSuffix")}</span>
            </p>
            <p className="small">{t("plans.plus.yearly")}</p>
            <ul>
              {t("plans.plus.features", { returnObjects: true }).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="small">{t("plans.plus.note")}</p>
          </article>
        </div>
      </section>

      <section className="landing-final">
        <h2>{t("final.title")}</h2>
        <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
          {t("ctaTrain")}
        </Link>
      </section>

      <footer className="landing-footer">
        <span>{t("footer.brand")}</span>
        <a className="support-link" href={methodHref}>{t("footer.method")}</a>
        <a className="support-link" href={SUPPORT_MAILTO}>{t("footer.support")}: {SUPPORT_EMAIL}</a>
        <Link className="support-link" to="/login" state={{ entrar: true }}>{t("footer.enterApp")}</Link>
      </footer>
    </main>
  );
}

/**
 * Puerta de la raíz, flujo exacto: la primera página es la landing;
 * el login va después de pulsar «Entrar a entrenar»; con sesión la
 * persona se mantiene en la app (directo a su misión) y al salir
 * vuelve a la landing. Sin sesión la landing se pinta al instante,
 * sin esperar a la configuración: es la primera vista. Solo quien
 * ya tenía sesión en este navegador (pista local) ve la carga un
 * instante, para no enseñarle la landing antes de su misión.
 */
export const HomeGate = observer(function HomeGate() {
  const { auth } = useStores();
  const { t, i18n } = useTranslation("landing");
  const { pathname } = useLocation();
  if (auth.user) return <Navigate to="/mision" replace />;
  /*
   * Idioma y URL de acuerdo: la raíz es la landing en español y
   * /en la inglesa, cada una con su tarjeta social. Quien llega
   * a la raíz con el inglés detectado o guardado va a /en; el
   * selector hace el mismo viaje al forzarlo a mano.
   */
  const english = i18n.language?.startsWith("en");
  if (pathname === "/" && english) return <Navigate to="/en" replace />;
  if (pathname === "/en" && !english) return <Navigate to="/" replace />;
  if (auth.loading && auth.hadSession) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>{t("loading")}</h1>
      </div>
    );
  }
  return <Landing />;
});

/**
 * Ruta desconocida (o /index.html): nunca al login. Sin sesión, a la
 * landing; con sesión, la raíz ya manda a la misión.
 */
export function FallbackGate() {
  return <Navigate to="/" replace />;
}
