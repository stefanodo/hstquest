import { observer } from "mobx-react-lite";
import { useState } from "react";
import { DraftForm, type Draft } from "../components/DraftForm";
import { uid } from "../components/ExerciseEditor";
import { IconMision } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { normalizeExercises, type ExerciseDraft } from "../lib/hst";
import { useStores } from "../stores/context";

const EXAMPLE: ExerciseDraft[] = [
  { name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 },
  { name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
  { name: "Remo con barra", group: "upper", sets: 2, rm15: 35, rm10: 45, rm5: 55 },
  { name: "Press militar", group: "upper", sets: 2, rm15: 25, rm10: 32.5, rm5: 40 },
  { name: "Peso muerto", group: "lower", sets: 1, rm15: 70, rm10: 90, rm5: 110 },
  { name: "Curl de bíceps", group: "upper", sets: 1, rm15: 15, rm10: 20, rm5: 25 },
];

const blankDraft = (name: string): Draft => ({
  name,
  variant: "full",
  negatives: false,
  decond: 12,
  exercises: [{ id: uid(), name: "Sentadilla", group: "lower", sets: 2, rm15: "", rm10: "", rm5: "" }],
});

/**
 * Configuración inicial: se muestra en cualquier ruta protegida cuando
 * la cuenta aún no tiene quest. Al crearla, el layout pasa a las rutas.
 */
export const SetupPage = observer(function SetupPage() {
  const { auth, quest } = useStores();
  const toast = useToast();
  const user = auth.user!;
  const [draft, setDraft] = useState<Draft | null>(null);
  const d = draft ?? blankDraft(user.name);

  return (
    <div className="fade-in">
      <p className="eyebrow">02 · Tu héroe y tu ciclo</p>
      <h1>Prepara la aventura.</h1>
      <p>Configura tus ejercicios con sus máximos 15RM, 10RM y 5RM. La app calcula los kilos de cada sesión.</p>
      <DraftForm draft={d} setDraft={setDraft} />
      <div className="stack" style={{ marginTop: 18 }}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const ex = normalizeExercises(d.exercises, uid);
            if (!ex.length) return toast("err", "Añade al menos un ejercicio con sus máximos 15RM, 10RM y 5RM en kg.");
            quest.apply(
              {
                profile: { name: d.name.trim() || "Héroe", variant: d.variant, negatives: d.negatives, decond: d.decond, cycle: 1 },
                exercises: ex,
                progress: { current: 0, completed: {}, checks: {} },
                xp: 0,
                weightLogs: [],
                phase: "training",
                regenStart: null,
                theme: "auto",
                createdAt: new Date().toISOString(),
                medals: {},
                stats: { tonnageKg: 0 },
              },
              "Aventura creada. Primera misión: sesión 1 al 70%."
            );
            setDraft(null);
          }}
        >
          <IconMision /> Empezar la aventura
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            setDraft({ ...d, name: d.name || "Héroe", exercises: EXAMPLE.map((e) => ({ id: uid(), ...e })) });
            toast("info", "Ejemplo cargado. Ajusta los kilos a tus máximos y empieza.");
          }}
        >
          Probar primero con el ejemplo
        </button>
        <p className="tiny" style={{ textAlign: "center" }}>
          Tu progreso se guarda en el servidor, en tu cuenta{user.provider === "demo" ? " demo" : " de Google"}.
        </p>
      </div>
    </div>
  );
});
export default SetupPage;
