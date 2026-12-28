import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toasts";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { ApiClientError } from "../services/api";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useStores } from "../stores/context";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (r: { credential: string }) => void;
            ux_mode?: "popup" | "redirect";
            use_fedcm_for_button?: boolean;
            itp_support?: boolean;
            auto_select?: boolean;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
        };
      };
    };
  }
}

/**
 * Página de login. Con GOOGLE_CLIENT_ID configurado muestra el botón real
 * de Google Identity Services; sin él, un modo demo claramente etiquetado
 * (nunca se presenta como Google). La sesión vive en AuthStore; el nombre
 * demo se recuerda en localStorage (useLocalStorage) para no reescribirlo.
 */
export const Login = observer(function Login() {
  const { auth, quest } = useStores();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const config = auth.config;
  const [name, setName] = useLocalStorage<string>("hst-quest:demo-name", "");
  const [busy, setBusy] = useState(false);
  const googleBtn = useRef<HTMLDivElement>(null);

  const afterLogin = async () => {
    try {
      await quest.load();
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : "No se pudo cargar tu progreso");
    }
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from && from !== "/login" ? from : "/mapa", { replace: true });
  };

  /*
   * Botón oficial de Google Identity Services. Ojo con el orden de
   * arranque: AuthStore guarda la configuración antes de terminar de
   * cargar la sesión, y mientras `auth.loading` la página muestra la
   * pantalla de carga (el div del botón aún no existe). El efecto debe
   * depender también de `auth.loading` para correr cuando el div ya
   * está en el DOM; si solo depende del Client ID, corre demasiado
   * pronto, sale sin hacer nada y el botón nunca se pinta.
   */
  useEffect(() => {
    if (!config?.googleClientId || auth.loading || !googleBtn.current) return;
    const clientId = config.googleClientId;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google || !googleBtn.current) return;
      /*
       * Escritorio (27 dic 2026): en el móvil el login funcionaba y en
       * el ordenador pulsar «Continuar con Google» no abría el selector
       * de cuenta. Con la configuración por defecto el botón depende de
       * un popup de accounts.google.com, que en escritorio puede quedar
       * bloqueado en silencio (bloqueador de popups, cookies de terceros
       * o extensiones). Con `use_fedcm_for_button` Chrome de escritorio
       * muestra el selector de cuentas del propio navegador (FedCM),
       * sin popup que bloquear; donde FedCM no existe (Safari, Firefox)
       * GIS cae al popup de siempre, e `itp_support` mejora ese flujo en
       * navegadores con ITP. Si aun así falla, `error_callback` avisa
       * con un toast en vez de dejar el clic en silencio.
       */
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        use_fedcm_for_button: true,
        itp_support: true,
        auto_select: false,
        error_callback: () => {
          toast(
            "err",
            "Google no pudo abrir el selector de cuenta. Permite las ventanas emergentes para este sitio y vuelve a intentarlo."
          );
        },
        callback: async ({ credential }) => {
          setBusy(true);
          try {
            const user = await auth.loginGoogle(credential);
            toast("ok", `Bienvenido, ${user.name}. Tu aventura te espera.`);
            await afterLogin();
          } catch (e) {
            toast("err", e instanceof ApiClientError ? e.message : "No se pudo entrar con Google");
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtn.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtn.current, {
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "continue_with",
        locale: "es",
        width: 320,
      });
    };
    if (window.google) {
      render();
    } else {
      let script = document.getElementById("google-gsi-client") as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = "google-gsi-client";
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
      script.addEventListener("error", () =>
        toast("err", "No se pudo cargar el botón de Google. Revisa tu conexión.")
      );
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.googleClientId, auth.loading]);

  const demo = async () => {
    if (!name.trim()) {
      toast("err", "Escribe un nombre para entrar en modo demo.");
      return;
    }
    setBusy(true);
    try {
      const user = await auth.loginDemo(name.trim());
      toast("ok", `Dentro, ${user.name} (modo demo).`);
      await afterLogin();
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : "No se pudo entrar");
    } finally {
      setBusy(false);
    }
  };

  if (auth.loading || !config) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>Cargando tu aventura…</h1>
      </div>
    );
  }
  if (auth.user) return <Navigate to="/mapa" replace />;
  /*
   * Flujo exacto: la primera página es la landing y el login va
   * después de pulsar «Entrar a entrenar». Llegar a /login sin esa
   * intención (historial del navegador, pestaña restaurada, enlace
   * viejo) devuelve a la landing; solo entra quien pulsó el botón
   * o quien venía de una ruta protegida con destino guardado.
   */
  const intent = location.state as { entrar?: boolean; from?: string } | null;
  if (!intent?.entrar && !intent?.from) return <Navigate to="/" replace />;

  return (
    <div className="fade-in login-wrap">
      <p className="eyebrow">01 · Método HST de Bryan Haycock</p>
      <h1>
        Tu ciclo,
        <br />
        como aventura.
      </h1>
      <p>
        Full-body tres veces por semana. Bloques de dos semanas que suben la escalera del 70% al 100%
        hasta el jefe RM, y una fase de regeneración que casi nadie respeta. Aquí sí.
      </p>
      <section className="glass card">
        <div className="stack">
          <div>
            <h3 style={{ margin: "0 0 4px" }}>Entra en tu cuenta</h3>
            <p className="small" style={{ margin: 0 }}>
              Tu progreso se guarda en el servidor, asociado a tu cuenta.
            </p>
          </div>
          {config.googleClientId ? (
            <div className="g-btn" ref={googleBtn} aria-label="Continuar con Google" />
          ) : (
            <p className="small" style={{ margin: 0 }}>
              El acceso con Google se activará en cuanto se configure el Client ID en el servidor.
            </p>
          )}
          {config.demoEnabled && (
            <>
              <div>
                <span className="demo-tag">Modo demo</span>
                <p className="small" style={{ margin: "8px 0 0" }}>
                  Sin Google todavía: entra con un nombre para probar la app completa. Mismo nombre,
                  misma cuenta demo y mismo progreso.
                </p>
              </div>
              <input
                type="text"
                value={name}
                placeholder="Tu nombre"
                aria-label="Nombre para el modo demo"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && demo()}
              />
              <button type="button" className="btn" disabled={busy} onClick={demo}>
                {busy ? "Entrando…" : "Entrar en modo demo"}
              </button>
            </>
          )}
        </div>
      </section>
      <p className="tiny" style={{ textAlign: "center" }}>
        Página securizada: sin sesión no se accede a la aventura ni a tus datos.
      </p>
    </div>
  );
});
