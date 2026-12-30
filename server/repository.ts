import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { AvatarDto, ProgressPhotoDto, QuestStateDto, UserDto } from "./dtos.js";
import type { StoredRoutineShare } from "./routine-share.js";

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

/** Foto de progreso guardada: bytes ya optimizados + metadatos. */
export interface StoredProgressPhoto {
  meta: ProgressPhotoDto;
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
  /** Metadatos de las fotos de progreso de la cuenta, sin bytes. */
  listProgressPhotos(userId: string): Promise<ProgressPhotoDto[]>;
  getProgressPhoto(userId: string, id: string): Promise<StoredProgressPhoto | null>;
  /** Guarda o sustituye la foto de un hueco ciclo+sesión. */
  saveProgressPhoto(userId: string, photo: StoredProgressPhoto): Promise<ProgressPhotoDto>;
  /** Borra una foto; false si no existía. */
  deleteProgressPhoto(userId: string, id: string): Promise<boolean>;
  /** Borra todas las fotos de progreso (al reiniciar la quest). */
  deleteAllProgressPhotos(userId: string): Promise<void>;
  /**
   * Borra la cuenta entera y todos sus datos: usuario, estado de la
   * quest, foto del héroe y fotos de progreso. Sin vuelta atrás;
   * es el derecho de supresión de quien lo solicite en Ajustes.
   */
  deleteAccount(userId: string): Promise<void>;
  /** Guarda un enlace de rutina compartida (estructura sin pesos). */
  saveRoutineShare(share: StoredRoutineShare): Promise<StoredRoutineShare>;
  getRoutineShare(code: string): Promise<StoredRoutineShare | null>;
  /** Revoca un enlace propio; false si no existe o no es suyo. */
  deleteRoutineShare(code: string, ownerId: string): Promise<boolean>;
  /** Borra todos los enlaces de una cuenta (al eliminarla). */
  deleteRoutineSharesOf(userId: string): Promise<void>;
}

interface DbShape {
  users: Record<string, UserDto>;
  states: Record<string, QuestStateDto>;
  /** Foto por cuenta en base64 (memoria/archivo; en Blob va binaria). */
  avatars: Record<string, { meta: AvatarDto; data: string }>;
  /** Fotos de progreso por cuenta y hueco, en base64 (memoria/archivo). */
  progressPhotos: Record<string, Record<string, { meta: ProgressPhotoDto; data: string }>>;
  /** Enlaces de rutina compartida por código. */
  routineShares: Record<string, StoredRoutineShare>;
}

export class MemoryRepository implements Repository {
  protected db: DbShape = { users: {}, states: {}, avatars: {}, progressPhotos: {}, routineShares: {} };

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
  async listProgressPhotos(userId: string) {
    return Object.values(this.db.progressPhotos[userId] ?? {}).map((r) => r.meta);
  }
  async getProgressPhoto(userId: string, id: string) {
    const rec = this.db.progressPhotos[userId]?.[id];
    return rec ? { meta: rec.meta, data: Buffer.from(rec.data, "base64") } : null;
  }
  async saveProgressPhoto(userId: string, photo: StoredProgressPhoto) {
    const byId = (this.db.progressPhotos[userId] ??= {});
    byId[photo.meta.id] = { meta: photo.meta, data: photo.data.toString("base64") };
    this.persist();
    return photo.meta;
  }
  async deleteProgressPhoto(userId: string, id: string) {
    const byId = this.db.progressPhotos[userId];
    if (!byId?.[id]) return false;
    delete byId[id];
    this.persist();
    return true;
  }
  async deleteAllProgressPhotos(userId: string) {
    delete this.db.progressPhotos[userId];
    this.persist();
  }
  async saveRoutineShare(share: StoredRoutineShare) {
    this.db.routineShares[share.code] = share;
    this.persist();
    return share;
  }
  async getRoutineShare(code: string) {
    return this.db.routineShares[code] ?? null;
  }
  async deleteRoutineShare(code: string, ownerId: string) {
    const share = this.db.routineShares[code];
    if (!share || share.ownerId !== ownerId) return false;
    delete this.db.routineShares[code];
    this.persist();
    return true;
  }
  async deleteRoutineSharesOf(userId: string) {
    for (const [code, share] of Object.entries(this.db.routineShares)) {
      if (share.ownerId === userId) delete this.db.routineShares[code];
    }
    this.persist();
  }
  async deleteAccount(userId: string) {
    await this.deleteRoutineSharesOf(userId);
    delete this.db.users[userId];
    delete this.db.states[userId];
    delete this.db.avatars[userId];
    delete this.db.progressPhotos[userId];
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
        this.db = {
          users: parsed.users ?? {},
          states: parsed.states ?? {},
          avatars: parsed.avatars ?? {},
          progressPhotos: parsed.progressPhotos ?? {},
          routineShares: parsed.routineShares ?? {},
        };
      } catch {
        this.db = { users: {}, states: {}, avatars: {}, progressPhotos: {}, routineShares: {} };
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
  // Fotos de progreso: índice de metadatos por cuenta + un WebP privado
  // por hueco. El id ya viene saneado (c<ciclo>-s<sesión>).
  private progressIndexPath(userId: string) {
    return `hst-quest/progress/${this.safe(userId)}/index.json`;
  }
  // Enlaces de rutina: un JSON por código más un índice por
  // cuenta para poder revocarlos/borrarlos con la cuenta. El
  // código ya viene saneado por DTO (base64url).
  private routineSharePath(code: string) {
    return `hst-quest/shares/${code}.json`;
  }
  private routineShareIndexPath(userId: string) {
    return `hst-quest/shares-index/${this.safe(userId)}.json`;
  }
  private progressPhotoPath(userId: string, id: string) {
    return `hst-quest/progress/${this.safe(userId)}/${id}.webp`;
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
  async listProgressPhotos(userId: string) {
    return (await this.read<ProgressPhotoDto[]>(this.progressIndexPath(userId))) ?? [];
  }
  async getProgressPhoto(userId: string, id: string) {
    const meta = (await this.listProgressPhotos(userId)).find((m) => m.id === id);
    if (!meta) return null;
    const data = await this.client.getBytes(this.progressPhotoPath(userId, id));
    return data ? { meta, data } : null;
  }
  async saveProgressPhoto(userId: string, photo: StoredProgressPhoto) {
    await this.client.putBytes(
      this.progressPhotoPath(userId, photo.meta.id),
      photo.data,
      photo.meta.contentType
    );
    const index = (await this.listProgressPhotos(userId)).filter((m) => m.id !== photo.meta.id);
    index.push(photo.meta);
    await this.client.put(this.progressIndexPath(userId), JSON.stringify(index));
    return photo.meta;
  }
  async deleteProgressPhoto(userId: string, id: string) {
    const index = await this.listProgressPhotos(userId);
    if (!index.some((m) => m.id === id)) return false;
    await this.client.del(this.progressPhotoPath(userId, id));
    await this.client.put(
      this.progressIndexPath(userId),
      JSON.stringify(index.filter((m) => m.id !== id))
    );
    return true;
  }
  async deleteAllProgressPhotos(userId: string) {
    const index = await this.listProgressPhotos(userId);
    for (const meta of index) {
      await this.client.del(this.progressPhotoPath(userId, meta.id));
    }
    await this.client.del(this.progressIndexPath(userId));
  }
  async saveRoutineShare(share: StoredRoutineShare) {
    await this.client.put(this.routineSharePath(share.code), JSON.stringify(share));
    const index = (await this.read<string[]>(this.routineShareIndexPath(share.ownerId))) ?? [];
    if (!index.includes(share.code)) index.push(share.code);
    await this.client.put(this.routineShareIndexPath(share.ownerId), JSON.stringify(index));
    return share;
  }
  async getRoutineShare(code: string) {
    return this.read<StoredRoutineShare>(this.routineSharePath(code));
  }
  async deleteRoutineShare(code: string, ownerId: string) {
    const share = await this.getRoutineShare(code);
    if (!share || share.ownerId !== ownerId) return false;
    await this.client.del(this.routineSharePath(code));
    const index = (await this.read<string[]>(this.routineShareIndexPath(ownerId))) ?? [];
    await this.client.put(
      this.routineShareIndexPath(ownerId),
      JSON.stringify(index.filter((c) => c !== code))
    );
    return true;
  }
  async deleteRoutineSharesOf(userId: string) {
    const index = (await this.read<string[]>(this.routineShareIndexPath(userId))) ?? [];
    for (const code of index) {
      await this.client.del(this.routineSharePath(code));
    }
    await this.client.del(this.routineShareIndexPath(userId));
  }
  async deleteAccount(userId: string) {
    await this.deleteRoutineSharesOf(userId);
    // Primero las fotos de progreso (índice + binarios), luego el
    // resto: si algo falla a mitad, la cuenta sigue localizable
    // por su usuario y el borrado puede repetirse.
    await this.deleteAllProgressPhotos(userId);
    await this.deleteAvatar(userId);
    await this.client.del(this.statePath(userId));
    await this.client.del(this.userPath(userId));
  }
}
