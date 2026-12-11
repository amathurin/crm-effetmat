import { createReadStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { NextRequest } from "next/server";
import { storageDriver, verifyLocalSignature } from "@/lib/storage";
import { localPath } from "@/lib/storage-local";

/**
 * Stockage de développement : imite les URL présignées de R2 sur le disque.
 * Désactivé dès que R2 est configuré.
 */

function check(req: NextRequest, method: "GET" | "PUT", key: string): Response | null {
  if (storageDriver !== "local") return new Response("Not found", { status: 404 });
  const q = req.nextUrl.searchParams;
  const ok =
    q.get("m") === method &&
    verifyLocalSignature(method, key, Number(q.get("e")), q.get("d") ?? "", q.get("s") ?? "");
  return ok ? null : new Response("Lien expiré ou invalide", { status: 403 });
}

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".gif": "image/gif", ".pdf": "application/pdf", ".mp4": "video/mp4", ".mov": "video/quicktime",
  ".m4v": "video/mp4", ".webm": "video/webm",
};

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/stockage/[...key]">) {
  const key = (await ctx.params).key.join("/");
  const denied = check(req, "PUT", key);
  if (denied) return denied;
  if (!req.body) return new Response("Corps vide", { status: 400 });
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), createWriteStream(file));
  return new Response(null, { status: 200 });
}

export async function GET(req: NextRequest, ctx: RouteContext<"/api/stockage/[...key]">) {
  const key = (await ctx.params).key.join("/");
  const denied = check(req, "GET", key);
  if (denied) return denied;
  const file = localPath(key);
  const info = await stat(file).catch(() => null);
  if (!info) return new Response("Introuvable", { status: 404 });

  const headers = new Headers({
    "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  });
  const disposition = req.nextUrl.searchParams.get("d");
  if (disposition) headers.set("Content-Disposition", disposition);

  // Lecture partielle (lecteur vidéo).
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
    headers.set("Content-Length", String(end - start + 1));
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers });
  }
  headers.set("Content-Length", String(info.size));
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers });
}
