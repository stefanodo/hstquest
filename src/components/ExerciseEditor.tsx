import type { ExerciseDraft, Group } from "../lib/hst";
import { IconTrash } from "./Icons";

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
}: {
  exercises: ExerciseDraft[];
  onChange: (ex: ExerciseDraft[]) => void;
}) {
  const update = (i: number, patch: Partial<ExerciseDraft>) =>
    onChange(exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const unused = PRESETS.filter((p) => !exercises.some((e) => e.name === p));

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
                  placeholder="Ejercicio"
                  aria-label="Nombre del ejercicio"
                  onChange={(ev) => update(i, { name: ev.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Quitar ejercicio"
                  onClick={() => onChange(exercises.filter((_, j) => j !== i))}
                >
                  <IconTrash />
                </button>
              </div>
              <Seg<Group>
                options={[["upper", "Tren Superior"], ["lower", "Tren Inferior"]]}
                value={e.group}
                onChange={(v) => update(i, { group: v })}
              />
              <Seg<number>
                options={[[1, "1 serie"], [2, "2 series"], [3, "3 series"]]}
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
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="f">{label}</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={e[field]}
                      placeholder="0"
                      onChange={(ev) => update(i, { [field]: ev.target.value.replace(",", ".") })}
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="chips" style={{ marginTop: 14 }}>
        {unused.map((p) => (
          <button
            key={p}
            type="button"
            className="chip"
            onClick={() =>
              onChange([...exercises, { id: uid(), name: p, group: "upper", sets: 2, rm15: "", rm10: "", rm5: "" }])
            }
          >
            + {p}
          </button>
        ))}
        <button
          type="button"
          className="chip accent"
          onClick={() =>
            onChange([...exercises, { id: uid(), name: "", group: "upper", sets: 2, rm15: "", rm10: "", rm5: "" }])
          }
        >
          + Ejercicio propio
        </button>
      </div>
    </>
  );
}
