/*
 * Textos de la landing pública (namespace "landing"), español:
 * idioma fuente. Las claves son semánticas; el inglés
 * (locales/en/landing.ts) satisface esta misma forma tipada, así
 * que una clave que falte en un idioma no compila.
 */
export const landing = {
  ctaTrain: "Entrar a entrenar",
  nav: {
    ariaLabel: "Secciones de la landing",
    howItWorks: "Cómo funciona",
    method: "El método HST",
    plans: "Gratis y Plus",
    contact: "Contacto",
    enter: "Entrar",
  },
  hero: {
    eyebrow: "Método HST de Bryan Haycock",
    titleLine1: "HST sin",
    titleLine2Prefix: "la ",
    titleEmphasis: "libreta",
    titleSuffix: ".",
    pitch:
      "Tus kilos calculados, tu ciclo en el bolsillo y nada más que abrir y entrenar. Sin hojas de papel, sin apuntes y sin aplicaciones engorrosas que piden más tiempo que la propia sesión.",
    freeStrong: "Gratis para entrenar.",
    freeRest: " El método completo, sin tarjeta y sin letra pequeña.",
    seeHow: "Ver cómo funciona",
    strip: [
      "3 sesiones por semana",
      "Bloques 15 · 10 · 5",
      "Regeneración respetada",
    ],
  },
  phone: {
    eyebrow: "Misión del día · Bloque 2",
    title: "Sesión 4 de 6",
    rings: {
      cycle: "Ciclo",
      week: "Semana",
      level: "Nivel",
    },
    exercises: {
      squat: "Sentadilla · 2×10",
      benchPress: "Press banca · 2×10",
      row: "Remo · 2×10",
    },
    weights: {
      squat: "67,5 kg",
      benchPress: "52,5 kg",
    },
    done: "Hecha",
    cta: "Completar sesión · +120 XP",
    chipFree: "Gratis",
  },
  how: {
    eyebrow: "Cómo funciona",
    title: "Abres, miras los kilos y entrenas.",
    blocks: [
      {
        title: "Kilos calculados",
        text: "Escribes tus máximos 15RM, 10RM y 5RM una vez. Cada sesión amanece con los kilos exactos de la escalera, del 70 % al jefe RM. Ni calculadora ni apuntes a mano.",
      },
      {
        title: "Ciclo gamificado",
        text: "Mapa del ciclo, misión del día, XP, niveles y doce medallas 3D que se giran con el dedo. El método de Haycock entero, con la regeneración respetada como parte del juego.",
      },
      {
        title: "Apple Health",
        text: "En iPhone, tu peso y tus entrenamientos de fuerza se guardan en Salud. En la web, la misma cuenta y el mismo progreso. Abrir y entrenar, en cualquier pantalla.",
      },
    ],
  },
  compare: {
    eyebrow: "Libreta contra app",
    title: "La libreta no calcula. Esto sí.",
    notebookTitle: "La libreta",
    notebook: [
      "Recalcular la escalera en cada bloque",
      "Apuntar kilos, series y fechas a mano",
      "Perder la cuenta de en qué sesión vas",
      "La regeneración, si te acuerdas",
    ],
    appTitle: "HST Quest",
    app: [
      "Los kilos de hoy, ya calculados",
      "Series marcadas y guardadas en tu cuenta",
      "Mapa del ciclo: siempre sabes dónde estás",
      "Cuenta atrás de regeneración y siguiente ciclo listo",
    ],
  },
  plans: {
    eyebrow: "Planes",
    title: "Entrenar es gratis. Plus guarda tu historia.",
    free: {
      tag: "Para entrenar",
      name: "Gratis",
      price: "0 €",
      priceSuffix: " para siempre",
      features: [
        "Método HST completo: 15/10/5, negativas y regeneración",
        "Kilos calculados sesión a sesión",
        "Misiones, XP, niveles y las doce medallas",
        "Apple Health en iPhone y la misma cuenta en web",
      ],
    },
    plus: {
      tag: "Cuando quieras más",
      name: "Plus",
      price: "5,99 €",
      priceSuffix: "/mes",
      yearly: "o 39,99 €/año",
      features: [
        "Archivo de ciclos anteriores y comparativa",
        "Foto Lab y estadísticas históricas",
        "Planificador, recordatorios y widget",
      ],
      note: "Existe para quien termina un ciclo y quiere conservar su historia. Sin empujar: el entrenamiento sigue gratis.",
    },
  },
  final: {
    title: "Tu próximo ciclo empieza sin libreta.",
  },
  footer: {
    brand: "HST Quest · Método HST de Bryan Haycock",
    method: "Qué es el método HST",
    contact: "Contacto y otros proyectos",
    enterApp: "Entrar a la app",
  },
  contact: {
    eyebrow: "Contacto",
    title: "Hablemos de tu ciclo.",
    intro:
      "HST Quest lo construye Stefano Dell'Olio Prada. Si tienes una duda con el método, una idea para la app o quieres contarme cómo te va el ciclo, escríbeme por LinkedIn o abre un issue en GitHub: respondo yo, sin formularios que se pierden.",
    channelsTitle: "Dónde encontrarme",
    linkedin: "LinkedIn · Stefano Dell'Olio Prada",
    linkedinText: "La vía rápida para dudas, ideas y propuestas.",
    github: "GitHub · stefanodo/hstquest",
    githubText: "Código, releases y reporte de errores de HST Quest.",
    recommendationsTitle: "Recomendaciones para empezar",
    recommendations: [
      "Mide tus máximos 15RM, 10RM y 5RM con calma antes del primer ciclo: de ahí salen todos los kilos.",
      "Entrena cuerpo completo tres días por semana y respeta la regeneración de 9 a 14 días entre ciclos.",
      "Hazte la foto de progreso al cerrar cada sesión: el archivo cuenta lo que la báscula no.",
      "Si un bloque se te hace largo, la variante corta 10/5 mantiene el método sin perder el ritmo.",
    ],
    projectsTitle: "Otros proyectos",
    projects: [
      {
        name: "uxui media",
        text: "Productora de marketing que llevo con mi hermano Domenico: marketing digital, fotografía y vídeo.",
        href: "https://developer-iota-ten.vercel.app",
      },
      {
        name: "La Torre del Amanecer",
        text: "RPG por turnos en Bevy/Rust, jugable en el navegador, camino de la App Store.",
        href: "https://torre-del-amanecer.vercel.app",
      },
      {
        name: "Más código en GitHub",
        text: "El resto de proyectos y experimentos, con HST Quest como escaparate principal.",
        href: "https://github.com/stefanodo",
      },
    ],
    visit: "Visitar",
    dataTitle: "Tus datos, tu decisión",
    dataText:
      "Tu progreso vive en el servidor asociado a tu cuenta. Si quieres que desaparezca, en Ajustes tienes el botón «Eliminar mi cuenta y mis datos»: borra tu usuario, tu estado, tu foto del héroe y tus fotos de progreso, sin vuelta atrás. Si no puedes entrar a tu cuenta, escríbeme por LinkedIn y lo elimino yo.",
    backHome: "Volver a la portada",
  },
  loading: "Cargando tu aventura…",
} as const;
