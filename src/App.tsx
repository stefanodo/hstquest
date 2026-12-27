import { useCallback, useEffect, useRef, useState } from "react";
import { ToastProvider, useToast } from "./components/Toasts";
import type { AuthConfig, QuestState, User } from "./lib/types";
import { Login } from "./pages/Login";
import { Quest } from "./pages/Quest";
import { api, ApiClientError } from "./services/api";

/**
 * Raíz securizada: sin sesión se muestra el login y nada más.
 * Con sesión, el estado de la quest se carga del backend y cada cambio
 * se sincroniza (PUT /api/state) con aviso flotante si algo falla.
 */
function Shell() {
  const toast = useToast();
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<QuestState | null>(null);
  const [loading, setLoading] = useState(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadState = useCallback(async () => {
    const { state } = await api.getState();
    setState(state);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setConfig(await api.authConfig());
        const { user } = await api.me();
        setUser(user);
        await loadState();
      } catch (e) {
        if (!(e instanceof ApiClientError && e.status === 401)) {
          toast("err", e instanceof ApiClientError ? e.message : "No se pudo contactar con el servidor");
        }
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = state?.theme;
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }, [state?.theme]);

  const handleState = useCallback(
    (next: QuestState, toastMsg?: string) => {
      setState(next);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        try {
          await api.saveState(next);
          if (toastMsg) toast("ok", toastMsg);
        } catch (e) {
          if (e instanceof ApiClientError && e.status === 401) {
            setUser(null);
            toast("err", "Tu sesión ha caducado. Entra otra vez.");
          } else {
            toast("err", e instanceof ApiClientError ? e.message : "No se pudo guardar en el servidor");
          }
        }
      }, 350);
    },
    [toast]
  );

  const handleLogin = async (u: User) => {
    setUser(u);
    try {
      await loadState();
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : "No se pudo cargar tu progreso");
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      toast("info", "Sesión cerrada. Tu progreso queda guardado en tu cuenta.");
    } catch {
      /* cerrar en local igualmente */
    }
    setUser(null);
    setState(null);
  };

  const handleReset = async () => {
    try {
      await api.deleteState();
      setState(null);
      toast("ok", "Quest reiniciada. A configurar de nuevo.");
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : "No se pudo reiniciar");
    }
  };

  return (
    <>
      <div className="ambient" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div id="app">
        {loading || !config ? (
          <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
            <p className="eyebrow">HST Quest</p>
            <h1>Cargando tu aventura…</h1>
          </div>
        ) : !user ? (
          <Login config={config} onLogin={handleLogin} />
        ) : (
          <Quest user={user} state={state} onState={handleState} onReset={handleReset} onLogout={handleLogout} />
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
