import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "../i18n";
import { formatWeightInput, inferredBoostRms, parseWeightInput, type ExerciseDraft, type Group, type WeightUnit } from "../lib/hst";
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

/*
 * Campo de máximo: el borrador guarda kg canónicos y el texto se
 * pinta en la unidad elegida. Texto local para teclear sin que la
 * conversión reescriba a mitad; al cambiar de unidad se repinta
 * desde el kg guardado, sin deriva en ejercicios no tocados.
 */
function RmInput({
  kg,
  unit,
  readOnly,
  onKg,
}: {
  kg: number;
  unit: WeightUnit;
  readOnly?: boolean;
  onKg: (kg: number) => void;
}) {
  const { i18n } = useTranslation("app");
  const [text, setText] = useState(() => formatWeightInput(kg, unit, i18n.language));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(formatWeightInput(kg, unit, i18n.language));
  }, [kg, unit, i18n.language]);
  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder="0"
      readOnly={readOnly}
      aria-readonly={readOnly || undefined}
      onFocus={() => { focused.current = true; }}
      onBlur={() => {
        focused.current = false;
        setText(formatWeightInput(kg, unit, i18n.language));
      }}
      onChange={(ev) => {
        setText(ev.target.value);
        const parsed = parseWeightInput(ev.target.value, unit);
        onKg(Number.isNaN(parsed) ? 0 : parsed);
      }}
    />
  );
}

export function ExerciseEditor({
  exercises,
  onChange,
  boost = false,
  unit = "kg",
}: {
  exercises: ExerciseDraft[];
  onChange: (ex: ExerciseDraft[]) => void;
  /** Boost Performance: solo 15RM editable; 10/5RM calculados. */
  boost?: boolean;
  unit?: WeightUnit;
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
                    ["rm15", `15RM ${unit}`],
                    ["rm10", `10RM ${unit}`],
                    ["rm5", `5RM ${unit}`],
                  ] as const
                ).map(([field, label]) => {
                  const inferred = boost && field !== "rm15";
                  const kg = inferred
                    ? +e.rm15 > 0
                      ? inferredBoostRms(+e.rm15)[field]
                      : 0
                    : +e[field] || 0;
                  return (
                    <div key={field}>
                      <label className="f">{label}{inferred ? " · auto" : ""}</label>
                      <RmInput
                        key={`${e.id ?? i}-${field}-${unit}`}
                        kg={kg}
                        unit={unit}
                        readOnly={inferred}
                        onKg={(v) => update(i, { [field]: v })}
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
