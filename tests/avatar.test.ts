/*
 * Tests de la foto del héroe (regla del proyecto: todo cambio crea sus
 * tests): magic bytes, límites, re-codificación sin EXIF, endpoints
 * securizados, precedencia foto propia > foto de Google > iniciales y
 * persistencia Blob. El flujo se prueba igual en demo que con Google
 * (el claim `picture` de Google se simula en el repositorio, porque el
 * Client ID aún no está creado).
 */
import assert from "node:assert/strict";
import type { Server } from "node:http";
import sharp from "sharp";
import { afterAll as after, beforeAll as before, describe, expect, test } from "vitest";
import {
  AVATAR_MAX_BYTES,
  processAvatarUpload,
  sniffImageFormat,
} from "../server/avatar.ts";
import { createApp } from "../server/app.ts";
import type { AvatarDto, UserDto } from "../server/dtos.ts";
import { openApiDocument } from "../server/openapi.ts";
import { BlobRepository, MemoryRepository, type BlobClient } from "../server/repository.ts";

/** Imagen de prueba generada con sharp (sin archivos en el repo). */
async function testImage(
  format: "png" | "jpeg" | "webp",
  width = 800,
  height = 600,
  withExif = false
): Promise<Buffer> {
  let img = sharp({
    create: { width, height, channels: 3, background: { r: 255, g: 122, b: 0 } },
  });
  if (withExif) {
    img = img.withMetadata({ orientation: 6 }).withExif({ IFD0: { Copyright: "Foto de prueba" } });
  }
  return img.toFormat(format).toBuffer();
}

describe("sniffImageFormat: magic bytes, no extensión ni Content-Type", () => {
  test("detecta JPEG, PNG y WebP reales", async () => {
    expect(sniffImageFormat(await testImage("jpeg"))).toBe("jpeg");
    expect(sniffImageFormat(await testImage("png"))).toBe("png");
    expect(sniffImageFormat(await testImage("webp"))).toBe("webp");
  });

  test("rechaza texto, SVG, GIF y buffers cortos disfrazados de foto", () => {
    expect(sniffImageFormat(Buffer.from("esto no es una foto.jpg"))).toBeNull();
    expect(sniffImageFormat(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffImageFormat(Buffer.from("GIF89a....", "ascii"))).toBeNull();
    expect(sniffImageFormat(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(sniffImageFormat(Buffer.alloc(0))).toBeNull();
  });
});

describe("processAvatarUpload: validación y optimización en servidor", () => {
  test("PNG apaisado se re-codifica a WebP cuadrado 512×512", async () => {
    const out = await processAvatarUpload(await testImage("png", 1200, 700));
    expect(out.contentType).toBe("image/webp");
    expect(out.width).toBe(512);
    expect(out.height).toBe(512);
    expect(sniffImageFormat(out.data)).toBe("webp");
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
  });

  test("el EXIF (orientación, GPS) no sobrevive a la re-codificación", async () => {
    const original = await testImage("jpeg", 800, 600, true);
    expect((await sharp(original).metadata()).exif).toBeTruthy();
    const out = await processAvatarUpload(original);
    const meta = await sharp(out.data).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  test("rechaza vacío, tipo no admitido, dañada, pequeña y gigante", async () => {
    await expect(processAvatarUpload(Buffer.alloc(0))).rejects.toMatchObject({ status: 400, code: "AVATAR_EMPTY" });
    await expect(processAvatarUpload(Buffer.from("hola"))).rejects.toMatchObject({
      status: 415,
      code: "AVATAR_UNSUPPORTED_TYPE",
    });
    const truncated = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)]);
    await expect(processAvatarUpload(truncated)).rejects.toMatchObject({ status: 400 });
    await expect(processAvatarUpload(await testImage("png", 32, 32))).rejects.toMatchObject({
      status: 400,
      code: "AVATAR_TOO_SMALL",
    });
    const huge = Buffer.alloc(AVATAR_MAX_BYTES + 1);
    huge[0] = 0xff; huge[1] = 0xd8; huge[2] = 0xff;
    await expect(processAvatarUpload(huge)).rejects.toMatchObject({ status: 413, code: "AVATAR_TOO_LARGE" });
  });
});

describe("endpoints /api/avatar securizados (demo y Google)", () => {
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
    assert.equal(res.status, 200);
    return (res.headers.get("set-cookie") || "").split(";")[0];
  }

  function upload(cookie: string, data: Buffer, type = "image/png", filename = "foto.png") {
    const form = new FormData();
    form.append("avatar", new Blob([new Uint8Array(data)], { type }), filename);
    return fetch(`${base}/api/avatar`, { method: "POST", headers: { cookie }, body: form });
  }

  test("sin sesión: subir, leer y borrar devuelven 401 uniforme", async () => {
    const form = new FormData();
    form.append("avatar", new Blob([new Uint8Array(await testImage("png"))], { type: "image/png" }), "f.png");
    for (const init of [
      { method: "POST", body: form },
      { method: "GET" },
      { method: "DELETE" },
    ] as RequestInit[]) {
      const res = await fetch(`${base}/api/avatar`, init);
      expect(res.status).toBe(401);
      expect((await res.json()).error.code).toBe("UNAUTHORIZED");
    }
  });

  test("demo: subir, servir solo al dueño, ETag y borrar", async () => {
    const cookie = await demoCookie("Heroe Demo Foto");
    // Sin foto: 404 y avatarUrl null (placeholder con iniciales en cliente)
    expect((await fetch(`${base}/api/avatar`, { headers: { cookie } })).status).toBe(404);
    let me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.avatarUrl).toBeNull();
    expect(me.user.picture).toBeNull();

    const up = await upload(cookie, await testImage("png", 900, 900));
    expect(up.status).toBe(200);
    const { avatar } = (await up.json()) as { avatar: AvatarDto };
    expect(avatar.contentType).toBe("image/webp");
    expect(avatar.width).toBe(512);
    expect(avatar.url).toMatch(/^\/api\/avatar\?v=\d+$/);

    me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.avatarUrl).toBe(avatar.url);

    const get = await fetch(`${base}${avatar.url}`, { headers: { cookie } });
    expect(get.status).toBe(200);
    expect(get.headers.get("content-type")).toContain("image/webp");
    expect(get.headers.get("cache-control")).toContain("private");
    expect(get.headers.get("x-content-type-options")).toBe("nosniff");
    const bytes = Buffer.from(await get.arrayBuffer());
    expect(sniffImageFormat(bytes)).toBe("webp");

    const etag = get.headers.get("etag")!;
    const cached = await fetch(`${base}/api/avatar`, {
      headers: { cookie, "if-none-match": etag },
    });
    expect(cached.status).toBe(304);

    // Otra cuenta no ve la foto: se sirve solo a su dueño.
    const other = await demoCookie("Otra Cuenta Foto");
    expect((await fetch(`${base}/api/avatar`, { headers: { cookie: other } })).status).toBe(404);

    const del = await fetch(`${base}/api/avatar`, { method: "DELETE", headers: { cookie } });
    expect(del.status).toBe(200);
    expect((await fetch(`${base}/api/avatar`, { headers: { cookie } })).status).toBe(404);
    me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.avatarUrl).toBeNull();
  });

  test("Google: picture por defecto, la propia manda y al quitarla vuelve la de Google", async () => {
    const cookie = await demoCookie("Heroe Google Simulado");
    const me0 = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    // Simula el login con Google: el claim picture queda en el perfil.
    const googlePicture = "https://lh3.googleusercontent.com/a/foto-de-google";
    await repo.upsertUser({ ...(me0.user as UserDto), provider: "google", picture: googlePicture });

    let me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.picture).toBe(googlePicture); // por defecto, la de Google
    expect(me.user.avatarUrl).toBeNull();

    const up = await upload(cookie, await testImage("jpeg", 700, 700), "image/jpeg", "mi-foto.jpg");
    expect(up.status).toBe(200);
    me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.avatarUrl).toMatch(/^\/api\/avatar\?v=/); // la propia manda
    expect(me.user.picture).toBe(googlePicture); // la de Google se conserva

    await fetch(`${base}/api/avatar`, { method: "DELETE", headers: { cookie } });
    me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
    expect(me.user.avatarUrl).toBeNull();
    expect(me.user.picture).toBe(googlePicture); // vuelve la de Google
  });

  test("tipo falso, sin campo y archivo gigante: errores uniformes", async () => {
    const cookie = await demoCookie("Heroe Errores Foto");
    // Texto disfrazado de JPEG por nombre y Content-Type: 415 por magic bytes
    const fake = await upload(cookie, Buffer.from("no soy una foto"), "image/jpeg", "foto.jpg");
    expect(fake.status).toBe(415);
    expect((await fake.json()).error.code).toBe("AVATAR_UNSUPPORTED_TYPE");

    const empty = await fetch(`${base}/api/avatar`, {
      method: "POST",
      headers: { cookie },
      body: new FormData(),
    });
    expect(empty.status).toBe(400);
    expect((await empty.json()).error.code).toBe("AVATAR_MISSING");

    const huge = Buffer.alloc(AVATAR_MAX_BYTES + 1024);
    huge[0] = 0xff; huge[1] = 0xd8; huge[2] = 0xff;
    const tooBig = await upload(cookie, huge, "image/jpeg", "gigante.jpg");
    expect(tooBig.status).toBe(413);
    expect((await tooBig.json()).error.code).toBe("AVATAR_TOO_LARGE");
  });

  test("OpenAPI documenta /api/avatar y el DTO Avatar", () => {
    const doc = openApiDocument() as {
      paths: Record<string, Record<string, unknown>>;
      components: { schemas: Record<string, unknown> };
    };
    expect(doc.paths["/api/avatar"].post).toBeTruthy();
    expect(doc.paths["/api/avatar"].get).toBeTruthy();
    expect(doc.paths["/api/avatar"].delete).toBeTruthy();
    expect(doc.components.schemas.Avatar).toBeTruthy();
  });
});

describe("BlobRepository: foto binaria privada por cuenta", () => {
  class FakeBlob implements BlobClient {
    store = new Map<string, string>();
    bytes = new Map<string, Buffer>();
    async get(p: string) { return this.store.get(p) ?? null; }
    async put(p: string, body: string) { this.store.set(p, body); }
    async del(p: string) { this.store.delete(p); this.bytes.delete(p); }
    async getBytes(p: string) { return this.bytes.get(p) ?? null; }
    async putBytes(p: string, body: Buffer) { this.bytes.set(p, body); }
  }

  test("guarda bytes + metadatos con nombre del servidor y borra ambos", async () => {
    const fake = new FakeBlob();
    const repo = new BlobRepository(fake);
    const meta: AvatarDto = {
      url: "/api/avatar?v=1",
      contentType: "image/webp",
      width: 512,
      height: 512,
      size: 4,
      updatedAt: new Date().toISOString(),
    };
    await repo.saveAvatar("demo:stefano", { meta, data: Buffer.from("webp") });
    expect([...fake.bytes.keys()]).toEqual(["hst-quest/avatars/demo_stefano.webp"]);
    expect([...fake.store.keys()]).toEqual(["hst-quest/avatars/demo_stefano.json"]);
    expect(await repo.getAvatarMeta("demo:stefano")).toEqual(meta);
    expect((await repo.getAvatar("demo:stefano"))?.data.toString()).toBe("webp");
    expect(await repo.getAvatar("nadie")).toBeNull();
    await repo.deleteAvatar("demo:stefano");
    expect(await repo.getAvatar("demo:stefano")).toBeNull();
    expect(fake.bytes.size + fake.store.size).toBe(0);
  });
});
