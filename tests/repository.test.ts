import { describe, expect, test } from "vitest";
import {
  BlobRepository,
  MemoryRepository,
  createRepository,
  type BlobClient,
} from "../server/repository.js";
import type { QuestStateDto, UserDto } from "../server/dtos.js";

class FakeBlob implements BlobClient {
  store = new Map<string, string>();
  bytes = new Map<string, Buffer>();
  async get(pathname: string) {
    return this.store.get(pathname) ?? null;
  }
  async put(pathname: string, body: string) {
    this.store.set(pathname, body);
  }
  async del(pathname: string) {
    this.store.delete(pathname);
    this.bytes.delete(pathname);
  }
  async getBytes(pathname: string) {
    return this.bytes.get(pathname) ?? null;
  }
  async putBytes(pathname: string, body: Buffer) {
    this.bytes.set(pathname, body);
  }
}

const user: UserDto = {
  id: "demo:stefano",
  name: "Stefano",
  email: null,
  picture: null,
  avatarUrl: null,
  provider: "demo",
};
const state = { profile: { heroName: "Stefano" } } as unknown as QuestStateDto;

describe("BlobRepository", () => {
  test("guarda y lee usuario y estado en rutas separadas por cuenta", async () => {
    const fake = new FakeBlob();
    const repo = new BlobRepository(fake);
    await repo.upsertUser(user);
    await repo.saveState(user.id, state);
    expect(await repo.getUser(user.id)).toEqual(user);
    expect(await repo.getState(user.id)).toEqual(state);
    expect([...fake.store.keys()].sort()).toEqual([
      "hst-quest/states/demo_stefano.json",
      "hst-quest/users/demo_stefano.json",
    ]);
  });

  test("cuenta sin datos devuelve null y JSON corrupto también", async () => {
    const fake = new FakeBlob();
    const repo = new BlobRepository(fake);
    expect(await repo.getUser("nadie")).toBeNull();
    expect(await repo.getState("nadie")).toBeNull();
    fake.store.set("hst-quest/states/roto.json", "{no-json");
    expect(await repo.getState("roto")).toBeNull();
  });

  test("deleteState borra solo el estado, no el usuario", async () => {
    const repo = new BlobRepository(new FakeBlob());
    await repo.upsertUser(user);
    await repo.saveState(user.id, state);
    await repo.deleteState(user.id);
    expect(await repo.getState(user.id)).toBeNull();
    expect(await repo.getUser(user.id)).toEqual(user);
  });

  test("una segunda instancia lee lo que guardó la primera (duradero)", async () => {
    const fake = new FakeBlob();
    await new BlobRepository(fake).saveState(user.id, state);
    expect(await new BlobRepository(fake).getState(user.id)).toEqual(state);
  });
});

describe("createRepository", () => {
  test("con token de Blob usa BlobRepository; sin nada, memoria", () => {
    const prev = { ...process.env };
    try {
      delete process.env.BLOB_READ_WRITE_TOKEN;
      delete process.env.BLOB_STORE_ID;
      delete process.env.DATA_FILE;
      expect(createRepository()).toBeInstanceOf(MemoryRepository);
      process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
      expect(createRepository()).toBeInstanceOf(BlobRepository);
    } finally {
      process.env = prev;
    }
  });
});
