import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toasts";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { ApiClientError } from "../services/api";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (r: { credential: string }) => void;
            /* Solo popup, también en iOS: el modo redirect se probó
               en develop (29 dic 2026) y se revirtió entero. */
            ux_mode?: "popup";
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
  const { t, i18n } = useTranslation("app");
  const { t: tc } = useTranslation("common");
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
      toast("err", e instanceof ApiClientError ? e.message : t("login.loadProgressError"));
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
          toast("err", t("login.googlePopupError"));
        },
        callback: async ({ credential }) => {
          setBusy(true);
          try {
            const user = await auth.loginGoogle(credential);
            toast("ok", t("login.welcome", { name: user.name }));
            await afterLogin();
          } catch (e) {
            toast("err", e instanceof ApiClientError ? e.message : t("login.googleLoginError"));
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
        locale: i18n.language?.startsWith("en") ? "en" : "es",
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
        toast("err", t("login.googleButtonLoadError"))
      );
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.googleClientId, auth.loading, i18n.language]);

  const demo = async () => {
    if (!name.trim()) {
      toast("err", t("login.demoNameRequired"));
      return;
    }
    setBusy(true);
    try {
      const user = await auth.loginDemo(name.trim());
      toast("ok", t("login.demoWelcome", { name: user.name }));
      await afterLogin();
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : t("login.loginError"));
    } finally {
      setBusy(false);
    }
  };

  if (auth.loading || !config) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">HST Quest</p>
        <h1>{tc("loading.adventure")}</h1>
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
      <p className="eyebrow">{t("login.eyebrow")}</p>
      <h1>
        {t("login.titleLine1")}
        <br />
        {t("login.titleLine2")}
      </h1>
      <p>{t("login.pitch")}</p>
      <section className="glass card">
        <div className="stack">
          <div>
            <h3 style={{ margin: "0 0 4px" }}>{t("login.accountTitle")}</h3>
            <p className="small" style={{ margin: 0 }}>
              {t("login.accountSubtitle")}
            </p>
          </div>
          {config.googleClientId ? (
            <div className="g-btn" ref={googleBtn} aria-label={t("login.googleAria")} />
          ) : (
            <p className="small" style={{ margin: 0 }}>
              {t("login.googleNotConfigured")}
            </p>
          )}
          {config.demoEnabled && (
            <>
              <div>
                <span className="demo-tag">{t("login.demoTag")}</span>
                <p className="small" style={{ margin: "8px 0 0" }}>
                  {t("login.demoHelp")}
                </p>
              </div>
              <input
                type="text"
                value={name}
                placeholder={t("login.namePlaceholder")}
                aria-label={t("login.demoNameAria")}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && demo()}
              />
              <button type="button" className="btn" disabled={busy} onClick={demo}>
                {busy ? t("login.entering") : t("login.enterDemo")}
              </button>
            </>
          )}
        </div>
      </section>
      <p className="tiny" style={{ textAlign: "center" }}>
        {t("login.securedNote")}
      </p>
    </div>
  );
});
