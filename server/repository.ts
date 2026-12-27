import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { AvatarDto, QuestStateDto, UserDto } from "./dtos.js";

/**
 * Capa de repositorio. En Vercel: Blob privado si el store está conectado
 * (BLOB_READ_WRITE_TOKEN). En Docker: archivo JSON si DATA_FILE está
 * definido. Sin nada: memoria (demo/local). La interfaz permite cambiar
 * a Postgres sin tocar los endpoints.
 */
/** Foto del héroe guardada: bytes ya optimizados + metadatos. */
export interface StoredAvatar {
  meta: AvatarDto;
  data: Buffer;
}

export interface Repository {
  getUser(id: string): Promise<UserDto | null>;
  upsertUser(user: UserDto): Promise<UserDto>;
  getState(userId: string): Promise<QuestStateDto | null>;
  saveState(userId: string, state: QuestStateDto): Promise<QuestStateDto>;
  deleteState(userId: string): Promise<void>;
  /** Metadatos de la foto del héroe (sin bytes), null si no hay foto. */
  getAvatarMeta(userId: string): Promise<AvatarDto | null>;
  getAvatar(userId: string): Promise<StoredAvatar | null>;
  saveAvatar(userId: string, avatar: StoredAvatar): Promise<AvatarDto>;
  deleteAvatar(userId: string): Promise<void>;
}

interface DbShape {
  users: Record<string, UserDto>;
  states: Record<string, QuestStateDto>;
  /** Foto por cuenta en base64 (memoria/archivo; en Blob va binaria). */
  avatars: Record<string, { meta: AvatarDto; data: string }>;
}

export class MemoryRepository implements Repository {
  protected db: DbShape = { users: {}, states: {}, avatars: {} };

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
  async getAvatarMeta(userId: string) {
    return this.db.avatars[userId]?.meta ?? null;
  }
  async getAvatar(userId: string) {
    const rec = this.db.avatars[userId];
    return rec ? { meta: rec.meta, data: Buffer.from(rec.data, "base64") } : null;
  }
  async saveAvatar(userId: string, avatar: StoredAvatar) {
    this.db.avatars[userId] = { meta: avatar.meta, data: avatar.data.toString("base64") };
    this.persist();
    return avatar.meta;
  }
  async deleteAvatar(userId: string) {
    delete this.db.avatars[userId];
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
        const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<DbShape>;
        this.db = { users: parsed.users ?? {}, states: parsed.states ?? {}, avatars: parsed.avatars ?? {} };
      } catch {
        this.db = { users: {}, states: {}, avatars: {} };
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
  /** Bytes binarios (foto del héroe), siempre en el store privado. */
  getBytes(pathname: string): Promise<Buffer | null>;
  putBytes(pathname: string, body: Buffer, contentType: string): Promise<void>;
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
  async getBytes(pathname) {
    const { get } = await import("@vercel/blob");
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  },
  async putBytes(pathname, body, contentType) {
    const { put } = await import("@vercel/blob");
    await put(pathname, body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 60,
    });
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
  // Nombre generado por el servidor, nunca el del archivo del usuario:
  // una foto por cuenta, siempre la misma ruta privada.
  private avatarPath(userId: string) {
    return `hst-quest/avatars/${this.safe(userId)}.webp`;
  }
  private avatarMetaPath(userId: string) {
    return `hst-quest/avatars/${this.safe(userId)}.json`;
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
  async getAvatarMeta(userId: string) {
    return this.read<AvatarDto>(this.avatarMetaPath(userId));
  }
  async getAvatar(userId: string) {
    const meta = await this.getAvatarMeta(userId);
    if (!meta) return null;
    const data = await this.client.getBytes(this.avatarPath(userId));
    return data ? { meta, data } : null;
  }
  async saveAvatar(userId: string, avatar: StoredAvatar) {
    await this.client.putBytes(this.avatarPath(userId), avatar.data, avatar.meta.contentType);
    await this.client.put(this.avatarMetaPath(userId), JSON.stringify(avatar.meta));
    return avatar.meta;
  }
  async deleteAvatar(userId: string) {
    await this.client.del(this.avatarPath(userId));
    await this.client.del(this.avatarMetaPath(userId));
  }
}
