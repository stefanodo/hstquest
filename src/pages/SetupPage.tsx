import { observer } from "mobx-react-lite";
import { useState } from "react";
import { DraftForm, type Draft } from "../components/DraftForm";
import { uid } from "../components/ExerciseEditor";
import { IconMision } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { firstSessionPercent, localDateKey, normalizeExercises, type ExerciseDraft } from "../lib/hst";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";

/*
 * Ejemplo y primer ejercicio: los nombres se crean en el idioma
 * activo y desde ahí son datos del usuario, no se retraducen.
 */
const exampleExercises = (names: {
  squat: string;
  benchPress: string;
  barbellRow: string;
  overheadPress: string;
  deadlift: string;
  bicepsCurl: string;
}): ExerciseDraft[] => [
  { name: names.squat, group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 },
  { name: names.benchPress, group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
  { name: names.barbellRow, group: "upper", sets: 2, rm15: 35, rm10: 45, rm5: 55 },
  { name: names.overheadPress, group: "upper", sets: 2, rm15: 25, rm10: 32.5, rm5: 40 },
  { name: names.deadlift, group: "lower", sets: 1, rm15: 70, rm10: 90, rm5: 110 },
  { name: names.bicepsCurl, group: "upper", sets: 1, rm15: 15, rm10: 20, rm5: 25 },
];

const blankDraft = (name: string, firstExercise: string): Draft => ({
  name,
  variant: "full",
  negatives: false,
  decond: 12,
  boostPercent: 10,
  exercises: [{ id: uid(), name: firstExercise, group: "lower", sets: 2, rm15: "", rm10: "", rm5: "" }],
});

/**
 * Configuración inicial: se muestra en cualquier ruta protegida cuando
 * la cuenta aún no tiene quest. Al crearla, el layout pasa a las rutas.
 */
export const SetupPage = observer(function SetupPage() {
  const { t } = useTranslation("app");
  const { auth, quest, ui } = useStores();
  const toast = useToast();
  const user = auth.user!;
  const [draft, setDraft] = useState<Draft | null>(null);
  const d = draft ?? blankDraft(user.name, t("exerciseEditor.presets.squat"));

  return (
    <div className="fade-in">
      <p className="eyebrow">{t("setup.eyebrow")}</p>
      <h1>{t("setup.title")}</h1>
      <p>{t("setup.intro")}</p>
      <DraftForm draft={d} setDraft={setDraft} weightUnit={ui.weightUnit} setWeightUnit={ui.setWeightUnit} />
      <div className="stack" style={{ marginTop: 18 }}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const ex = normalizeExercises(d.exercises, uid, d.boostPercent);
            if (!ex.length) return toast("err", t("setup.addExerciseError", { unit: ui.weightUnit }));
            quest.apply(
              {
                profile: { name: d.name.trim() || t("setup.defaultHeroName"), variant: d.variant, negatives: d.negatives, decond: d.decond, cycle: 1, boostPercent: d.boostPercent, cycleStartDate: localDateKey(new Date()) },
                exercises: ex,
                progress: { current: 0, completed: {}, checks: {} },
                xp: 0,
                weightLogs: [],
                phase: "training",
                regenStart: null,
                theme: "auto",
                weightUnit: ui.weightUnit,
                createdAt: new Date().toISOString(),
                medals: {},
                stats: { tonnageKg: 0 },
              },
              t("setup.adventureCreated", { percent: firstSessionPercent(d.boostPercent) })
            );
            setDraft(null);
          }}
        >
          <IconMision /> {t("setup.startAdventure")}
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            setDraft({
              ...d,
              name: d.name || t("setup.defaultHeroName"),
              exercises: exampleExercises({
                squat: t("exerciseEditor.presets.squat"),
                benchPress: t("exerciseEditor.presets.benchPress"),
                barbellRow: t("exerciseEditor.presets.barbellRow"),
                overheadPress: t("exerciseEditor.presets.overheadPress"),
                deadlift: t("exerciseEditor.presets.deadlift"),
                bicepsCurl: t("exerciseEditor.presets.bicepsCurl"),
              }).map((e) => ({ id: uid(), ...e })),
            });
            toast("info", t("setup.exampleLoaded"));
          }}
        >
          {t("setup.tryExample")}
        </button>
        <p className="tiny" style={{ textAlign: "center" }}>
          {user.provider === "demo" ? t("setup.progressSavedDemo") : t("setup.progressSavedGoogle")}
        </p>
      </div>
    </div>
  );
});
export default SetupPage;
