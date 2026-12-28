import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { LanguageSelector } from "../components/LanguageSelector";

/*
 * Página pública de contacto (/contacto y /en/contact): contacto
 * del producto, sin canales personales. Ayuda con el método y la
 * cuenta, recomendaciones para empezar con HST, otros proyectos
 * y cómo ejercer la supresión de datos. Textos del namespace
 * "landing".
 */
export function ContactoPage() {
  const { t, i18n } = useTranslation("landing");
  const navigate = useNavigate();
  const english = i18n.language?.startsWith("en");
  const homeHref = english ? "/en" : "/";
  const methodHref = english ? "/en/hst-method" : "/metodo-hst";
  const recommendations = t("contact.recommendations", { returnObjects: true });
  const projects = t("contact.projects", { returnObjects: true });
  return (
    <main className="landing">
      <header className="landing-nav">
        <Link className="landing-brand" to={homeHref}>
          <i aria-hidden="true" />
          HST Quest
        </Link>
        <nav aria-label={t("nav.ariaLabel")}>
          <Link to={homeHref}>{t("contact.backHome")}</Link>
        </nav>
        <Link className="landing-nav-cta" to="/login" state={{ entrar: true }}>
          {t("nav.enter")}
        </Link>
        <LanguageSelector
          className="landing-language"
          onSelect={(lng) => navigate(lng === "en" ? "/en/contact" : "/contacto")}
        />
      </header>

      <section className="landing-section contact-hero">
        <p className="eyebrow">{t("contact.eyebrow")}</p>
        <h2>{t("contact.title")}</h2>
        <p className="landing-pitch">{t("contact.intro")}</p>
      </section>

      <section className="landing-section">
        <p className="eyebrow">01</p>
        <h2>{t("contact.channelsTitle")}</h2>
        <div className="landing-blocks">
          <article className="glass landing-block">
            <span className="landing-block-n num">01</span>
            <h3>{t("contact.method")}</h3>
            <p>{t("contact.methodText")}</p>
            <a className="btn ghost" href={methodHref}>
              {t("contact.open")}
            </a>
          </article>
          <article className="glass landing-block">
            <span className="landing-block-n num">02</span>
            <h3>{t("contact.account")}</h3>
            <p>{t("contact.accountText")}</p>
            <Link className="btn ghost" to="/login" state={{ entrar: true }}>
              {t("contact.open")}
            </Link>
          </article>
        </div>
      </section>

      <section className="landing-section">
        <p className="eyebrow">02</p>
        <h2>{t("contact.recommendationsTitle")}</h2>
        <ol className="contact-recommendations">
          {recommendations.map((item, i) => (
            <li key={item} className="glass">
              <span className="landing-block-n num">{String(i + 1).padStart(2, "0")}</span>
              <p>{item}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section">
        <p className="eyebrow">03</p>
        <h2>{t("contact.projectsTitle")}</h2>
        <div className="landing-blocks">
          {projects.map((project, i) => (
            <article key={project.name} className="glass landing-block">
              <span className="landing-block-n num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{project.name}</h3>
              <p>{project.text}</p>
              <a className="btn ghost" href={project.href} target="_blank" rel="noreferrer">
                {t("contact.visit")}
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <p className="eyebrow">04</p>
        <h2>{t("contact.dataTitle")}</h2>
        <p className="landing-pitch">{t("contact.dataText")}</p>
      </section>

      <footer className="landing-footer">
        <span>{t("footer.brand")}</span>
        <Link to={homeHref}>{t("contact.backHome")}</Link>
        <Link to="/login" state={{ entrar: true }}>
          {t("footer.enterApp")}
        </Link>
      </footer>
    </main>
  );
}

export default ContactoPage;
