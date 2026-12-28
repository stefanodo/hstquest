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
 * Supresión de cuenta: no hay página de contacto; el borrado
 * vive solo en el diálogo de la sección de reinicios de
 * Ajustes, escribiendo BORRAR CUENTA en mayúsculas, y borra de
 * verdad la cuenta y todos sus datos en el servidor.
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

describe("Sin página de contacto", () => {
  test("ni ruta, ni enlaces en la landing, ni sitemap", () => {
    const store = guestStore();
    renderPath(store, "/");
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href") || "");
    expect(hrefs.some((h) => h.includes("contacto") || h.includes("/contact"))).toBe(false);
    expect(read("public/sitemap.xml")).not.toContain("contacto");
    expect(read("src/routes/routes.tsx")).not.toContain("ContactoPage");
    expect(() => read("src/pages/ContactoPage.tsx")).toThrow();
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
    expect(screen.getByText(/Tu cuenta se eliminará, junto con todos tus datos/)).toBeTruthy();
    const confirm = await screen.findByRole("button", { name: "Sí, eliminar todo" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    /* En minúsculas no valida: tiene que introducirlo en
       mayúsculas, tal cual. */
    await user.type(screen.getByLabelText(/Para proceder, escribe BORRAR CUENTA/), "borrar cuenta");
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    await user.clear(screen.getByLabelText(/Para proceder, escribe BORRAR CUENTA/));
    await user.type(screen.getByLabelText(/Para proceder, escribe BORRAR CUENTA/), "BORRAR CUENTA");
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
    await user.click(confirm);
    await waitFor(() => expect(store.auth.user).toBeNull());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account?lang=es",
      expect.objectContaining({ method: "DELETE" })
    );
    store.ui.dispose();
  });

  test("el diálogo va centrado en altura para que el teclado no lo tape", async () => {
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
    await user.click(await screen.findByRole("button", { name: "Eliminar mi cuenta y mis datos" }));
    const dialog = await screen.findByRole("dialog");
    /* Centrado, no hoja inferior pegada abajo. */
    expect(dialog.className).toContain("delete-account-dialog");
    expect(dialog.className).not.toContain("radix-sheet");
    expect(dialog.className).not.toContain("sheet");
    const css = read("src/styles.css");
    expect(css).toContain(".delete-account-dialog{position:fixed;left:0;right:0;top:50%;translate:0 -50%");
    expect(css).toContain("max-height:calc(100dvh - 32px)");
    /* El teclado redimensiona el área visible y el diálogo
       centrado queda dentro de ella. */
    expect(read("index.html")).toContain("interactive-widget=resizes-content");
    expect(read("en.html")).toContain("interactive-widget=resizes-content");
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
    /* Solo abajo, en la sección de reinicios: en la tarjeta de
       cuenta, arriba del todo, la fila resultaba muy agresiva y
       se quitó. La alerta vive en la raíz de la vista para que
       presente aunque el LazyVStack aún no haya creado la
       tarjeta de reinicios. */
    const accountCard = ajustes.slice(
      ajustes.indexOf("private var accountCard"),
      ajustes.indexOf("private var accountDetail")
    );
    expect(accountCard).not.toContain("Eliminar mi cuenta y mis datos");
    expect(accountCard).not.toContain("confirmingDeleteAccount = true");
    expect(accountCard).not.toContain("trash");
    /* Un único punto de entrada al diálogo en toda la vista: el
       botón de la sección de reinicios. */
    expect(ajustes.match(/confirmingDeleteAccount = true/g)).toHaveLength(1);
    const resetCard = ajustes.slice(
      ajustes.indexOf("private var resetCard"),
      ajustes.indexOf("private var healthCard")
    );
    expect(resetCard).toContain("deleteAccountSection");
    const resetCardBody = ajustes.slice(
      ajustes.indexOf("private var resetCard"),
      ajustes.indexOf("private var resetConfirmationTitle")
    );
    expect(resetCardBody.match(/deleteAccountSection/g)).toHaveLength(1);
    const body = ajustes.slice(
      ajustes.indexOf("var body: some View"),
      ajustes.indexOf("private var appVersion")
    );
    expect(body).toContain(".alert(");
    expect(body).toContain('TextField("BORRAR CUENTA", text: $deleteWord)');
    expect(body).toContain("resetCard");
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
      { RESEND_API_KEY: "clave-de-prueba", EMAIL_FROM: "support@hstquest.com" },
      fakeFetch
    );
    expect(emailConfirmationConfigured({ RESEND_API_KEY: "x", EMAIL_FROM: "y" })).toBe(true);
    expect(
      await sender.sendDeletionConfirmation({ to: "a@b.es", name: "Ana", language: "en" })
    ).toBe("sent");
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].body).toContain("Proof of closure");
    expect(calls[0].body).toContain("none of your data remains in our live systems");
    expect(calls[0].body).toContain("the door stays wide open");
    /* La medalla va incrustada (CID), no como URL: una URL al
       Preview cae tras el SSO de Vercel y Mail la muestra rota. */
    expect(calls[0].body).toContain("cid:medalla-participacion");
    expect(calls[0].body).toContain('"content_id":"medalla-participacion"');
    expect(calls[0].body).not.toContain("/api/medal");
    const payload = JSON.parse(calls[0].body);
    const png = Buffer.from(payload.attachments[0].content, "base64");
    expect(png.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    // Remitente con nombre y logo incrustado en la cabecera.
    expect(payload.from).toBe("HST Quest Support <support@hstquest.com>");
    /* Cabeceras limpias: solo el usuario, sin cc/bcc, y responder
       a support@hstquest.com, nada de «Responder a» raro. */
    expect(payload.to).toEqual(["a@b.es"]);
    expect(payload.cc).toBeUndefined();
    expect(payload.bcc).toBeUndefined();
    expect(payload.reply_to).toBe("support@hstquest.com");
    expect(calls[0].body).toContain("cid:logo-hst-quest");
    expect(payload.attachments).toHaveLength(2);
    expect(payload.attachments[1].content_id).toBe("logo-hst-quest");
    expect(calls[0].body).toContain("Participation medal");
    expect(calls[0].body).toContain("a@b.es");
    // El justificante en español dice lo mismo y invita a volver.
    expect(
      await sender.sendDeletionConfirmation({ to: "a@b.es", name: "Ana", language: "es" })
    ).toBe("sent");
    expect(calls[1].body).toContain("Justificante de baja");
    expect(calls[1].body).toContain("ya no consta ningún dato tuyo");
    expect(calls[1].body).toContain("la puerta queda abierta de par en par");
    expect(calls[1].body).toContain("Medalla de participación");
    expect(JSON.parse(calls[1].body).reply_to).toBe("support@hstquest.com");
    expect(JSON.parse(calls[1].body).to).toEqual(["a@b.es"]);
    /* Si EMAIL_FROM ya trae nombre, responder sigue yendo a la
       dirección pelada de soporte. */
    const senderConNombre = createDeletionEmailSender(
      { RESEND_API_KEY: "clave-de-prueba", EMAIL_FROM: "HST Quest Support <support@hstquest.com>" },
      fakeFetch
    );
    expect(
      await senderConNombre.sendDeletionConfirmation({ to: "a@b.es", name: "Ana", language: "es" })
    ).toBe("sent");
    const payloadConNombre = JSON.parse(calls[2].body);
    expect(payloadConNombre.from).toBe("HST Quest Support <support@hstquest.com>");
    expect(payloadConNombre.reply_to).toBe("support@hstquest.com");
    expect(payloadConNombre.to).toEqual(["a@b.es"]);
    expect(payloadConNombre.cc).toBeUndefined();
    expect(payloadConNombre.bcc).toBeUndefined();
    // La medalla es SVG de formas, sin texto que el servidor no pueda pintar.
    const { participationMedalSvg } = await import("../server/medal-card.ts");
    expect(participationMedalSvg()).toContain("<svg");
    expect(participationMedalSvg()).not.toContain("<text");
  });

  test("si Resend rechaza, lo dice en logs y la medalla va incrustada, sin URL del Preview", async () => {
    const bodies: string[] = [];
    const fakeFetch = (async (_url: string, init: RequestInit) => {
      bodies.push(String(init.body));
      return {
        ok: false,
        status: 403,
        text: async () => "domain is not verified",
      } as Response;
    }) as typeof fetch;
    const sender = createDeletionEmailSender(
      { RESEND_API_KEY: "re_test", EMAIL_FROM: "support@hstquest.com" },
      fakeFetch
    );
    const errors: string[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => errors.push(args.join(" "));
    try {
      expect(
        await sender.sendDeletionConfirmation({
          to: "a@b.es",
          name: "Ana",
          language: "es",
          origin: "https://hst-quest-git-develop-stefano-dos-projects.vercel.app",
        })
      ).toBe("failed");
    } finally {
      console.error = original;
    }
    // El motivo queda en logs, sin la clave ni el correo del usuario.
    expect(errors.join(" ")).toContain("403");
    expect(errors.join(" ")).toContain("domain is not verified");
    expect(errors.join(" ")).not.toContain("re_test");
    expect(errors.join(" ")).not.toContain("a@b.es");
    // La medalla va incrustada: ninguna URL del Preview (tras el
    // SSO de Vercel) llega al correo, salga de donde salga.
    expect(bodies[0]).toContain("cid:medalla-participacion");
    expect(bodies[0]).not.toContain("vercel.app");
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
