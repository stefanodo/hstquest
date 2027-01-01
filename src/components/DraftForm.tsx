import * as Slider from "@radix-ui/react-slider";
import { ExerciseEditor, Seg } from "./ExerciseEditor";
import { NegativesSwitch } from "./NegativesSwitch";
import { clampDecond, type BoostPercent, type ExerciseDraft, type Variant, type WeightUnit } from "../lib/hst";
import { useTranslation } from "react-i18next";
import "../i18n";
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
  boostPercent: BoostPercent;
  exercises: ExerciseDraft[];
}

export function DraftForm({
  draft,
  setDraft,
  theme,
  setTheme,
  weightUnit,
  setWeightUnit,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  theme?: QuestState["theme"];
  setTheme?: (t: QuestState["theme"]) => void;
  weightUnit: WeightUnit;
  setWeightUnit: (u: WeightUnit) => void;
}) {
  const { t } = useTranslation("app");
  return (
    <>
      <section className="glass card">
        <div className="stack">
          <div>
            <label className="f" htmlFor="hero-name">{t("draft.heroName")}</label>
            <input
              id="hero-name"
              type="text"
              value={draft.name}
              placeholder={t("draft.heroNamePlaceholder")}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div>
            <label className="f">{t("draft.cycleVariant")}</label>
            <Seg<Variant>
              options={[["full", t("draft.variantFull")], ["short", t("draft.variantShort")]]}
              value={draft.variant}
              onChange={(v) => setDraft({ ...draft, variant: v })}
            />
          </div>
          <div>
            <label className="f">{t("draft.mode")}</label>
            <Seg<BoostPercent>
              options={[[10, "Boost +10%"], [20, "Boost +20%"], [0, t("draft.modeDevelopment")]]}
              value={draft.boostPercent}
              onChange={(v) => setDraft({ ...draft, boostPercent: v })}
            />
            <p className="small" style={{ margin: "6px 0 0" }}>{t("draft.modeHelp")}</p>
          </div>
          <NegativesSwitch
            checked={draft.negatives}
            onCheckedChange={(v) => setDraft({ ...draft, negatives: v })}
            variant={draft.variant}
          />
          <div>
            <label className="f">{t("draft.decond")}</label>
            <div className="stepper">
              <Slider.Root
                className="radix-slider"
                min={9}
                max={14}
                step={1}
                value={[draft.decond]}
                onValueChange={([v]) => setDraft({ ...draft, decond: clampDecond(v) })}
                aria-label={t("draft.decondAria")}
              >
                <Slider.Track className="radix-slider-track">
                  <Slider.Range className="radix-slider-range" />
                </Slider.Track>
                <Slider.Thumb className="radix-slider-thumb" />
              </Slider.Root>
              <b className="num">{draft.decond}</b>
              <span className="small">{t("draft.decondHelp")}</span>
            </div>
          </div>
          <div>
            <label className="f">{t("draft.weightUnit")}</label>
            <Seg<WeightUnit>
              options={[["kg", "kg"], ["lb", "lb"]]}
              value={weightUnit}
              onChange={setWeightUnit}
            />
          </div>
          {theme && setTheme && (
            <div>
              <label className="f">{t("draft.appearance")}</label>
              <Seg<QuestState["theme"]>
                options={[["auto", t("draft.themeAuto")], ["light", t("draft.themeLight")], ["dark", t("draft.themeDark")]]}
                value={theme}
                onChange={setTheme}
              />
            </div>
          )}
        </div>
      </section>
      <ExerciseEditor boost={draft.boostPercent !== 0} unit={weightUnit} exercises={draft.exercises} onChange={(exercises) => setDraft({ ...draft, exercises })} />
    </>
  );
}

