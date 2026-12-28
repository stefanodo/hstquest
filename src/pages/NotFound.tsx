import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LanguageSelector } from "../components/LanguageSelector";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "../lib/support";

/*
 * Página 404 propia: ruta desconocida, nunca al login.
 *
 * Boceto aprobado por Stefano: el cero del 404 son los tres
 * anillos de actividad (15 · 10 · 5) entre los dos cuatros, con
 * el mismo hueco a cada lado del círculo — el primer 4 no queda
 * pegado ni lejos: espaciado parejo, resuelto con un único gap
 * de flex en .notfound-code.
 *
 * Salida clara: botón principal a la landing del idioma activo
 * (con sesión, la raíz manda a la misión) y enlace secundario a
 * la página del método en ese idioma. Selector ES/EN en la
 * esquina superior derecha, como en la landing; cambiarlo
 * traduce esta misma página sin salir de ella.
 * Textos del namespace "landing" (es/en).
 */
export function NotFound() {
  const { t, i18n } = useTranslation("landing");
  const english = i18n.language?.startsWith("en");
  const homeHref = english ? "/en" : "/";
  const methodHref = english ? "/en/hst-method" : "/metodo-hst";
  return (
    <main className="landing notfound">
      <header className="landing-nav">
        <span className="landing-brand">
          <i aria-hidden="true" />
          HST Quest
        </span>
        {/* Selector en la esquina superior derecha, como la landing. */}
        <LanguageSelector className="landing-language notfound-language" />
      </header>

      <section className="notfound-hero">
        <p className="eyebrow">{t("notFound.eyebrow")}</p>
        <div className="notfound-code" aria-hidden="true">
          <span className="notfound-digit num">4</span>
          <svg className="notfound-rings" viewBox="0 0 120 120" role="presentation">
            <circle cx="60" cy="60" r="52" className="ring-track" />
            <circle cx="60" cy="60" r="52" className="notfound-ring notfound-ring-cycle" style={{ strokeDasharray: "245 82" }} />
            <circle cx="60" cy="60" r="40" className="ring-track" />
            <circle cx="60" cy="60" r="40" className="notfound-ring notfound-ring-week" style={{ strokeDasharray: "156 95" }} />
            <circle cx="60" cy="60" r="28" className="ring-track" />
            <circle cx="60" cy="60" r="28" className="notfound-ring notfound-ring-level" style={{ strokeDasharray: "84 92" }} />
          </svg>
          <span className="notfound-digit num">4</span>
        </div>
        <p className="notfound-rings-caption num">15 · 10 · 5</p>
        <h1>
          {t("notFound.titleLine1")}
          <br />
          <em>{t("notFound.titleEmphasis")}</em>
        </h1>
        <p className="landing-pitch">{t("notFound.body")}</p>
        <div className="landing-actions notfound-actions">
          <Link className="btn landing-cta" to={homeHref}>
            {t("notFound.back")}
          </Link>
          <a className="notfound-method" href={methodHref}>
            {t("notFound.method")}
          </a>
        </div>
        <p className="small notfound-support">
          {t("notFound.support")}{" "}
          <a className="support-link" href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
        </p>
      </section>
    </main>
  );
}
