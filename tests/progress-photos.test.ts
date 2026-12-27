/*
 * Tests de las fotos de progreso de cuerpo completo (regla del
 * proyecto: todo cambio crea sus tests): procesado securizado en
 * servidor, endpoints por cuenta, sustitución por hueco, límites,
 * borrado, reinicio de quest, repositorio Blob, lógica pura
 * antes/después y store MobX.
 */
import type { Server } from "node:http";
import sharp from "sharp";
import { afterAll as after, beforeAll as before, describe, expect, test, vi } from "vitest";
import { createApp } from "../server/app.ts";
import { sniffImageFormat } from "../server/avatar.ts";
import {
  ProgressPhotoUploadDto,
  progressPhotoId,
  type ProgressPhotoDto,
} from "../server/dtos.ts";
import { openApiDocument } from "../server/openapi.ts";
import {
  PROGRESS_MAX_BYTES,
  PROGRESS_MAX_PHOTOS,
  processProgressPhotoUpload,
} from "../server/progress-photo.ts";
import {
  BlobRepository,
  FileRepository,
  MemoryRepository,
  type BlobClient,
} from "../server/repository.ts";
import {
  beforeAfter,
  fitWithin,
  progressPhotoLabel,
  sortProgressPhotos,
} from "../src/lib/progress-photos.ts";
import { ProgressPhotosStore } from "../src/stores/ProgressPhotosStore.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function testImage(
  format: "png" | "jpeg" | "webp",
  width = 900,
  height = 1400,
  withExif = false
): Promise<Buffer> {
  let img = sharp({
    create: { width, height, channels: 3, background: { r: 46, g: 230, b: 200 } },
  });
  if (withExif) {
    img = img.withMetadata({ orientation: 6 }).withExif({ IFD0: { Copyright: "Prueba" } });
  }
  return img.toFormat(format).toBuffer();
}

function meta(patch: Partial<ProgressPhotoDto> = {}): ProgressPhotoDto {
  return {
    id: "c1-s0",
    cycle: 1,
    block: 0,
    session: 0,
    url: "/api/progress-photos/c1-s0?v=1",
    contentType: "image/webp",
    width: 900,
    height: 1200,
    size: 4,
    createdAt: "2026-12-27T10:00:00.000Z",
    updatedAt: "2026-12-27T10:00:00.000Z",
    ...patch,
  };
}

describe("processProgressPhotoUpload: validación y optimización", () => {
  test("retrato grande encaja en 1080×1440 sin recortar y sin EXIF", async () => {
    const out = await processProgressPhotoUpload(await testImage("jpeg", 1600, 2400, true));
    expect(out.contentType).toBe("image/webp");
    // La orientación EXIF 6 gira el retrato a apaisado antes de encajar.
    expect(out.width).toBe(1080);
    expect(out.height).toBe(720);
    expect(sniffImageFormat(out.data)).toBe("webp");
    const m = await sharp(out.data).metadata();
    expect(m.exif).toBeUndefined();
    expect(m.orientation).toBeUndefined();
  });

  test("foto pequeña no se amplía", async () => {
    const out = await processProgressPhotoUpload(await testImage("png", 600, 900));
    expect(out.width).toBe(600);
    expect(out.height).toBe(900);
  });

  test("rechaza vacío, tipo falso, dañada, pequeña y gigante", async () => {
    await expect(processProgressPhotoUpload(Buffer.alloc(0))).rejects.toMatchObject({
      status: 400,
      code: "PROGRESS_PHOTO_EMPTY",
    });
    await expect(processProgressPhotoUpload(Buffer.from("no soy foto"))).rejects.toMatchObject({
      status: 415,
      code: "PROGRESS_PHOTO_UNSUPPORTED_TYPE",
    });
    const damaged = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff]),
      Buffer.from("basura".repeat(50)),
    ]);
    await expect(processProgressPhotoUpload(damaged)).rejects.toMatchObject({ status: 400 });
    await expect(processProgressPhotoUpload(await testImage("png", 32, 32))).rejects.toMatchObject({
      status: 400,
      code: "PROGRESS_PHOTO_TOO_SMALL",
    });
    await expect(
      processProgressPhotoUpload(Buffer.alloc(PROGRESS_MAX_BYTES + 1))
    ).rejects.toMatchObject({ status: 413, code: "PROGRESS_PHOTO_TOO_LARGE" });
  });
});

describe("DTO de subida: hueco ciclo/bloque/sesión", () => {
  test("coerciona strings del multipart y exige bloque coherente", () => {
    expect(ProgressPhotoUploadDto.parse({ cycle: "2", block: "1", session: "8" })).toEqual({
      cycle: 2,
      block: 1,
      session: 8,
    });
    expect(() =>
      ProgressPhotoUploadDto.parse({ cycle: 1, block: 0, session: 8 })
    ).toThrow();
    expect(() =>
      ProgressPhotoUploadDto.parse({ cycle: 0, block: 0, session: 0 })
    ).toThrow();
    expect(progressPhotoId(2, 8)).toBe("c2-s8");
  });
});

describe("lógica pura: orden, etiquetas, antes/después y compresión", () => {
  const photos = [
    meta({ id: "c1-s17", session: 17, block: 2, createdAt: "2027-02-01T10:00:00.000Z" }),
    meta({ id: "c1-s0", session: 0 }),
    meta({ id: "c2-s0", cycle: 2, session: 0, createdAt: "2027-03-01T10:00:00.000Z" }),
  ];

  test("orden cronológico por ciclo y sesión, sin mutar el original", () => {
    expect(sortProgressPhotos(photos).map((p) => p.id)).toEqual(["c1-s0", "c1-s17", "c2-s0"]);
    expect(photos[0].id).toBe("c1-s17");
  });

  test("etiqueta con ciclo, bloque, sesión y fecha", () => {
    expect(progressPhotoLabel(photos[1])).toContain("Ciclo 1 · Bloque 1 · Sesión 1");
    expect(progressPhotoLabel(photos[1])).toContain("2026");
  });

  test("antes/después del ciclo finalizado: primera y última", () => {
    const done = beforeAfter(photos, 1, true);
    expect(done.finished).toBe(true);
    expect(done.first?.id).toBe("c1-s0");
    expect(done.last?.id).toBe("c1-s17");
  });

  test("con el ciclo siguiente en curso, compara el anterior finalizado", () => {
    const next = beforeAfter(photos, 2, false);
    expect(next.cycle).toBe(1);
    expect(next.finished).toBe(true);
    expect(next.last?.id).toBe("c1-s17");
  });

  test("ciclo en curso sin anteriores: sin finalizar y honesto", () => {
    const current = beforeAfter([photos[1]], 1, false);
    expect(current.finished).toBe(false);
    expect(current.cycle).toBe(1);
    expect(beforeAfter([], 3, false)).toEqual({
      cycle: 3,
      first: null,
      last: null,
      finished: false,
    });
  });

  test("fitWithin encaja sin ampliar ni deformar", () => {
    expect(fitWithin(1600, 2400)).toEqual({ width: 960, height: 1440 });
    expect(fitWithin(600, 900)).toEqual({ width: 600, height: 900 });
    expect(fitWithin(2400, 1600)).toEqual({ width: 1080, height: 720 });
    expect(fitWithin(0, 900)).toEqual({ width: 0, height: 0 });
  });
});

describe("endpoints /api/progress-photos", () => {
  let server: Server;
  let base: string;
  let repo: MemoryRepository;

  before(async () => {
    repo = new MemoryRepository();
    server = createApp(repo).listen(0);
    await new Promise<void>((r) => server.once("listening", r));
    const addr = server.address();
    base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  });
  after(() => server.close());

  async function demoCookie(name: string): Promise<string> {
    const res = await fetch(`${base}/api/auth/demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    expect(res.status).toBe(200);
    return (res.headers.get("set-cookie") || "").split(";")[0];
  }

  async function upload(
    cookie: string,
    data: Buffer,
    slot = { cycle: 1, block: 0, session: 0 },
    type = "image/png",
    filename = "progreso.png"
  ): Promise<Response> {
    const form = new FormData();
    form.append("photo", new Blob([new Uint8Array(data)], { type }), filename);
    form.append("cycle", String(slot.cycle));
    form.append("block", String(slot.block));
    form.append("session", String(slot.session));
    return fetch(`${base}/api/progress-photos`, {
      method: "POST",
      headers: { cookie },
      body: form,
    });
  }

  test("sin sesión: listar, subir, leer y borrar devuelven 401 uniforme", async () => {
    for (const [path, init] of [
      ["/api/progress-photos", { method: "GET" }],
      ["/api/progress-photos", { method: "POST", body: new FormData() }],
      ["/api/progress-photos/c1-s0", { method: "GET" }],
      ["/api/progress-photos/c1-s0", { method: "DELETE" }],
    ] as [string, RequestInit][]) {
      const res = await fetch(`${base}${path}`, init);
      expect(res.status).toBe(401);
      expect((await res.json()).error.code).toBe("UNAUTHORIZED");
    }
  });

  test("subir, listar en orden, servir solo al dueño y sustituir el hueco", async () => {
    const cookie = await demoCookie("Progreso Demo");
    expect(
      (await (await fetch(`${base}/api/progress-photos`, { headers: { cookie } })).json()).photos
    ).toEqual([]);

    const up1 = await upload(cookie, await testImage("png", 900, 1400));
    expect(up1.status).toBe(200);
    const { photo } = (await up1.json()) as { photo: ProgressPhotoDto };
    expect(photo.id).toBe("c1-s0");
    expect(photo.contentType).toBe("image/webp");
    expect(photo.url).toMatch(/^\/api\/progress-photos\/c1-s0\?v=\d+$/);

    const up2 = await upload(cookie, await testImage("jpeg", 800, 1200), {
      cycle: 1,
      block: 2,
      session: 17,
    }, "image/jpeg", "final.jpg");
    expect(up2.status).toBe(200);

    const list = await (
      await fetch(`${base}/api/progress-photos`, { headers: { cookie } })
    ).json();
    expect(list.photos.map((p: ProgressPhotoDto) => p.id)).toEqual(["c1-s0", "c1-s17"]);

    const get = await fetch(`${base}${photo.url}`, { headers: { cookie } });
    expect(get.status).toBe(200);
    expect(get.headers.get("content-type")).toContain("image/webp");
    expect(get.headers.get("cache-control")).toContain("private");
    expect(get.headers.get("x-content-type-options")).toBe("nosniff");
    expect(sniffImageFormat(Buffer.from(await get.arrayBuffer()))).toBe("webp");
    const etag = get.headers.get("etag")!;
    expect(
      (
        await fetch(`${base}/api/progress-photos/c1-s0`, {
          headers: { cookie, "if-none-match": etag },
        })
      ).status
    ).toBe(304);

    // Otra cuenta no ve ni lista las fotos ajenas.
    const other = await demoCookie("Otra Cuenta Progreso");
    expect(
      (await (await fetch(`${base}/api/progress-photos`, { headers: { cookie: other } })).json())
        .photos
    ).toEqual([]);
    expect(
      (await fetch(`${base}/api/progress-photos/c1-s0`, { headers: { cookie: other } })).status
    ).toBe(404);

    // Sustituir el mismo hueco: sigue habiendo una foto y conserva la
    // fecha de creación original.
    const replace = await upload(cookie, await testImage("png", 700, 1000));
    expect(replace.status).toBe(200);
    const replaced = ((await replace.json()) as { photo: ProgressPhotoDto }).photo;
    expect(replaced.createdAt).toBe(photo.createdAt);
    const after = await (
      await fetch(`${base}/api/progress-photos`, { headers: { cookie } })
    ).json();
    expect(after.photos).toHaveLength(2);
  });

  test("errores uniformes: sin foto, tipo falso, hueco incoherente e id inválido", async () => {
    const cookie = await demoCookie("Progreso Errores");
    const noFile = new FormData();
    noFile.append("cycle", "1");
    noFile.append("block", "0");
    noFile.append("session", "0");
    const missing = await fetch(`${base}/api/progress-photos`, {
      method: "POST",
      headers: { cookie },
      body: noFile,
    });
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe("PROGRESS_PHOTO_MISSING");

    const fake = await upload(cookie, Buffer.from("texto"), { cycle: 1, block: 0, session: 1 }, "image/jpeg", "x.jpg");
    expect(fake.status).toBe(415);
    expect((await fake.json()).error.code).toBe("PROGRESS_PHOTO_UNSUPPORTED_TYPE");

    const incoherent = await upload(cookie, await testImage("png"), {
      cycle: 1,
      block: 0,
      session: 8,
    });
    expect(incoherent.status).toBe(400);
    expect((await incoherent.json()).error.code).toBe("VALIDATION_ERROR");

    const badId = await fetch(`${base}/api/progress-photos/no-vale`, { headers: { cookie } });
    expect(badId.status).toBe(400);
    const notThere = await fetch(`${base}/api/progress-photos/c9-s9`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(notThere.status).toBe(404);
  });

  test("borrar una foto y reiniciar la quest borra todas", async () => {
    const cookie = await demoCookie("Progreso Borrado");
    await upload(cookie, await testImage("png"));
    await upload(cookie, await testImage("png"), { cycle: 1, block: 0, session: 1 });
    const del = await fetch(`${base}/api/progress-photos/c1-s0`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(del.status).toBe(200);
    let list = await (await fetch(`${base}/api/progress-photos`, { headers: { cookie } })).json();
    expect(list.photos.map((p: ProgressPhotoDto) => p.id)).toEqual(["c1-s1"]);

    const reset = await fetch(`${base}/api/state`, { method: "DELETE", headers: { cookie } });
    expect(reset.status).toBe(200);
    list = await (await fetch(`${base}/api/progress-photos`, { headers: { cookie } })).json();
    expect(list.photos).toEqual([]);
  });

  test("tope por cuenta: hueco nuevo rechazado, sustituir sigue permitido", async () => {
    const cookie = await demoCookie("Progreso Tope");
    const me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    for (let i = 0; i < PROGRESS_MAX_PHOTOS; i++) {
      const cycle = Math.floor(i / 24) + 1;
      const session = i % 24;
      await repo.saveProgressPhoto(me.user.id, {
        meta: meta({
          id: progressPhotoId(cycle, session),
          cycle,
          block: Math.floor(session / 6),
          session,
        }),
        data: Buffer.from("webp"),
      });
    }
    const fresh = await upload(cookie, await testImage("png"), {
      cycle: 99,
      block: 0,
      session: 0,
    });
    expect(fresh.status).toBe(409);
    expect((await fresh.json()).error.code).toBe("PROGRESS_PHOTO_LIMIT");
    const replace = await upload(cookie, await testImage("png"), {
      cycle: 1,
      block: 0,
      session: 0,
    });
    expect(replace.status).toBe(200);
  });

  test("OpenAPI documenta las rutas y el DTO ProgressPhoto", () => {
    const doc = openApiDocument() as {
      paths: Record<string, Record<string, unknown>>;
      components: { schemas: Record<string, unknown> };
    };
    expect(doc.paths["/api/progress-photos"].get).toBeTruthy();
    expect(doc.paths["/api/progress-photos"].post).toBeTruthy();
    expect(doc.paths["/api/progress-photos/{id}"].get).toBeTruthy();
    expect(doc.paths["/api/progress-photos/{id}"].delete).toBeTruthy();
    expect(doc.components.schemas.ProgressPhoto).toBeTruthy();
  });
});

describe("repositorios: memoria, archivo y Blob privado", () => {
  test("memoria y archivo persisten y borran por cuenta", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hst-progress-"));
    try {
      const file = join(dir, "db.json");
      const repo = new FileRepository(file);
      await repo.saveProgressPhoto("demo:a", { meta: meta(), data: Buffer.from("webp") });
      await repo.saveProgressPhoto("demo:b", { meta: meta(), data: Buffer.from("otro") });
      const reopened = new FileRepository(file);
      expect((await reopened.listProgressPhotos("demo:a")).map((p) => p.id)).toEqual(["c1-s0"]);
      expect((await reopened.getProgressPhoto("demo:a", "c1-s0"))?.data.toString()).toBe("webp");
      expect(await reopened.deleteProgressPhoto("demo:a", "c1-s0")).toBe(true);
      expect(await reopened.deleteProgressPhoto("demo:a", "c1-s0")).toBe(false);
      await reopened.deleteAllProgressPhotos("demo:b");
      expect(await reopened.listProgressPhotos("demo:b")).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("Blob: índice + WebP privado por hueco, con nombre del servidor", async () => {
    class FakeBlob implements BlobClient {
      store = new Map<string, string>();
      bytes = new Map<string, Buffer>();
      async get(p: string) { return this.store.get(p) ?? null; }
      async put(p: string, body: string) { this.store.set(p, body); }
      async del(p: string) { this.store.delete(p); this.bytes.delete(p); }
      async getBytes(p: string) { return this.bytes.get(p) ?? null; }
      async putBytes(p: string, body: Buffer) { this.bytes.set(p, body); }
    }
    const fake = new FakeBlob();
    const repo = new BlobRepository(fake);
    await repo.saveProgressPhoto("demo:stefano", { meta: meta(), data: Buffer.from("webp") });
    await repo.saveProgressPhoto("demo:stefano", {
      meta: meta({ id: "c1-s17", block: 2, session: 17 }),
      data: Buffer.from("final"),
    });
    expect([...fake.bytes.keys()].sort()).toEqual([
      "hst-quest/progress/demo_stefano/c1-s0.webp",
      "hst-quest/progress/demo_stefano/c1-s17.webp",
    ]);
    expect([...fake.store.keys()]).toEqual(["hst-quest/progress/demo_stefano/index.json"]);
    expect((await repo.listProgressPhotos("demo:stefano")).length).toBe(2);
    expect((await repo.getProgressPhoto("demo:stefano", "c1-s17"))?.data.toString()).toBe("final");
    expect(await repo.getProgressPhoto("nadie", "c1-s0")).toBeNull();
    expect(await repo.deleteProgressPhoto("demo:stefano", "c1-s0")).toBe(true);
    expect((await repo.listProgressPhotos("demo:stefano")).map((p) => p.id)).toEqual(["c1-s17"]);
    await repo.deleteAllProgressPhotos("demo:stefano");
    expect(fake.bytes.size + fake.store.size).toBe(0);
  });
});

describe("ProgressPhotosStore", () => {
  test("carga una vez, ordena, sustituye por hueco y borra", async () => {
    const payload = {
      photos: [meta({ id: "c1-s17", block: 2, session: 17 }), meta()],
    };
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => payload,
    }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const store = new ProgressPhotosStore();
      await store.load();
      await store.load(); // segunda vez: reutiliza, sin red
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(store.sorted.map((p) => p.id)).toEqual(["c1-s0", "c1-s17"]);
      expect(store.photoFor(1, 17)?.id).toBe("c1-s17");
      expect(store.photoFor(1, 3)).toBeNull();
      store.upsert(meta({ url: "/api/progress-photos/c1-s0?v=2" }));
      expect(store.photos).toHaveLength(2);
      expect(store.photoFor(1, 0)?.url).toContain("v=2");
      store.remove("c1-s0");
      expect(store.sorted.map((p) => p.id)).toEqual(["c1-s17"]);
      store.clear();
      expect(store.loaded).toBe(false);
      expect(store.photos).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("error de carga queda visible y se puede reintentar con force", async () => {
    let fail = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        fail
          ? { ok: false, status: 500, json: async () => ({ error: { code: "X", message: "Fallo" } }) }
          : { ok: true, status: 200, json: async () => ({ photos: [] }) }
      )
    );
    try {
      const store = new ProgressPhotosStore();
      await store.load();
      expect(store.loadError).toBe("Fallo");
      expect(store.loaded).toBe(false);
      fail = false;
      await store.load(true);
      expect(store.loadError).toBeNull();
      expect(store.loaded).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
