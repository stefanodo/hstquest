/*
 * Setup global de Vitest: los tests existentes afirman textos en
 * español, así que la elección guardada se fija a "es" antes de que
 * i18next detecte el idioma. Los tests de i18n cambian el idioma
 * explícitamente y lo restauran al terminar.
 */
try {
  localStorage.setItem("hst-quest-language", "es");
} catch {
  /* entorno sin localStorage (node): la detección cae al fallback es */
}
