// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MemoryRouter, useRoutes } from "react-router";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createApp } from "../server/app.ts";
import {
  createDeletionEmailSender,
  emailConfirmationConfigured,
} from "../server/email.ts";
import { BlobRepository, MemoryRepository, type BlobClient } from "../server/repository.ts";
import { ToastProvider } from "../src/components/Toasts.js";
import i18n from "../src/i18n/index.js";
import type { QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Contacto público y supresión de cuenta: la página es contacto
 * del producto, sin canales personales, con recomendaciones y
 * otros proyectos en los dos idiomas, y el botón de Ajustes
 * borra de verdad la cuenta y todos sus datos en el servidor,
 * con diálogo de confirmación escribiendo BORRAR CUENTA.
 */

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(rootDir, path), "utf8");

const state: QuestState = {
  profile: { name: "Stefano", variant: "full", negatives: false, decond: 12, cycle: 1 },
  exercises: [{ id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 }],
  progress: { current: 0, completed: {}, checks: {} },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: "2026-12-27T00:00:00.000Z",
};

function renderPath(store: RootStore, path: string) {
  function TestApp() {
    return useRoutes(routes);
  }
  return render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <TestApp />
        </MemoryRouter>
      </ToastProvider>
    </StoresProvider>
  );
}

function guestStore(): RootStore {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, demoEnabled: true };
  store.auth.loading = false;
  return store;
}

beforeEach(async () => {
  window.localStorage.clear();
  await i18n.changeLanguage("es");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Página de contacto pública", () => {
  test("en español: ayuda del producto, recomendaciones, otros proyectos y datos", async () => {
    const store = guestStore();
    renderPath(store, "/contacto");
    expect(await screen.findByRole("heading", { name: "Ayuda para tu ciclo." })).toBeTruthy();
    expect(screen.getByText("Ayuda del producto")).toBeTruthy();
    expect(screen.getByText("El método HST")).toBeTruthy();
    expect(screen.getByText("Tu cuenta y tus datos")).toBeTruthy();
    expect(screen.getByText("Recomendaciones para empezar")).toBeTruthy();
    expect(screen.getByText(/Mide tus máximos 15RM/)).toBeTruthy();
    expect(screen.getByText("uxui media")).toBeTruthy();
    expect(screen.getByText("La Torre del Amanecer")).toBeTruthy();
    expect(screen.getByText(/Eliminar mi cuenta y mis datos/)).toBeTruthy();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href") || "");
    expect(hrefs.some((h) => h.includes("linkedin.com"))).toBe(false);
    expect(hrefs.some((h) => h.includes("github.com"))).toBe(false);
    expect(document.body.textContent).not.toContain("Stefano");
    expect(hrefs).toContain("/metodo-hst");
    store.ui.dispose();
  });

  test("en inglés en /en/contact", async () => {
    await i18n.changeLanguage("en");
    const store = guestStore();
    renderPath(store, "/en/contact");
    expect(await screen.findByRole("heading", { name: "Help for your cycle." })).toBeTruthy();
    expect(screen.getByText("Product help")).toBeTruthy();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href") || "");
    expect(hrefs.some((h) => h.includes("linkedin.com"))).toBe(false);
    expect(hrefs.some((h) => h.includes("github.com"))).toBe(false);
    expect(document.body.textContent).not.toContain("Stefano");
    expect(hrefs).toContain("/en/hst-method");
    expect(screen.getByText("Recommendations to get started")).toBeTruthy();
    expect(screen.getByText("Other projects")).toBeTruthy();
    expect(screen.getByText(/Delete my account and my data/)).toBeTruthy();
    store.ui.dispose();
  });

  test("sin canales personales en página ni textos de contacto", () => {
    for (const path of [
      "src/pages/ContactoPage.tsx",
      "src/i18n/locales/es/landing.ts",
      "src/i18n/locales/en/landing.ts",
    ]) {
      const source = read(path);
      expect(source).not.toContain("linkedin.com");
      expect(source).not.toContain("github.com/stefanodo");
      expect(source).not.toContain("Stefano Dell");
    }
  });

  test("la landing enlaza a contacto y el sitemap lo anuncia con hreflang", () => {
    const store = guestStore();
    renderPath(store, "/");
    const links = screen.getAllByRole("link", { name: /Contacto/ });
    expect(links.some((a) => a.getAttribute("href") === "/contacto")).toBe(true);
    const sitemap = read("public/sitemap.xml");
    expect(sitemap).toContain("https://hstquest.com/contacto");
    expect(sitemap).toContain("https://hstquest.com/en/contact");
    store.ui.dispose();
  });
});

describe("Supresión de cuenta en el servidor", () => {
  test("DELETE /api/account borra usuario, estado y fotos, y cierra sesión", async () => {
    const repo = new MemoryRepository();
    const server: Server = createApp(repo).listen(0);
    await new Promise<void>((r) => server.once("listening", r));
    const addr = server.address();
    const base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    try {
      const login = await fetch(`${base}/api/auth/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Borrable" }),
      });
      const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
      const { user } = await login.json();
      await repo.saveState(user.id, state as never);
      await repo.saveAvatar(user.id, {
        meta: {
          url: "/api/avatar?v=1",
          contentType: "image/webp",
          width: 512,
          height: 512,
          size: 3,
          updatedAt: new Date().toISOString(),
        },
        data: Buffer.from([1, 2, 3]),
      });
      await repo.saveProgressPhoto(user.id, {
        meta: {
          id: "c1-s1",
          cycle: 1,
          block: 15,
          session: 1,
          url: "",
          contentType: "image/webp",
          width: 10,
          height: 10,
          size: 3,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        data: Buffer.from([4, 5, 6]),
      });

      const sinSesion = await fetch(`${base}/api/account`, { method: "DELETE" });
      expect(sinSesion.status).toBe(401);

      const res = await fetch(`${base}/api/account`, { method: "DELETE", headers: { cookie } });
      expect(res.status).toBe(200);
      expect(res.headers.get("set-cookie") || "").toMatch(/hst_session=;/);
      expect(await repo.getUser(user.id)).toBeNull();
      expect(await repo.getState(user.id)).toBeNull();
      expect(await repo.getAvatar(user.id)).toBeNull();
      expect(await repo.listProgressPhotos(user.id)).toEqual([]);
    } finally {
      server.close();
    }
  });

  test("BlobRepository.deleteAccount no deja rastro de la cuenta ni toca otras", async () => {
    class FakeBlob implements BlobClient {
      store = new Map<string, string>();
      bytes = new Map<string, Buffer>();
      async get(p: string) {
        return this.store.get(p) ?? null;
      }
      async put(p: string, body: string) {
        this.store.set(p, body);
      }
      async del(p: string) {
        this.store.delete(p);
        this.bytes.delete(p);
      }
      async getBytes(p: string) {
        return this.bytes.get(p) ?? null;
      }
      async putBytes(p: string, body: Buffer) {
        this.bytes.set(p, body);
      }
    }
    const fake = new FakeBlob();
    const repo = new BlobRepository(fake);
    const user = {
      id: "demo:borrable",
      name: "Borrable",
      email: null,
      picture: null,
      avatarUrl: null,
      provider: "demo" as const,
    };
    await repo.upsertUser(user);
    await repo.upsertUser({ ...user, id: "demo:otra", name: "Otra" });
    await repo.saveState(user.id, state as never);
    await repo.saveAvatar(user.id, {
      meta: {
        url: "",
        contentType: "image/webp",
        width: 1,
        height: 1,
        size: 1,
        updatedAt: new Date().toISOString(),
      },
      data: Buffer.from([1]),
    });
    await repo.saveProgressPhoto(user.id, {
      meta: {
        id: "c1-s1",
        cycle: 1,
        block: 15,
        session: 1,
        url: "",
        contentType: "image/webp",
        width: 1,
        height: 1,
        size: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      data: Buffer.from([2]),
    });
    await repo.deleteAccount(user.id);
    const keys = [...fake.store.keys(), ...fake.bytes.keys()];
    expect(keys.filter((k) => k.includes("borrable"))).toEqual([]);
    expect(keys.some((k) => k.includes("otra"))).toBe(true);
  });
});

describe("Botón de eliminar cuenta en Ajustes", () => {
  test("diálogo en reinicios: exige BORRAR CUENTA en mayúsculas exactas", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const store = guestStore();
    store.auth.user = {
      id: "demo:stefano",
      name: "Stefano",
      email: null,
      picture: null,
      avatarUrl: null,
      provider: "demo",
    };
    store.quest.state = state;
    renderPath(store, "/ajustes");
    const user = userEvent.setup();
    /* El botón vive en la sección de reinicios, junto a soft/hard. */
    expect(await screen.findByText("Reiniciar la aventura")).toBeTruthy();
    await user.click(await screen.findByRole("button", { name: "Eliminar mi cuenta y mis datos" }));
    const confirm = await screen.findByRole("button", { name: "Sí, eliminar todo" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    /* En minúsculas no valida: tiene que introducirlo en
       mayúsculas, tal cual. */
    await user.type(screen.getByLabelText(/Escribe BORRAR CUENTA/), "borrar cuenta");
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    await user.clear(screen.getByLabelText(/Escribe BORRAR CUENTA/));
    await user.type(screen.getByLabelText(/Escribe BORRAR CUENTA/), "BORRAR CUENTA");
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
    await user.click(confirm);
    await waitFor(() => expect(store.auth.user).toBeNull());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account?lang=es",
      expect.objectContaining({ method: "DELETE" })
    );
    store.ui.dispose();
  });

  test("iOS lleva el mismo diálogo en la sección de reinicios", () => {
    const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
    expect(ajustes).toContain("deleteAccountSection");
    expect(ajustes).not.toContain("deleteAccountCard");
    expect(ajustes).toContain('TextField("BORRAR CUENTA", text: $deleteWord)');
    expect(ajustes).toContain(".alert(");
    /* Validación tal cual en mayúsculas, sin normalizar. */
    expect(ajustes).not.toContain("deleteWord.trimmingCharacters(in: .whitespaces).uppercased()");
    expect(ajustes).toContain('Button(role: .destructive)');
    expect(read("ios/HSTQuest/Services/APIClient.swift")).toContain("api/account?lang=");
    expect(read("ios/HSTQuest/AppState.swift")).toContain("func deleteAccount()");
  });
});

describe("Confirmación por correo tras el borrado", () => {
  test("sin proveedor configurado no envía y lo dice, sin bloquear", async () => {
    expect(emailConfirmationConfigured({})).toBe(false);
    const sender = createDeletionEmailSender({});
    expect(
      await sender.sendDeletionConfirmation({ to: "a@b.es", name: "Ana", language: "es" })
    ).toBe("not_configured");
  });

  test("con proveedor envía el correo en el idioma del usuario", async () => {
    const calls: { url: string; body: string }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body) });
      return { ok: true } as Response;
    }) as typeof fetch;
    const sender = createDeletionEmailSender(
      { RESEND_API_KEY: "clave-de-prueba", EMAIL_FROM: "HST Quest <hola@hstquest.com>" },
      fakeFetch
    );
    expect(emailConfirmationConfigured({ RESEND_API_KEY: "x", EMAIL_FROM: "y" })).toBe(true);
    expect(
      await sender.sendDeletionConfirmation({ to: "a@b.es", name: "Ana", language: "en" })
    ).toBe("sent");
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].body).toContain("Your HST Quest account has been deleted");
    expect(calls[0].body).toContain("a@b.es");
  });

  test("el endpoint confirma por correo tras borrar y lo reporta", async () => {
    const repo = new MemoryRepository();
    const sent: string[] = [];
    const server: Server = createApp(repo, {
      async sendDeletionConfirmation({ to, language }) {
        sent.push(`${to}:${language}`);
        return "sent";
      },
    }).listen(0);
    await new Promise<void>((r) => server.once("listening", r));
    const addr = server.address();
    const base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    try {
      await repo.upsertUser({
        id: "google:123",
        name: "Ana",
        email: "ana@example.com",
        picture: null,
        avatarUrl: null,
        provider: "google",
      });
      const login = await fetch(`${base}/api/auth/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Con Correo" }),
      });
      const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
      const { user } = await login.json();
      await repo.upsertUser({ ...user, email: "con@correo.es" });
      const res = await fetch(`${base}/api/account?lang=en`, {
        method: "DELETE",
        headers: { cookie },
      });
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.emailConfirmation).toBe("sent");
      expect(sent).toEqual(["con@correo.es:en"]);
      expect(await repo.getUser(user.id)).toBeNull();
    } finally {
      server.close();
    }
  });
});
