import { useTranslation } from "react-i18next";
import "../i18n";
import { fmt, inferredBoostRms, type ExerciseDraft, type Group } from "../lib/hst";
import { IconTrash } from "./Icons";

/*
 * Preajustes por clave: la etiqueta se traduce y el nombre que se
 * guarda al pulsarlos es el del idioma activo; desde ahí es un dato
 * del usuario y no se retraduce. PRESETS conserva los nombres en
 * español (compatibilidad y para reconocer ejercicios ya guardados
 * en español al filtrar los chips usados).
 */
export const PRESET_KEYS = [
  "squat",
  "benchPress",
  "deadlift",
  "barbellRow",
  "overheadPress",
  "pullUps",
  "bicepsCurl",
  "legPress",
  "parallelDips",
  "standingCalfRaises",
] as const;

export const PRESETS = [
  "Sentadilla", "Press banca", "Peso muerto", "Remo con barra", "Press militar",
  "Dominadas", "Curl de bíceps", "Prensa de piernas", "Fondos en paralelas", "Gemelos de pie",
];

export const uid = () => Math.random().toString(36).slice(2, 9);

export function Seg<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          className={String(v) === String(value) ? "on" : ""}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ExerciseEditor({
  exercises,
  onChange,
  boost = false,
}: {
  exercises: ExerciseDraft[];
  onChange: (ex: ExerciseDraft[]) => void;
  /** Boost Performance: solo 15RM editable; 10/5RM calculados. */
  boost?: boolean;
}) {
  const { t } = useTranslation("app");
  const update = (i: number, patch: Partial<ExerciseDraft>) =>
    onChange(exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const presets = PRESET_KEYS.map((key, i) => ({
    key,
    label: t(`exerciseEditor.presets.${key}`),
    spanish: PRESETS[i],
  }));
  const unused = presets.filter(
    (p) => !exercises.some((e) => e.name === p.label || e.name === p.spanish)
  );

  return (
    <>
      <div className="stack">
        {exercises.map((e, i) => (
          <section key={e.id ?? i} className="glass card" style={{ margin: 0 }}>
            <div className="stack">
              <div className="ex-head">
                <input
                  type="text"
                  value={e.name}
                  placeholder={t("exerciseEditor.placeholder")}
                  aria-label={t("exerciseEditor.nameAria")}
                  onChange={(ev) => update(i, { name: ev.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t("exerciseEditor.removeAria")}
                  onClick={() => onChange(exercises.filter((_, j) => j !== i))}
                >
                  <IconTrash />
                </button>
              </div>
              <Seg<Group>
                options={[["upper", t("exerciseEditor.groupUpper")], ["lower", t("exerciseEditor.groupLower")]]}
                value={e.group}
                onChange={(v) => update(i, { group: v })}
              />
              <Seg<number>
                options={[[1, t("exerciseEditor.sets1")], [2, t("exerciseEditor.sets2")], [3, t("exerciseEditor.sets3")]]}
                value={+e.sets}
                onChange={(v) => update(i, { sets: v })}
              />
              <div className="row">
                {(
                  [
                    ["rm15", "15RM kg"],
                    ["rm10", "10RM kg"],
                    ["rm5", "5RM kg"],
                  ] as const
                ).map(([field, label]) => {
                  const inferred = boost && field !== "rm15";
                  const value = inferred
                    ? +e.rm15 > 0
                      ? fmt(inferredBoostRms(+e.rm15)[field])
                      : ""
                    : e[field];
                  return (
                    <div key={field}>
                      <label className="f">{label}{inferred ? " · auto" : ""}</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={value}
                        placeholder="0"
                        readOnly={inferred}
                        aria-readonly={inferred || undefined}
                        onChange={(ev) => update(i, { [field]: ev.target.value.replace(",", ".") })}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="chips" style={{ marginTop: 14 }}>
        {unused.map((p) => (
          <button
            key={p.key}
            type="button"
            className="chip"
            onClick={() =>
              onChange([...exercises, { id: uid(), name: p.label, group: "upper", sets: 2, rm15: "", rm10: "", rm5: "" }])
            }
          >
            + {p.label}
          </button>
        ))}
        <button
          type="button"
          className="chip accent"
          onClick={() =>
            onChange([...exercises, { id: uid(), name: "", group: "upper", sets: 2, rm15: "", rm10: "", rm5: "" }])
          }
        >
          {t("exerciseEditor.customExercise")}
        </button>
      </div>
    </>
  );
}
