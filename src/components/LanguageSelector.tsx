import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from "../i18n";
import { trackEvent } from "../lib/analytics";

/*
 * Selector manual de idioma: fuerza español o inglés por encima de
 * la autodetección del navegador. La elección persiste en
 * localStorage (caché del detector de i18next) entre visitas.
 * Se usa en la cabecera de la landing y en Ajustes de la app.
 * En la landing, onSelect lleva además a la URL del idioma
 * (/ español, /en inglés), para que al compartir salga la
 * tarjeta social en el idioma de la URL.
 */
const LABELS: Record<SupportedLanguage, string> = { es: "ES", en: "EN" };
const NAMES: Record<SupportedLanguage, string> = { es: "Español", en: "English" };

export function LanguageSelector({
  className,
  onSelect,
}: {
  className?: string;
  onSelect?: (lng: SupportedLanguage) => void;
}) {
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
          onClick={() => {
            if (lng !== current) trackEvent("language_change", { to: lng });
            void i18n.changeLanguage(lng);
            onSelect?.(lng);
          }}
        >
          {LABELS[lng]}
        </button>
      ))}
    </div>
  );
}
