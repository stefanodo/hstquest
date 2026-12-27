import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { QuestStateDto, UserDto } from "./dtos.js";

/**
 * Capa de repositorio. En Vercel: Blob privado si el store está conectado
 * (BLOB_READ_WRITE_TOKEN). En Docker: archivo JSON si DATA_FILE está
 * definido. Sin nada: memoria (demo/local). La interfaz permite cambiar
 * a Postgres sin tocar los endpoints.
 */
export interface Repository {
  getUser(id: string): Promise<UserDto | null>;
  upsertUser(user: UserDto): Promise<UserDto>;
  getState(userId: string): Promise<QuestStateDto | null>;
  saveState(userId: string, state: QuestStateDto): Promise<QuestStateDto>;
  deleteState(userId: string): Promise<void>;
}

interface DbShape {
  users: Record<string, UserDto>;
  states: Record<string, QuestStateDto>;
}

export class MemoryRepository implements Repository {
  protected db: DbShape = { users: {}, states: {} };

  async getUser(id: string) {
    return this.db.users[id] ?? null;
  }
  async upsertUser(user: UserDto) {
    this.db.users[user.id] = user;
    this.persist();
    return user;
  }
  async getState(userId: string) {
    return this.db.states[userId] ?? null;
  }
  async saveState(userId: string, state: QuestStateDto) {
    this.db.states[userId] = state;
    this.persist();
    return state;
  }
  async deleteState(userId: string) {
    delete this.db.states[userId];
    this.persist();
  }
  protected persist(): void {
    /* memoria: nada que persistir */
  }
}

export class FileRepository extends MemoryRepository {
  constructor(private file: string) {
    super();
    if (existsSync(file)) {
      try {
        this.db = JSON.parse(readFileSync(file, "utf8")) as DbShape;
      } catch {
        this.db = { users: {}, states: {} };
      }
    }
  }
  protected override persist(): void {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.db));
  }
}

export function createRepository(): Repository {
  // Vercel crea BLOB_READ_WRITE_TOKEN (y BLOB_STORE_ID) al conectar el
  // store Blob al proyecto: con él, la persistencia es duradera.
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    return new BlobRepository();
  }
  const file = process.env.DATA_FILE;
  return file ? new FileRepository(file) : new MemoryRepository();
}

/**
 * Persistencia duradera en Vercel Blob (store privado). En el plan Hobby
 * Blob es gratuito dentro de sus límites (1 GB, 10.000 operaciones simples
 * y 2.000 avanzadas al mes) y sin facturación por exceso: si se superan,
 * el acceso se bloquea hasta el siguiente ciclo, no se cobra. Un JSON por
 * usuario y por estado evita pisarse entre cuentas. Para escalar más allá
 * de esos límites, implementa esta misma interfaz sobre Postgres.
 */
export interface BlobClient {
  get(pathname: string): Promise<string | null>;
  put(pathname: string, body: string): Promise<void>;
  del(pathname: string): Promise<void>;
}

export const vercelBlobClient: BlobClient = {
  async get(pathname) {
    const { get } = await import("@vercel/blob");
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return new Response(result.stream).text();
  },
  async put(pathname, body) {
    const { put } = await import("@vercel/blob");
    await put(pathname, body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
  },
  async del(pathname) {
    const { del } = await import("@vercel/blob");
    await del(pathname);
  },
};

export class BlobRepository implements Repository {
  constructor(private client: BlobClient = vercelBlobClient) {}

  // Sin encodeURIComponent: el %3A de un id "demo:…" no casa entre put y
  // get en Blob. Se sanea a [a-zA-Z0-9_-], suficiente para ids demo/Google.
  private safe(id: string) {
    return id.replace(/[^a-zA-Z0-9_-]/g, "_");
  }
  private userPath(id: string) {
    return `hst-quest/users/${this.safe(id)}.json`;
  }
  private statePath(userId: string) {
    return `hst-quest/states/${this.safe(userId)}.json`;
  }
  private async read<T>(pathname: string): Promise<T | null> {
    const raw = await this.client.get(pathname);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async getUser(id: string) {
    return this.read<UserDto>(this.userPath(id));
  }
  async upsertUser(user: UserDto) {
    await this.client.put(this.userPath(user.id), JSON.stringify(user));
    return user;
  }
  async getState(userId: string) {
    return this.read<QuestStateDto>(this.statePath(userId));
  }
  async saveState(userId: string, state: QuestStateDto) {
    await this.client.put(this.statePath(userId), JSON.stringify(state));
    return state;
  }
  async deleteState(userId: string) {
    await this.client.del(this.statePath(userId));
  }
}
