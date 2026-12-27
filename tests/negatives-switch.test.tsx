// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NegativesSwitch } from "../src/components/NegativesSwitch.js";
import { blocksOf, sessionsOf } from "../src/lib/hst.js";

afterEach(cleanup);

describe("NegativesSwitch", () => {
  test("desactivado: estado visible y texto que explica qué falta", () => {
    render(<NegativesSwitch checked={false} onCheckedChange={() => {}} variant="full" />);
    const sw = screen.getByRole("switch", { name: "Bloque de negativas" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Desactivado")).toBeTruthy();
    expect(screen.getByText(/semanas 7–8 de excéntricas/)).toBeTruthy();
  });

  test("activado en variante corta: semanas 5–6 y estado Activado", () => {
    render(<NegativesSwitch checked onCheckedChange={() => {}} variant="short" />);
    const sw = screen.getByRole("switch", { name: "Bloque de negativas" });
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Activado")).toBeTruthy();
    expect(screen.getByText(/semanas 5–6 de 5 y negativas/)).toBeTruthy();
  });

  test("al tocarlo notifica el nuevo valor (y la etiqueta también)", async () => {
    const onChange = vi.fn();
    render(<NegativesSwitch checked={false} onCheckedChange={onChange} variant="full" />);
    await userEvent.click(screen.getByRole("switch", { name: "Bloque de negativas" }));
    expect(onChange).toHaveBeenCalledWith(true);
    await userEvent.click(screen.getByText("Bloque de negativas"));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  test("efecto en el ciclo: activar negativas añade el bloque 5n y 6 sesiones", () => {
    const full = { variant: "full" as const, negatives: false };
    expect(blocksOf(full).map((b) => b.reps)).toEqual([15, 10, 5]);
    expect(blocksOf({ ...full, negatives: true }).map((b) => [b.reps, b.neg])).toEqual([
      [15, false],
      [10, false],
      [5, false],
      [5, true],
    ]);
    expect(sessionsOf({ ...full, negatives: true })).toHaveLength(sessionsOf(full).length + 6);
    expect(blocksOf({ variant: "short", negatives: true })).toHaveLength(3);
  });
});
