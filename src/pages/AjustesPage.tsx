import * as Dialog from "@radix-ui/react-dialog";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useNavigate } from "react-router";
import { DraftForm, type Draft } from "../components/DraftForm";
import { AvatarImage } from "../components/HeroAvatar";
import { uid } from "../components/ExerciseEditor";
import { IconCheck } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { localDateKey, normalizeExercises, orderedExercises } from "../lib/hst";
import { ShareRoutineCard } from "../components/ShareRoutine";
import { APP_VERSION } from "../lib/version";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "../lib/support";
import { useTranslation } from "react-i18next";
import "../i18n";
import { LanguageSelector } from "../components/LanguageSelector";
import { useStores } from "../stores/context";

/** Página Ajustes (/ajustes): cuenta, ciclo, ejercicios y apariencia. */
export const AjustesPage = observer(function AjustesPage() {
  const { t } = useTranslation("app");
  const { t: tc } = useTranslation("common");
  const root = useStores();
  const { auth, quest, ui } = root;
  const toast = useToast();
  const navigate = useNavigate();
  const user = auth.user!;
  const state = quest.state!;
  /* Borrador del formulario: estado local efímero (useState). */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [resetting, setResetting] = useState<"soft" | "hard" | null>(null);
  /* Supresión de cuenta: diálogo con input de confirmación; el
     usuario tiene que introducir BORRAR CUENTA en mayúsculas
     (DELETE ACCOUNT en inglés) y se valida tal cual, sin
     normalizar, para que nunca sea un toque accidental. */
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteWord, setDeleteWord] = useState("");
  const [deleting, setDeleting] = useState(false);

  const onSoftReset = async () => {
    setResetting("soft");
    try {
      await root.softResetQuest();
      setDraft(null);
      toast("ok", t("ajustes.softResetDone"));
      navigate("/mapa");
      window.scrollTo(0, 0);
    } catch (e) {
      toast("err", e instanceof Error ? e.message : t("ajustes.softResetError"));
    } finally {
      setResetting(null);
    }
  };
  const onHardReset = async () => {
    setResetting("hard");
    try {
      await root.hardResetQuest();
      setDraft(null);
      toast("ok", t("ajustes.hardResetDone"));
    } catch (e) {
      toast("err", e instanceof Error ? e.message : t("ajustes.hardResetError"));
    } finally {
      setResetting(null);
    }
  };
  const onDeleteAccount = async () => {
    setDeleting(true);
    try {
      await root.deleteAccount();
      toast("ok", t("ajustes.deleteDone"));
      navigate("/", { replace: true });
      window.scrollTo(0, 0);
    } catch (e) {
      toast("err", e instanceof Error ? e.message : t("ajustes.deleteError"));
      setDeleting(false);
    }
  };
  const onLogout = async () => {
    await root.logout();
    toast("info", t("ajustes.logoutDone"));
  };
  const onState = (s: typeof state, toastMsg?: string) => quest.apply(s, toastMsg);

  /* Al cerrar sesión, MobX puede repintar esta página con usuario nulo
     antes de volver a la landing: no reventar en ese instante. */
  if (!user || !state) return null;

  const ajustesDraft: Draft =
    draft ?? {
      name: state.profile.name,
      variant: state.profile.variant,
      negatives: state.profile.negatives,
      decond: state.profile.decond,
      boostPercent: state.profile.boostPercent ?? 0,
      exercises: orderedExercises(state.exercises).map((e) => ({ ...e })),
    };

  return (

      <>
        <p className="eyebrow">{tc("nav.ajustes")}</p>
        <h1>{t("ajustes.title")}</h1>
        <section className="glass card">
          <div className="account-row">
            <AvatarImage name={user.name} size={44} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{user.name}</b>
              <p className="small" style={{ margin: 0 }}>
                {user.provider === "google" ? user.email ?? t("ajustes.googleAccount") : t("ajustes.demoAccount")}
              </p>
            </div>
            <button type="button" className="chip" onClick={onLogout}>{t("ajustes.logout")}</button>
          </div>
          {user.provider === "demo" && auth.config?.googleClientId && (
            <div className="stack" style={{ marginTop: 14 }}>
              <p className="small" style={{ margin: 0 }}>
                {t("ajustes.demoLegacyHelp")}
              </p>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  await onLogout();
                  navigate("/login", { replace: true, state: { entrar: true } });
                }}
              >
                {t("ajustes.logoutAndGoogle")}
              </button>
            </div>
          )}
        </section>
        <DraftForm
          draft={ajustesDraft}
          setDraft={setDraft}
          theme={state.theme}
          setTheme={(t) => { ui.setTheme(t); quest.setTheme(t); }}
          weightUnit={state.weightUnit ?? ui.weightUnit}
          setWeightUnit={(u) => { ui.setWeightUnit(u); quest.setWeightUnit(u); }}
        />
        <div style={{ marginTop: 16 }}>
          <ShareRoutineCard />
        </div>
        <section className="glass card" style={{ marginTop: 16 }}>
          <h3>{tc("language.label")}</h3>
          <LanguageSelector />
        </section>
        <div className="stack" style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const ex = normalizeExercises(ajustesDraft.exercises, uid, ajustesDraft.boostPercent);
              if (!ex.length) return toast("err", t("ajustes.keepExerciseError"));
              const structureChanged =
                ajustesDraft.variant !== state.profile.variant || ajustesDraft.negatives !== state.profile.negatives || ajustesDraft.boostPercent !== (state.profile.boostPercent ?? 0);
              onState(
                {
                  ...state,
                  profile: {
                    ...state.profile,
                    name: ajustesDraft.name.trim() || state.profile.name,
                    variant: ajustesDraft.variant,
                    negatives: ajustesDraft.negatives,
                    decond: ajustesDraft.decond,
                    boostPercent: ajustesDraft.boostPercent,
                    // Cambiar la estructura reinicia el ciclo:
                    // su calendario empieza hoy en fecha local.
                    ...(structureChanged ? { cycleStartDate: localDateKey(new Date()) } : {}),
                  },
                  exercises: ex,
                  ...(structureChanged
                    ? { progress: { current: 0, completed: {}, checks: {} }, phase: "training" as const, regenStart: null }
                    : {}),
                },
                structureChanged ? t("ajustes.savedStructureChanged") : t("ajustes.saved")
              );
              setDraft(null);
              navigate("/mapa");
              window.scrollTo(0, 0);
            }}
          >
            <IconCheck size={20} /> {t("ajustes.saveChanges")}
          </button>
          <section className="glass card" style={{ margin: 0 }}>
            <h3>{t("ajustes.resetTitle")}</h3>
            <div className="stack">
              <div>
                <p className="small" style={{ marginTop: 0 }}>
                  <b>{t("ajustes.softResetHeading")}</b> {t("ajustes.softResetHelp")}
                </p>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={resetting !== null}
                  onClick={() => {
                    if (
                      confirm(t("ajustes.softResetConfirm"))
                    )
                      onSoftReset();
                  }}
                >
                  {resetting === "soft" ? t("ajustes.resetting") : t("ajustes.softResetButton")}
                </button>
              </div>
              <div>
                <p className="small" style={{ marginTop: 0 }}>
                  <b>{t("ajustes.hardResetHeading")}</b> {t("ajustes.hardResetHelp")}
                </p>
                <button
                  type="button"
                  className="btn danger"
                  disabled={resetting !== null}
                  onClick={() => {
                    if (
                      confirm(t("ajustes.hardResetConfirm"))
                    )
                      onHardReset();
                  }}
                >
                  {resetting === "hard" ? t("ajustes.resetting") : t("ajustes.hardResetButton")}
                </button>
              </div>
              <div>
                <p className="small" style={{ marginTop: 0 }}>
                  <b>{t("ajustes.deleteTitle")}.</b> {t("ajustes.deleteHelp")}
                </p>
                <button
                  type="button"
                  className="btn danger"
                  disabled={resetting !== null}
                  onClick={() => setConfirmingDelete(true)}
                >
                  {t("ajustes.deleteButton")}
                </button>
              </div>
            </div>
          </section>
          <Dialog.Root
            open={confirmingDelete}
            onOpenChange={(open) => {
              if (!deleting) {
                setConfirmingDelete(open);
                if (!open) setDeleteWord("");
              }
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="sheet-back" />
              <Dialog.Content className="glass delete-account-dialog" aria-describedby={undefined}>
                <Dialog.Title asChild>
                  <h3 style={{ marginTop: 0 }}>{t("ajustes.deleteTitle")}</h3>
                </Dialog.Title>
                <p className="small">{t("ajustes.deleteDialogText")}</p>
                {auth.config?.emailConfirmation && (
                  <p className="small">{t("ajustes.deleteEmailNote")}</p>
                )}
                <div className="stack">
                  <label className="small" htmlFor="delete-account-word">
                    {t("ajustes.deleteTypeLabel")}
                  </label>
                  <input
                    id="delete-account-word"
                    type="text"
                    value={deleteWord}
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder={t("ajustes.deleteKeyword")}
                    onChange={(e) => setDeleteWord(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn danger"
                    disabled={
                      deleting ||
                      deleteWord.trim() !== t("ajustes.deleteKeyword")
                    }
                    onClick={onDeleteAccount}
                  >
                    {deleting ? t("ajustes.deleting") : t("ajustes.deleteConfirmButton")}
                  </button>
                  <Dialog.Close asChild>
                    <button type="button" className="btn ghost" disabled={deleting}>
                      {t("ajustes.deleteCancel")}
                    </button>
                  </Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <p className="tiny" style={{ textAlign: "center" }}>
            {t("ajustes.footer", { version: APP_VERSION })}
          </p>
          <p className="tiny" style={{ textAlign: "center" }}>
            {t("ajustes.support")}:{" "}
            <a className="support-link" href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
          </p>
        </div>
      </>
    );
});
export default AjustesPage;
