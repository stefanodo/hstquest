import { createHash } from "node:crypto";
import type { BackupClient } from "./backup.js";

/*
 * Hard reset único de producción (orden de Stefano, 2026-12-30):
 * todos los usuarios vuelven a la configuración inicial para
 * escoger Boost +10/+20 o Pro. Se conservan cuenta, login y foto
 * de perfil; se borran estado/quest, fotos de progreso y enlaces
 * de rutina compartida.
 *
 * Seguridad: dry-run por defecto. Al ejecutar, primero copia TODO
 * el prefijo hst-quest/ a hst-quest-backups/pre-hard-reset-2026-12-30/
 * con manifiesto SHA-256 y verifica la copia releyéndola; si la
 * verificación falla, no borra nada. Idempotente: si el manifiesto
 * ya existe no sobrescribe la copia original, y reejecutar con
 * todo ya borrado no hace daño. Restaurar = copiar de vuelta el
 * prefijo de la copia sobre hst-quest/.
 */
export const HARD_RESET_BACKUP_PREFIX = "hst-quest-backups/pre-hard-reset-2026-12-30/";
const SOURCE_PREFIX = "hst-quest/";
const DELETE_PREFIXES = [
  "hst-quest/states/",
  "hst-quest/progress/",
  "hst-quest/shares/",
  "hst-quest/shares-index/",
];

export interface HardResetCounts {
  accounts: number;
  states: number;
  progressFiles: number;
  shareFiles: number;
  avatarFiles: number;
  totalFiles: number;
}

export interface HardResetResult {
  dryRun: boolean;
  before: HardResetCounts;
  backupPrefix: string;
  backedUpFiles: number;
  verified: boolean;
  deletedFiles: number;
  after: HardResetCounts | null;
}

function countsOf(pathnames: string[]): HardResetCounts {
  const count = (prefix: string) => pathnames.filter((p) => p.startsWith(prefix)).length;
  return {
    accounts: count("hst-quest/users/"),
    states: count("hst-quest/states/"),
    progressFiles: count("hst-quest/progress/"),
    shareFiles: count("hst-quest/shares/") + count("hst-quest/shares-index/"),
    avatarFiles: count("hst-quest/avatars/"),
    totalFiles: pathnames.length,
  };
}

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export async function runHardReset(
  client: BackupClient,
  options: { dryRun: boolean }
): Promise<HardResetResult> {
  const sources = await client.list(SOURCE_PREFIX);
  const before = countsOf(sources);
  if (options.dryRun) {
    return {
      dryRun: true,
      before,
      backupPrefix: HARD_RESET_BACKUP_PREFIX,
      backedUpFiles: 0,
      verified: false,
      deletedFiles: 0,
      after: null,
    };
  }

  const manifestPath = `${HARD_RESET_BACKUP_PREFIX}manifest.json`;
  const existingManifest = await client.getBytes(manifestPath);
  let backedUpFiles = 0;
  if (!existingManifest) {
    const manifest: { path: string; size: number; sha256: string }[] = [];
    for (const pathname of sources) {
      // Legado demo: hay pathnames con %3A que Blob solo sirve
      // decodificados; se prueba ambas formas antes de abortar.
      const bytes =
        (await client.getBytes(pathname)) ??
        (pathname.includes("%") ? await client.getBytes(decodeURIComponent(pathname)) : null);
      if (bytes === null) throw new Error(`Copia abortada: no se pudo leer ${pathname}`);
      await client.putBytes(`${HARD_RESET_BACKUP_PREFIX}${pathname}`, bytes);
      manifest.push({ path: pathname, size: bytes.length, sha256: sha256(bytes) });
    }
    await client.putBytes(
      manifestPath,
      Buffer.from(JSON.stringify({ createdAt: new Date().toISOString(), files: manifest }, null, 2))
    );
    backedUpFiles = manifest.length;
  }

  // Verificación: releer manifiesto y cada copia, hash a hash.
  const manifestBytes = await client.getBytes(manifestPath);
  if (!manifestBytes) throw new Error("Copia no verificable: falta el manifiesto");
  const manifest = JSON.parse(manifestBytes.toString("utf8")) as {
    files: { path: string; size: number; sha256: string }[];
  };
  for (const entry of manifest.files) {
    const copy = await client.getBytes(`${HARD_RESET_BACKUP_PREFIX}${entry.path}`);
    if (!copy || copy.length !== entry.size || sha256(copy) !== entry.sha256) {
      throw new Error(`Copia no verificable en ${entry.path}; no se borra nada`);
    }
  }
  if (!existingManifest) backedUpFiles = manifest.files.length;

  let deletedFiles = 0;
  for (const pathname of sources) {
    if (DELETE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      await client.del(pathname);
      deletedFiles += 1;
    }
  }
  const after = countsOf(await client.list(SOURCE_PREFIX));
  return {
    dryRun: false,
    before,
    backupPrefix: HARD_RESET_BACKUP_PREFIX,
    backedUpFiles,
    verified: true,
    deletedFiles,
    after,
  };
}
