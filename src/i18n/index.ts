import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import { app as appEn } from "./locales/en/app";
import { common as commonEn } from "./locales/en/common";
import { landing as landingEn } from "./locales/en/landing";
import { app as appEs } from "./locales/es/app";
import { common as commonEs } from "./locales/es/common";
import { landing as landingEs } from "./locales/es/landing";

/*
 * i18n de HST Quest (i18next + react-i18next).
 *
 * Idiomas: español (fuente y fallback) e inglés. La estructura está
 * lista para añadir italiano (u otro) creando locales/it/{common,
 * landing,app}.ts con la misma forma tipada y sumándolo a
 * SUPPORTED_LANGUAGES y a resources: nada más.
 *
 * Detección: primero el idioma de la URL (/en es inglés; la
 * raíz, español), después la elección manual guardada
 * (localStorage) y el idioma del navegador; si no es ninguno de
 * los soportados, español. El selector (LanguageSelector) fuerza
 * el idioma, persiste entre visitas y en la landing lleva a la
 * URL de cada idioma, para compartir la tarjeta en su idioma.
 *
 * Namespaces: common (compartido), landing (página pública) y
 * app (web app tras el login). Las claves son semánticas y están
 * tipadas contra el recurso español: una clave inexistente no
 * compila, y un idioma al que le falte una clave tampoco.
 */

export const SUPPORTED_LANGUAGES = ["es", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const LANGUAGE_STORAGE_KEY = "hst-quest-language";

export const resources = {
  es: { common: commonEs, landing: landingEs, app: appEs },
  en: { common: commonEn, landing: landingEn, app: appEn },
} as const;

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: (typeof resources)["es"];
  }
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "es",
    supportedLngs: [...SUPPORTED_LANGUAGES],
    load: "languageOnly",
    defaultNS: "common",
    ns: ["common", "landing", "app"],
    interpolation: { escapeValue: false },
    detection: {
      order: ["path", "localStorage", "navigator"],
      lookupFromPathIndex: 0,
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ["localStorage"],
    },
    react: { useSuspense: false },
  });

/* El atributo lang del documento sigue al idioma activo. */
function syncDocumentLanguage(lng: string) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lng.startsWith("en") ? "en" : "es";
  }
}
syncDocumentLanguage(i18n.language ?? "es");
i18n.on("languageChanged", syncDocumentLanguage);

export default i18n;
