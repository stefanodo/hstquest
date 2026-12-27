import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toasts";
import type { AuthConfig, User } from "../lib/types";
import { api, ApiClientError } from "../services/api";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (r: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
        };
      };
    };
  }
}

/**
 * Página de login. Con GOOGLE_CLIENT_ID configurado muestra el botón real
 * de Google Identity Services; sin él, un modo demo claramente etiquetado
 * (nunca se presenta como Google).
 */
export function Login({ config, onLogin }: { config: AuthConfig; onLogin: (u: User) => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const googleBtn = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!config.googleClientId || !googleBtn.current) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      if (!window.google || !googleBtn.current) return;
      window.google.accounts.id.initialize({
        client_id: config.googleClientId!,
        callback: async ({ credential }) => {
          setBusy(true);
          try {
            const { user } = await api.loginGoogle(credential);
            toast("ok", `Bienvenido, ${user.name}. Tu aventura te espera.`);
            onLogin(user);
          } catch (e) {
            toast("err", e instanceof ApiClientError ? e.message : "No se pudo entrar con Google");
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtn.current, {
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "continue_with",
        locale: "es",
        width: 320,
      });
    };
    script.onerror = () => toast("err", "No se pudo cargar el botón de Google. Revisa tu conexión.");
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.googleClientId]);

  const demo = async () => {
    if (!name.trim()) {
      toast("err", "Escribe un nombre para entrar en modo demo.");
      return;
    }
    setBusy(true);
    try {
      const { user } = await api.loginDemo(name.trim());
      toast("ok", `Dentro, ${user.name} (modo demo).`);
      onLogin(user);
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : "No se pudo entrar");
    } finally {
      setBusy(false);
    }
  };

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
}
