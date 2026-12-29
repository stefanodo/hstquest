// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MemoryRouter } from "react-router";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { inject, track } = vi.hoisted(() => ({ inject: vi.fn(), track: vi.fn() }));
vi.mock("@vercel/analytics", () => ({ inject, track }));

import i18n from "../src/i18n/index.js";
import { initAnalytics, trackEvent } from "../src/lib/analytics.js";
import { Landing } from "../src/pages/Landing.js";

/*
 * Vercel Web Analytics (29 dic 2026): visitas y clicks sin cookies
 * ni datos personales. El script va por el mismo origen
 * (/_vercel/insights/*), cubierto por la CSP 'self' sin abrir
 * dominios. Eventos: Entrar a entrenar, El método HST, Plus,
 * cambio de idioma y login completado.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

beforeEach(async () => {
  inject.mockClear();
  track.mockClear();
  await i18n.changeLanguage("es");
});
afterEach(() => cleanup());

describe("Vercel Web Analytics con eventos", () => {
  test("initAnalytics inyecta el script y trackEvent delega sin datos personales", () => {
    initAnalytics();
    expect(inject).toHaveBeenCalledTimes(1);
    trackEvent("login_completed", { provider: "google" });
    expect(track).toHaveBeenCalledWith("login_completed", { provider: "google" });
  });

  test("main.tsx arranca Analytics y Login registra el login completado", () => {
    expect(read("src/main.tsx")).toContain("initAnalytics()");
    expect(read("src/pages/Login.tsx")).toContain(
      'trackEvent("login_completed", { provider: "google" })'
    );
  });

  test("la CSP no necesita dominios nuevos: script y envío same-origin", () => {
    const vercel = JSON.parse(read("vercel.json")) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const csp = vercel.headers
      .flatMap((h) => h.headers)
      .find((h) => h.key === "Content-Security-Policy")?.value;
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("vercel-scripts");
    expect(csp).not.toContain("va.vercel");
  });

  test("clicks de la landing: entrenar, método, Plus e idioma", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );
    await user.click(screen.getAllByRole("link", { name: "Entrar a entrenar" })[0]);
    expect(track).toHaveBeenCalledWith("enter_train_click", { zone: "hero" });

    await user.click(screen.getByRole("link", { name: "El método HST" }));
    expect(track).toHaveBeenCalledWith("method_click", { zone: "nav" });

    await user.click(screen.getByRole("heading", { name: "Plus" }));
    expect(track).toHaveBeenCalledWith("plus_click", { zone: "plans" });

    await user.click(screen.getByRole("button", { name: "English" }));
    expect(track).toHaveBeenCalledWith("language_change", { to: "en" });
  });
});
