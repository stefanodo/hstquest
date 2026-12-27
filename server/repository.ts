import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { QuestStateDto, UserDto } from "./dtos.js";

/**
 * Capa de repositorio. Hoy: memoria (+ archivo JSON si DATA_FILE está
 * definido, pensado para Docker con volumen). Para producción duradera,
 * implementa esta misma interfaz sobre Postgres sin tocar los endpoints.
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
  const file = process.env.DATA_FILE;
  return file ? new FileRepository(file) : new MemoryRepository();
}
