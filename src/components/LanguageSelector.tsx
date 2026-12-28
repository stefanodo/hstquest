import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from "../i18n";

/*
 * Selector manual de idioma: fuerza español o inglés por encima de
 * la autodetección del navegador. La elección persiste en
 * localStorage (caché del detector de i18next) entre visitas.
 * Se usa en la cabecera de la landing y en Ajustes de la app.
 */
const LABELS: Record<SupportedLanguage, string> = { es: "ES", en: "EN" };
const NAMES: Record<SupportedLanguage, string> = { es: "Español", en: "English" };

export function LanguageSelector({ className }: { className?: string }) {
  const { i18n, t } = useTranslation("common");
  const current: SupportedLanguage = i18n.language?.startsWith("en") ? "en" : "es";
  return (
    <div
      className={`language-selector${className ? ` ${className}` : ""}`}
      role="group"
      aria-label={t("language.label")}
    >
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          aria-pressed={current === lng}
          aria-label={NAMES[lng]}
          className={current === lng ? "on" : undefined}
          onClick={() => void i18n.changeLanguage(lng)}
        >
          {LABELS[lng]}
        </button>
      ))}
    </div>
  );
}
