import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useNavigate } from "react-router";
import { DraftForm, type Draft } from "../components/DraftForm";
import { AvatarImage } from "../components/HeroAvatar";
import { uid } from "../components/ExerciseEditor";
import { IconCheck } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { normalizeExercises } from "../lib/hst";
import { PlusSettingsCard } from "../components/PlusPaywall";
import { APP_VERSION } from "../lib/version";
import { useStores } from "../stores/context";

/** Página Ajustes (/ajustes): cuenta, ciclo, ejercicios y apariencia. */
export const AjustesPage = observer(function AjustesPage() {
  const root = useStores();
  const { auth, quest, ui } = root;
  const toast = useToast();
  const navigate = useNavigate();
  const user = auth.user!;
  const state = quest.state!;
  /* Borrador del formulario: estado local efímero (useState). */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [resetting, setResetting] = useState<"soft" | "hard" | null>(null);

  const onSoftReset = async () => {
    setResetting("soft");
    try {
      await root.softResetQuest();
      setDraft(null);
      toast("ok", "Soft reset hecho: bloque 1 prístino, con tus ejercicios y máximos.");
      navigate("/mapa");
      window.scrollTo(0, 0);
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo hacer el soft reset");
    } finally {
      setResetting(null);
    }
  };
  const onHardReset = async () => {
    setResetting("hard");
    try {
      await root.hardResetQuest();
      setDraft(null);
      toast("ok", "Hard reset hecho. Día 0: a configurar de nuevo.");
    } catch (e) {
      toast("err", e instanceof Error ? e.message : "No se pudo hacer el hard reset");
    } finally {
      setResetting(null);
    }
  };
  const onLogout = async () => {
    await root.logout();
    toast("info", "Sesión cerrada. Tu progreso queda guardado en tu cuenta.");
  };
  const onState = (s: typeof state, toastMsg?: string) => quest.apply(s, toastMsg);

  /* Al cerrar sesión, MobX puede repintar esta página con usuario nulo
     antes de que el guard navegue a /login: no reventar en ese instante. */
  if (!user || !state) return null;

  const ajustesDraft: Draft =
    draft ?? {
      name: state.profile.name,
      variant: state.profile.variant,
      negatives: state.profile.negatives,
      decond: state.profile.decond,
      exercises: state.exercises.map((e) => ({ ...e })),
    };

  return (

      <>
        <p className="eyebrow">Ajustes</p>
        <h1>Tu ciclo</h1>
        <section className="glass card">
          <div className="account-row">
            <AvatarImage name={user.name} size={44} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{user.name}</b>
              <p className="small" style={{ margin: 0 }}>
                {user.provider === "google" ? user.email ?? "Cuenta de Google" : "Cuenta demo (sin Google)"}
              </p>
            </div>
            <button type="button" className="chip" onClick={onLogout}>Salir</button>
          </div>
          {user.provider === "demo" && auth.config?.googleClientId && !auth.config.demoEnabled && (
            <div className="stack" style={{ marginTop: 14 }}>
              <p className="small" style={{ margin: 0 }}>
                Estás dentro con una cuenta demo de antes de activar Google. Con la sesión demo
                guardada, la página de acceso te devuelve aquí y no llegas al botón de Google.
                Sal y entra con tu cuenta de Google; el progreso demo queda guardado en su cuenta.
              </p>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  await onLogout();
                  navigate("/login", { replace: true });
                }}
              >
                Salir y entrar con Google
              </button>
            </div>
          )}
        </section>
        <DraftForm
          draft={ajustesDraft}
          setDraft={setDraft}
          theme={state.theme}
          setTheme={(t) => { ui.setTheme(t); quest.setTheme(t); }}
        />
        <div className="stack" style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const ex = normalizeExercises(ajustesDraft.exercises, uid);
              if (!ex.length) return toast("err", "Deja al menos un ejercicio con sus máximos 15RM, 10RM y 5RM.");
              const structureChanged =
                ajustesDraft.variant !== state.profile.variant || ajustesDraft.negatives !== state.profile.negatives;
              onState(
                {
                  ...state,
                  profile: {
                    ...state.profile,
                    name: ajustesDraft.name.trim() || state.profile.name,
                    variant: ajustesDraft.variant,
                    negatives: ajustesDraft.negatives,
                    decond: ajustesDraft.decond,
                  },
                  exercises: ex,
                  ...(structureChanged
                    ? { progress: { current: 0, completed: {}, checks: {} }, phase: "training" as const, regenStart: null }
                    : {}),
                },
                structureChanged ? "Cambios guardados. La estructura del ciclo ha cambiado: progreso reiniciado." : "Cambios guardados en tu cuenta."
              );
              setDraft(null);
              navigate("/mapa");
              window.scrollTo(0, 0);
            }}
          >
            <IconCheck size={20} /> Guardar cambios
          </button>
          <PlusSettingsCard />
          <section className="glass card" style={{ margin: 0 }}>
            <h3>Reiniciar la aventura</h3>
            <div className="stack">
              <div>
                <p className="small" style={{ marginTop: 0 }}>
                  <b>Soft reset · volver al bloque 1.</b> Conserva tu héroe, la
                  configuración del ciclo, tus ejercicios con sus series y máximos,
                  la apariencia y tu foto de perfil. Borra sesiones y series
                  marcadas, XP, nivel, medallas, racha, peso corporal e historial
                  y las fotos de progreso. Empiezas el ciclo 1, sesión 1, prístino.
                  No hay vuelta atrás.
                </p>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={resetting !== null}
                  onClick={() => {
                    if (
                      confirm(
                        "¿Soft reset al bloque 1? Se conservan tu héroe, la configuración, tus ejercicios y máximos, la apariencia y tu foto de perfil. Se borran sesiones, XP, nivel, medallas, racha, peso e historial y fotos de progreso. No hay vuelta atrás."
                      )
                    )
                      onSoftReset();
                  }}
                >
                  {resetting === "soft" ? "Reiniciando…" : "Soft reset al bloque 1"}
                </button>
              </div>
              <div>
                <p className="small" style={{ marginTop: 0 }}>
                  <b>Hard reset · día 0.</b> Borra todo lo anterior y también tus
                  ejercicios, máximos y la configuración del ciclo: vuelves a la
                  configuración inicial, como el primer día. Tu cuenta y tu foto
                  de perfil se conservan. No hay vuelta atrás.
                </p>
                <button
                  type="button"
                  className="btn danger"
                  disabled={resetting !== null}
                  onClick={() => {
                    if (
                      confirm(
                        "¿Hard reset a día 0? Se borra todo: ejercicios, máximos, configuración, sesiones, XP, medallas, peso e historial y fotos de progreso. Volverás a la configuración inicial. Tu cuenta y tu foto de perfil se conservan. No hay vuelta atrás."
                      )
                    )
                      onHardReset();
                  }}
                >
                  {resetting === "hard" ? "Reiniciando…" : "Hard reset a día 0"}
                </button>
              </div>
            </div>
          </section>
          <p className="tiny" style={{ textAlign: "center" }}>
            HST Quest v{APP_VERSION} · Tu progreso vive en el servidor, asociado a tu cuenta. API documentada en /api/docs.
          </p>
        </div>
      </>
    );
});
export default AjustesPage;
