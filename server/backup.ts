/*
 * Copia de seguridad diaria automática de los datos.
 *
 * Un cron de Vercel (vercel.json, cada día a las 03:00 UTC) llama a
 * GET /api/cron/backup. La ruta exige el secreto CRON_SECRET que
 * Vercel manda como Bearer cuando la variable existe en el
 * proyecto; sin secreto configurado responde 503 y no copia nada.
 *
 * La copia duplica todo el prefijo hst-quest/ del store Blob
 * privado (usuarios, estados, fotos del héroe y de progreso) bajo
 * hst-quest-backups/<fecha>/, en el mismo store privado: nunca
 * sale a una URL pública. Retención: se borran las copias de más
 * de 14 días. Reejecutar el mismo día sobrescribe su copia, sin
 * duplicar. Restaurar es copiar de vuelta el prefijo de la fecha
 * elegida sobre hst-quest/.
 */

export interface BackupClient {
  list(prefix: string): Promise<string[]>;
  getBytes(pathname: string): Promise<Buffer | null>;
  putBytes(pathname: string, body: Buffer): Promise<void>;
  del(pathname: string): Promise<void>;
}

export const BACKUP_RETENTION_DAYS = 14;
const SOURCE_PREFIX = "hst-quest/";
const BACKUP_PREFIX = "hst-quest-backups/";

export const vercelBackupClient: BackupClient = {
  async list(prefix) {
    const { list } = await import("@vercel/blob");
    const pathnames: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      pathnames.push(...page.blobs.map((b) => b.pathname));
      cursor = page.cursor;
    } while (cursor);
    return pathnames;
  },
  async getBytes(pathname) {
    const { get, list } = await import("@vercel/blob");
    let result = await get(pathname, { access: "private", useCache: false });
    if ((!result || result.statusCode !== 200 || !result.stream) && pathname.includes("%")) {
      // Legado demo con %3A en el pathname: por ruta no se sirve,
      // pero sí por la URL que devuelve list().
      const dir = pathname.slice(0, pathname.lastIndexOf("/") + 1);
      const page = await list({ prefix: dir, limit: 1000 });
      const blob = page.blobs.find((b) => b.pathname === pathname);
      if (blob) result = await get(blob.url, { access: "private", useCache: false });
    }
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  },
  async putBytes(pathname, body) {
    const { put } = await import("@vercel/blob");
    await put(pathname, body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
  },
  async del(pathname) {
    const { del } = await import("@vercel/blob");
    await del(pathname);
  },
};

export interface BackupResult {
  date: string;
  copied: number;
  pruned: number;
}

export async function runDailyBackup(
  client: BackupClient = vercelBackupClient,
  now: Date = new Date()
): Promise<BackupResult> {
  const date = now.toISOString().slice(0, 10);
  const sources = await client.list(SOURCE_PREFIX);
  let copied = 0;
  for (const pathname of sources) {
    const bytes = await client.getBytes(pathname);
    if (bytes === null) continue;
    await client.putBytes(`${BACKUP_PREFIX}${date}/${pathname}`, bytes);
    copied += 1;
  }

  const cutoff = new Date(now.getTime() - BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  let pruned = 0;
  for (const pathname of await client.list(BACKUP_PREFIX)) {
    const backupDate = pathname.slice(BACKUP_PREFIX.length, BACKUP_PREFIX.length + 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(backupDate) && backupDate < cutoff) {
      await client.del(pathname);
      pruned += 1;
    }
  }
  return { date, copied, pruned };
}
