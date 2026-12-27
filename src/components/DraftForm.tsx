import * as Slider from "@radix-ui/react-slider";
import { ExerciseEditor, Seg } from "./ExerciseEditor";
import { NegativesSwitch } from "./NegativesSwitch";
import { clampDecond, type ExerciseDraft, type Variant } from "../lib/hst";
import type { QuestState } from "../lib/types";

/*
 * Formulario de configuración del ciclo (héroe, variante, negativas,
 * desacondicionamiento, apariencia y ejercicios). Lo comparten la
 * configuración inicial y la página de Ajustes.
 */

export interface Draft {
  name: string;
  variant: Variant;
  negatives: boolean;
  decond: number;
  exercises: ExerciseDraft[];
}

export function DraftForm({
  draft,
  setDraft,
  theme,
  setTheme,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  theme?: QuestState["theme"];
  setTheme?: (t: QuestState["theme"]) => void;
}) {
  return (
    <>
      <section className="glass card">
        <div className="stack">
          <div>
            <label className="f" htmlFor="hero-name">Nombre del héroe</label>
            <input
              id="hero-name"
              type="text"
              value={draft.name}
              placeholder="Tu nombre de héroe"
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div>
            <label className="f">Variante del ciclo</label>
            <Seg<Variant>
              options={[["full", "Completo 15/10/5"], ["short", "Corto 10/5"]]}
              value={draft.variant}
              onChange={(v) => setDraft({ ...draft, variant: v })}
            />
          </div>
          <NegativesSwitch
            checked={draft.negatives}
            onCheckedChange={(v) => setDraft({ ...draft, negatives: v })}
            variant={draft.variant}
          />
          <div>
            <label className="f">Desacondicionamiento (días de regeneración)</label>
            <div className="stepper">
              <Slider.Root
                className="radix-slider"
                min={9}
                max={14}
                step={1}
                value={[draft.decond]}
                onValueChange={([v]) => setDraft({ ...draft, decond: clampDecond(v) })}
                aria-label="Días de desacondicionamiento"
              >
                <Slider.Track className="radix-slider-track">
                  <Slider.Range className="radix-slider-range" />
                </Slider.Track>
                <Slider.Thumb className="radix-slider-thumb" />
              </Slider.Root>
              <b className="num">{draft.decond}</b>
              <span className="small">días, entre 9 y 14 sin entrenar</span>
            </div>
          </div>
          {theme && setTheme && (
            <div>
              <label className="f">Apariencia</label>
              <Seg<QuestState["theme"]>
                options={[["auto", "Auto"], ["light", "Claro"], ["dark", "Oscuro"]]}
                value={theme}
                onChange={setTheme}
              />
            </div>
          )}
        </div>
      </section>
      <ExerciseEditor exercises={draft.exercises} onChange={(exercises) => setDraft({ ...draft, exercises })} />
    </>
  );
}

