import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AwsClient } from "aws4fetch";

/**
 * Stockage objet des livraisons.
 *
 * - Production : Cloudflare R2 (API compatible S3). Le navigateur envoie et
 *   télécharge directement via des URL présignées : les fichiers ne transitent
 *   jamais par Vercel (limite de 4,5 Mo par requête).
 * - Développement sans clés R2 : dossier local `.stockage/`, servi par la route
 *   /api/stockage avec des URL signées (HMAC) au même format d'usage.
 */

// Valeurs nettoyées : un retour à la ligne collé avec une clé casse la signature.
const env = (name: string) => process.env[name]?.trim() || undefined;

const R2 = {
  accountId: env("R2_ACCOUNT_ID"),
  accessKeyId: env("R2_ACCESS_KEY_ID"),
  secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
  bucket: env("R2_BUCKET"),
};

export const storageDriver: "r2" | "local" =
  R2.accountId && R2.accessKeyId && R2.secretAccessKey && R2.bucket ? "r2" : "local";

/** Le stockage local n'existe pas sur Vercel (système de fichiers en lecture seule). */
export const storageReady = storageDriver === "r2" || !process.env.VERCEL;

const aws =
  storageDriver === "r2"
    ? new AwsClient({
        accessKeyId: R2.accessKeyId!,
        secretAccessKey: R2.secretAccessKey!,
        service: "s3",
        region: "auto",
      })
    : null;

function objectUrl(key: string): URL {
  const path = key.split("/").map(encodeURIComponent).join("/");
  return new URL(`https://${R2.accountId}.r2.cloudflarestorage.com/${R2.bucket}/${path}`);
}

// ---------------------------------------------------------------------------
// Signature locale (développement)
// ---------------------------------------------------------------------------

function localSecret(): string {
  return process.env.AUTH_SECRET ?? "dev-secret";
}

export function localSignature(method: string, key: string, expires: number, disposition: string): string {
  return createHmac("sha256", localSecret())
    .update(`${method}\n${key}\n${expires}\n${disposition}`)
    .digest("base64url");
}

export function verifyLocalSignature(
  method: string,
  key: string,
  expires: number,
  disposition: string,
  sig: string,
): boolean {
  if (!Number.isFinite(expires) || expires < Date.now() / 1000) return false;
  const expected = Buffer.from(localSignature(method, key, expires, disposition));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function localUrl(method: "GET" | "PUT", key: string, ttlSec: number, disposition = ""): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const qs = new URLSearchParams({ e: String(exp), m: method, s: localSignature(method, key, exp, disposition) });
  if (disposition) qs.set("d", disposition);
  return `/api/stockage/${key.split("/").map(encodeURIComponent).join("/")}?${qs}`;
}

// ---------------------------------------------------------------------------
// API commune
// ---------------------------------------------------------------------------

/** URL d'envoi direct depuis le navigateur (PUT du fichier brut). */
export async function presignPut(key: string, ttlSec = 6 * 3600): Promise<string> {
  if (!aws) return localUrl("PUT", key, ttlSec);
  const url = objectUrl(key);
  url.searchParams.set("X-Amz-Expires", String(ttlSec));
  const signed = await aws.sign(new Request(url, { method: "PUT" }), { aws: { signQuery: true } });
  return signed.url;
}

/**
 * URL de lecture. `downloadAs` force le téléchargement sous ce nom de fichier
 * (Content-Disposition: attachment) ; sinon le fichier s'affiche dans le navigateur.
 */
export async function presignGet(key: string, opts: { downloadAs?: string; ttlSec?: number } = {}): Promise<string> {
  const ttl = opts.ttlSec ?? 24 * 3600;
  const disposition = opts.downloadAs ? contentDisposition(opts.downloadAs) : "";
  if (!aws) return localUrl("GET", key, ttl, disposition);
  const url = objectUrl(key);
  url.searchParams.set("X-Amz-Expires", String(ttl));
  if (disposition) url.searchParams.set("response-content-disposition", disposition);
  const signed = await aws.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
  return signed.url;
}

export async function deleteObjects(keys: string[]): Promise<void> {
  if (!keys.length) return;
  if (!aws) {
    const { rm } = await import("node:fs/promises");
    const { localPath } = await import("./storage-local");
    await Promise.all(keys.map((k) => rm(localPath(k), { force: true })));
    return;
  }
  // Suppression unitaire : suffisant pour quelques centaines de fichiers.
  const queue = [...keys];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let k = queue.shift(); k; k = queue.shift()) {
        const res = await aws.fetch(objectUrl(k), { method: "DELETE" });
        if (!res.ok && res.status !== 404) console.error("R2 delete failed", k, res.status);
      }
    }),
  );
}

export function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
