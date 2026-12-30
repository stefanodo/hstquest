/* 404 por idioma antes de pintar el cuerpo: /en/* en ingles,
   resto en espanol. Vercel sirve 404.html con estado 404 real. */
if (/^\/en(\/|$)/.test(location.pathname)) {
  document.documentElement.lang = "en";
  document.title = "404 — HST Quest";
}
