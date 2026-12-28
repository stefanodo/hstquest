import * as Label from "@radix-ui/react-label";
import * as Switch from "@radix-ui/react-switch";
import { useTranslation } from "react-i18next";
import "../i18n";
import type { Variant } from "../lib/hst";

/**
 * Switch del bloque de negativas (Radix Switch + Label) vestido de
 * Liquid Glass: pista translúcida con brillo especular, pulgar de cristal
 * con icono de estado, resplandor ámbar al activarse y texto de apoyo que
 * explica qué se activa según la variante del ciclo.
 */
export function NegativesSwitch({
  checked,
  onCheckedChange,
  variant,
}: {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  variant: Variant;
}) {
  const { t } = useTranslation("app");
  const weeks = variant === "full" ? t("negatives.weeksFull") : t("negatives.weeksShort");
  return (
    <div className={`neg-toggle${checked ? " on" : ""}`}>
      <div className="neg-copy">
        <div className="neg-head">
          <Label.Root className="neg-title" htmlFor="negatives-switch">
            {t("negatives.title")}
          </Label.Root>
          <span className="neg-state" aria-hidden="true">
            {checked ? t("negatives.on") : t("negatives.off")}
          </span>
        </div>
        <p className="neg-help">
          {checked ? t("negatives.helpOn", { weeks }) : t("negatives.helpOff", { weeks })}
        </p>
      </div>
      <Switch.Root
        id="negatives-switch"
        className="neg-switch"
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={t("negatives.title")}
      >
        <span className="neg-track-shine" aria-hidden="true" />
        <Switch.Thumb className="neg-thumb">
          {checked ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 12h12" />
            </svg>
          )}
        </Switch.Thumb>
      </Switch.Root>
    </div>
  );
}
