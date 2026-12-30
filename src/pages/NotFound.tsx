import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LanguageSelector } from "../components/LanguageSelector";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "../lib/support";

/*
 * Página 404 propia: ruta desconocida, nunca al login.
 *
 * Diseño simple aprobado por Stefano: eyebrow «Error 404 ·
 * 15 · 10 · 5» y titular, sin 4-círculo-4 grande.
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
