// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { MEDAL_HALF_THICKNESS, MedalsGrid, medalDateLabel } from "../src/components/Medals.js";
import { medalsFor } from "../src/lib/hst.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests de las medallas 3D: rejilla estilo Fitness con las doce,
 * contorno gris en las que faltan, esmalte en las ganadas y, al
 * tocar una ganada, giro con reverso gris metálico y nombre y
 * fecha grabados (sin inventar la fecha si no se conoce).
 */

const profile = { name: "Stefano", variant: "full" as const, negatives: false, decond: 12, cycle: 1 };

function medals() {
  return medalsFor(
    profile,
    { 0: { date: "2026-12-21T10:00:00.000Z", xp: 100 } },
    0,
    { earned: { "primera-mision": { earnedAt: "2026-12-21T10:00:00.000Z" } } }
  );
}

afterEach(() => cleanup());

describe("MedalsGrid", () => {
  test("pinta las doce: ganada tocable, resto solo contorno", () => {
    const { container } = render(<StoresProvider><StoresProvider><MedalsGrid medals={medals()} /></StoresProvider></StoresProvider>);
    expect(container.querySelectorAll(".medal")).toHaveLength(12);
    expect(container.querySelectorAll(".medal-badge.locked")).toHaveLength(11);
    expect(
      screen.getByRole("button", { name: /Primera misión, conseguida/ })
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Cazajefes/ })).toBeNull();
    expect(screen.getByText("Semana perfecta")).toBeTruthy();
    expect(screen.getByText("Veterano")).toBeTruthy();
  });

  test("al tocarla se abre en grande y el reverso graba nombre y fecha", async () => {
    const user = userEvent.setup();
    render(<StoresProvider><StoresProvider><MedalsGrid medals={medals()} /></StoresProvider></StoresProvider>);
    await user.click(screen.getByRole("button", { name: /Primera misión, conseguida/ }));
    expect(screen.getByRole("dialog", { name: "Primera misión" })).toBeTruthy();
    expect(screen.getByTestId("medal-scene")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Dar la vuelta" }));
    // Reverso gris metálico con las letras grabadas.
    const back = document.querySelector(".medal-back");
    expect(back?.textContent).toContain("HST QUEST");
    expect(back?.textContent).toContain("Primera misión");
    expect(back?.textContent).toContain("21 de diciembre de 2026");
    await user.click(screen.getByRole("button", { name: "Ver el anverso" }));
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("medalla ganada sin fecha registrada no inventa ninguna", async () => {
    const user = userEvent.setup();
    const sinFecha = medalsFor(profile, {}, 0, {
      earned: { renacido: { earnedAt: null } },
    });
    render(<StoresProvider><MedalsGrid medals={sinFecha} /></StoresProvider>);
    await user.click(screen.getByRole("button", { name: /Renacido, conseguida/ }));
    await user.click(screen.getByRole("button", { name: "Dar la vuelta" }));
    expect(document.querySelector(".medal-back")?.textContent).toContain(
      "Fecha no registrada"
    );
    expect(medalDateLabel(null)).toBe("Fecha no registrada");
  });

  test("el reverso es gris metálico con grabado en el CSS", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.medals\{display:grid;grid-template-columns:repeat\(3,1fr\)/);
    expect(css).toMatch(/\.medal-coin\{[^}]*transform-style:preserve-3d/);
    expect(css).toMatch(/\.medal-edge\{[^}]*position:absolute/);
    expect(css).toMatch(/\.medal-engraved\{[^}]*text-shadow:0 1px 0/);
  });

  test("la ventana en grande va en portal y cabe entera en el móvil", async () => {
    // Stefano, desde su iPhone: «al darle click la ventana es muy
    // grande y el botón para cerrar está fuera de pantalla». La
    // causa: dentro de la página, el contenedor animado (.fade-in)
    // anclaba el position:fixed a la página entera y la medalla
    // quedaba abajo, tapada por la barra de pestañas. En portal
    // sobre <body> la ventana es la pantalla, bellissima: halo del
    // esmalte, cierre de cristal en el área segura y todo dentro
    // sin scroll, también en pantallas bajas.
    const user = userEvent.setup();
    const { container } = render(
      <div className="fade-in">
        <StoresProvider><MedalsGrid medals={medals()} /></StoresProvider>
      </div>
    );
    await user.click(screen.getByRole("button", { name: /Primera misión, conseguida/ }));
    const dialog = screen.getByRole("dialog", { name: "Primera misión" });
    expect(dialog.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.querySelector(".medal-halo")).toBeTruthy();
    expect(dialog.querySelector(".medal-eyebrow")?.textContent).toContain(
      "Medalla conseguida"
    );
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dar la vuelta" })).toBeTruthy();
    // Sin scroll de fondo mientras está abierta.
    expect(document.body.style.overflow).toBe("hidden");
    const css = readFileSync("src/styles.css", "utf8");
    // Pantalla completa real, por encima de la barra de pestañas
    // (nav z-index 50) y respetando las áreas seguras.
    expect(css).toMatch(/\.medal-overlay\{[^}]*position:fixed;inset:0;height:100dvh;z-index:120/);
    expect(css).toMatch(/\.medal-overlay\{[^}]*overflow:hidden/);
    expect(css).toMatch(/\.medal-overlay\{[^}]*padding:calc\(var\(--safe-t\) \+ 20px\) 24px calc\(var\(--safe-b\) \+ 20px\)/);
    expect(css).toMatch(/\.medal-close\{[^}]*top:calc\(var\(--safe-t\) \+ 16px\)/);
    // La medalla escala con el ancho y el alto: nunca desborda.
    expect(css).toMatch(/\.medal-scene\{[^}]*width:min\(252px,66vw,38dvh\);aspect-ratio:1/);
    expect(css).toMatch(/\.medal-face svg,\.medal-edge svg\{width:100%;height:100%/);
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  test("canto liso de grosor fino: capas entre anverso y reverso, sin estrías", async () => {
    // Stefano: «Canto liso pero la mitad de ancha». La medalla no
    // debe verse plana al girarla de canto, en ninguna de las doce.
    const user = userEvent.setup();
    const escudo = medalsFor(profile, {}, 0, {
      earned: { cazajefes: { earnedAt: "2026-12-21T10:00:00.000Z" } },
    });
    render(<StoresProvider><MedalsGrid medals={escudo} /></StoresProvider>);
    await user.click(screen.getByRole("button", { name: /Cazajefes, conseguida/ }));
    const edges = document.querySelectorAll(".medal-edge");
    expect(edges.length).toBeGreaterThanOrEqual(9);
    expect(MEDAL_HALF_THICKNESS).toBe(6);
    const front = document.querySelector(".medal-front") as HTMLElement;
    const back = document.querySelector(".medal-back") as HTMLElement;
    expect(front.style.transform).toBe("translateZ(6px)");
    expect(back.style.transform).toBe("rotateY(180deg) translateZ(6px)");
    // El reverso y el canto llevan la forma de la medalla (escudo).
    expect(back.querySelector("svg path")).toBeTruthy();
    expect(edges[0].querySelector("svg path")).toBeTruthy();
    // Canto liso: nada de estrías de moneda.
    // Solo reglas de medalla: el stroke-dasharray de la curva de
    // Peso (line-draw) no es estría de moneda.
    const css = readFileSync("src/styles.css", "utf8")
      .split("\n").filter((l) => l.includes("medal")).join("\n");
    const tsx = readFileSync("src/components/Medals.tsx", "utf8");
    expect(css + tsx).not.toMatch(/repeating-conic|stroke-dasharray|strokeDasharray/);
  });
});
