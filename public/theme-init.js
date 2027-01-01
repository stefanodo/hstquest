/* Tema guardado antes del primer pintado: sin flash claro/oscuro
   en el prerender. Externo porque la CSP es script-src 'self'. */
try {
  var t = JSON.parse(localStorage.getItem("hst-quest:theme"));
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch (e) { /* almacenamiento no disponible: manda el sistema */ }
