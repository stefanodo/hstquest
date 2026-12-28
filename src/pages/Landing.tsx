import { observer } from "mobx-react-lite";
import { Link, Navigate } from "react-router";
import { useStores } from "../stores/context";

/*
 * Landing pública: primera vista antes de la app.
 *
 * Orden acordado con Stefano: primero invitar a usar la app y
 * destacar que es gratis; el plan Plus aparece después, presente
 * sin empujar. Pitch: «HST sin la libreta» — nada de soluciones
 * engorrosas, mejor que la hoja de papel con los apuntes.
 * Sin emoticonos en el diseño: numeración editorial.
 * Quien ya tiene sesión no pasa por aquí: HomeGate lo manda
 * directo a su misión.
 */

const BLOQUES = [
  {
    n: "01",
    titulo: "Kilos calculados",
    texto:
      "Escribes tus máximos 15RM, 10RM y 5RM una vez. Cada sesión amanece con los kilos exactos de la escalera, del 70 % al jefe RM. Ni calculadora ni apuntes a mano.",
  },
  {
    n: "02",
    titulo: "Ciclo gamificado",
    texto:
      "Mapa del ciclo, misión del día, XP, niveles y doce medallas 3D que se giran con el dedo. El método de Haycock entero, con la regeneración respetada como parte del juego.",
  },
  {
    n: "03",
    titulo: "Apple Health",
    texto:
      "En iPhone, tu peso y tus entrenamientos de fuerza se guardan en Salud. En la web, la misma cuenta y el mismo progreso. Abrir y entrenar, en cualquier pantalla.",
  },
];

const LIBRETA = [
  "Recalcular la escalera en cada bloque",
  "Apuntar kilos, series y fechas a mano",
  "Perder la cuenta de en qué sesión vas",
  "La regeneración, si te acuerdas",
];

const APP = [
  "Los kilos de hoy, ya calculados",
  "Series marcadas y guardadas en tu cuenta",
  "Mapa del ciclo: siempre sabes dónde estás",
  "Cuenta atrás de regeneración y siguiente ciclo listo",
];

function Telefono() {
  return (
    <div className="landing-phone" aria-hidden="true">
      <div className="landing-phone-screen">
        <p className="eyebrow">Misión del día · Bloque 2</p>
        <p className="landing-phone-title">Sesión 4 de 6</p>
        <div className="landing-rings">
          <svg viewBox="0 0 120 120" role="presentation">
            <circle cx="60" cy="60" r="52" className="ring-track" />
            <circle cx="60" cy="60" r="52" className="ring ring-cycle" style={{ strokeDasharray: 326 }} />
            <circle cx="60" cy="60" r="40" className="ring-track" />
            <circle cx="60" cy="60" r="40" className="ring ring-week" style={{ strokeDasharray: 251 }} />
            <circle cx="60" cy="60" r="28" className="ring-track" />
            <circle cx="60" cy="60" r="28" className="ring ring-level" style={{ strokeDasharray: 176 }} />
          </svg>
          <div className="landing-rings-legend">
            <span>Ciclo</span>
            <span>Semana</span>
            <span>Nivel</span>
          </div>
        </div>
        <div className="landing-phone-row">
          <span>Sentadilla · 2×10</span>
          <b className="num">67,5 kg</b>
        </div>
        <div className="landing-phone-row">
          <span>Press banca · 2×10</span>
          <b className="num">52,5 kg</b>
        </div>
        <div className="landing-phone-row done">
          <span>Remo · 2×10</span>
          <b className="num">Hecha</b>
        </div>
        <div className="landing-phone-cta">Completar sesión · +120 XP</div>
      </div>
      <span className="landing-chip chip-a">15 · 10 · 5</span>
      <span className="landing-chip chip-b">Gratis</span>
    </div>
  );
}

export function Landing() {
  return (
    <main className="landing">
      <header className="landing-nav">
        <span className="landing-brand">
          <i aria-hidden="true" />
          HST Quest
        </span>
        <nav aria-label="Secciones de la landing">
          <a href="#como">Cómo funciona</a>
          <a href="/metodo-hst">El método HST</a>
          <a href="#planes">Gratis y Plus</a>
        </nav>
        <Link className="landing-nav-cta" to="/login" state={{ entrar: true }}>
          Entrar
        </Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="eyebrow">Método HST de Bryan Haycock</p>
          <h1>
            HST sin
            <br />
            la <em>libreta</em>.
          </h1>
          <p className="landing-pitch">
            Tus kilos calculados, tu ciclo en el bolsillo y nada más que abrir y
            entrenar. Sin hojas de papel, sin apuntes y sin aplicaciones
            engorrosas que piden más tiempo que la propia sesión.
          </p>
          <p className="landing-free">
            <strong>Gratis para entrenar.</strong> El método completo, sin tarjeta
            y sin letra pequeña.
          </p>
          <div className="landing-actions">
            <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
              Entrar a entrenar
            </Link>
            <a className="btn ghost landing-cta-ghost" href="#como">
              Ver cómo funciona
            </a>
          </div>
          <ul className="landing-strip">
            <li>3 sesiones por semana</li>
            <li>Bloques 15 · 10 · 5</li>
            <li>Regeneración respetada</li>
          </ul>
        </div>
        <Telefono />
      </section>

      <section className="landing-section" id="como">
        <p className="eyebrow">Cómo funciona</p>
        <h2>Abres, miras los kilos y entrenas.</h2>
        <div className="landing-blocks">
          {BLOQUES.map((b) => (
            <article key={b.n} className="glass landing-block">
              <span className="landing-block-n num">{b.n}</span>
              <h3>{b.titulo}</h3>
              <p>{b.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-compare">
        <p className="eyebrow">Libreta contra app</p>
        <h2>La libreta no calcula. Esto sí.</h2>
        <div className="landing-compare-grid">
          <article className="landing-compare-col notebook">
            <h3>La libreta</h3>
            <ul>
              {LIBRETA.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
          <article className="glass landing-compare-col app">
            <h3>HST Quest</h3>
            <ul>
              {APP.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="landing-section" id="planes">
        <p className="eyebrow">Planes</p>
        <h2>Entrenar es gratis. Plus guarda tu historia.</h2>
        <div className="landing-plans">
          <article className="glass landing-plan featured">
            <span className="landing-plan-tag">Para entrenar</span>
            <h3>Gratis</h3>
            <p className="landing-price num">
              0 €<span> para siempre</span>
            </p>
            <ul>
              <li>Método HST completo: 15/10/5, negativas y regeneración</li>
              <li>Kilos calculados sesión a sesión</li>
              <li>Misiones, XP, niveles y las doce medallas</li>
              <li>Apple Health en iPhone y la misma cuenta en web</li>
            </ul>
            <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
              Entrar a entrenar
            </Link>
          </article>
          <article className="glass landing-plan">
            <span className="landing-plan-tag plus">Cuando quieras más</span>
            <h3>Plus</h3>
            <p className="landing-price num">
              5,99 €<span>/mes</span>
            </p>
            <p className="small">o 39,99 €/año</p>
            <ul>
              <li>Archivo de ciclos anteriores y comparativa</li>
              <li>Foto Lab y estadísticas históricas</li>
              <li>Planificador, recordatorios y widget</li>
            </ul>
            <p className="small">
              Existe para quien termina un ciclo y quiere conservar su historia.
              Sin empujar: el entrenamiento sigue gratis.
            </p>
          </article>
        </div>
      </section>

      <section className="landing-final">
        <h2>Tu próximo ciclo empieza sin libreta.</h2>
        <Link className="btn landing-cta" to="/login" state={{ entrar: true }}>
          Entrar a entrenar
        </Link>
      </section>

      <footer className="landing-footer">
        <span>HST Quest · Método HST de Bryan Haycock</span>
        <a href="/metodo-hst">Qué es el método HST</a>
        <Link to="/login" state={{ entrar: true }}>Entrar a la app</Link>
      </footer>
    </main>
  );
}

/**
 * Puerta de la raíz, flujo exacto: la primera página es la landing;
 * el login va después de pulsar «Entrar a entrenar»; con sesión la
 * persona se mantiene en la app (directo a su misión) y al salir
 * vuelve a la landing. Sin sesión la landing se pinta al instante,
 * sin esperar a la configuración: es la primera vista. Solo quien
 * ya tenía sesión en este navegador (pista local) ve la carga un
 * instante, para no enseñarle la landing antes de su misión.
 */
export const HomeGate = observer(function HomeGate() {
  const { auth } = useStores();
  if (auth.user) return <Navigate to="/mision" replace />;
  if (auth.loading && auth.hadSession) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>Cargando tu aventura…</h1>
      </div>
    );
  }
  return <Landing />;
});

/**
 * Ruta desconocida (o /index.html): nunca al login. Sin sesión, a la
 * landing; con sesión, la raíz ya manda a la misión.
 */
export function FallbackGate() {
  return <Navigate to="/" replace />;
}
