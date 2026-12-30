import { describe, expect, test } from "vitest";
import { runHardReset, HARD_RESET_BACKUP_PREFIX } from "../server/hard-reset";
import type { BackupClient } from "../server/backup";

function fakeClient(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial).map(([k, v]) => [k, Buffer.from(v)]));
  const client: BackupClient = {
    async list(prefix) {
      return [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
    async getBytes(pathname) {
      return store.get(pathname) ?? null;
    },
    async putBytes(pathname, body) {
      store.set(pathname, Buffer.from(body));
    },
    async del(pathname) {
      store.delete(pathname);
    },
  };
  return { client, store };
}

const seed = {
  "hst-quest/users/a.json": '{"id":"a"}',
  "hst-quest/users/b.json": '{"id":"b"}',
  "hst-quest/states/a.json": '{"xp":100}',
  "hst-quest/states/b.json": '{"xp":50}',
  "hst-quest/avatars/a.webp": "foto",
  "hst-quest/progress/a/index.json": "[]",
  "hst-quest/progress/a/c1-s1.webp": "progreso",
  "hst-quest/shares/abc.json": "{}",
  "hst-quest/shares-index/a.json": '["abc"]',
};

describe("hard reset con copia previa verificada", () => {
  test("dry-run cuenta sin borrar ni copiar", async () => {
    const { client, store } = fakeClient(seed);
    const result = await runHardReset(client, { dryRun: true });
    expect(result.before).toMatchObject({ accounts: 2, states: 2, totalFiles: 9 });
    expect(result.deletedFiles).toBe(0);
    expect(store.size).toBe(9);
  });

  test("ejecuta: copia todo, verifica y borra solo progreso", async () => {
    const { client, store } = fakeClient(seed);
    const result = await runHardReset(client, { dryRun: false });
    expect(result.verified).toBe(true);
    expect(result.backedUpFiles).toBe(9);
    expect(result.after).toMatchObject({ accounts: 2, states: 0, progressFiles: 0, shareFiles: 0, avatarFiles: 1 });
    // Cuenta y foto de perfil se conservan; la copia guarda el estado.
    expect(store.has("hst-quest/users/a.json")).toBe(true);
    expect(store.has("hst-quest/avatars/a.webp")).toBe(true);
    expect(store.get(`${HARD_RESET_BACKUP_PREFIX}hst-quest/states/a.json`)?.toString()).toBe('{"xp":100}');
    expect(store.has(`${HARD_RESET_BACKUP_PREFIX}manifest.json`)).toBe(true);
  });

  test("idempotente: reejecutar no sobrescribe la copia ni borra cuentas", async () => {
    const { client, store } = fakeClient(seed);
    await runHardReset(client, { dryRun: false });
    const again = await runHardReset(client, { dryRun: false });
    expect(again.deletedFiles).toBe(0);
    expect(again.after?.accounts).toBe(2);
    expect(store.get(`${HARD_RESET_BACKUP_PREFIX}hst-quest/states/a.json`)?.toString()).toBe('{"xp":100}');
  });
});
