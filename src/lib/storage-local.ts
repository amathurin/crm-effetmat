import "server-only";
import path from "node:path";

/** Dossier du stockage de développement (voir src/lib/storage.ts). */
export const LOCAL_ROOT = path.resolve(process.cwd(), ".stockage");

/** Chemin disque d'une clé, sans possibilité de sortir du dossier racine. */
export function localPath(key: string): string {
  const p = path.resolve(LOCAL_ROOT, key);
  if (!p.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Clé de stockage invalide");
  return p;
}
