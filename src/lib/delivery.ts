import "server-only";
import { randomBytes } from "node:crypto";
import type { DeliveryCategory, DeliveryFile } from "@prisma/client";
import { deliveryCategoryLabel } from "@/lib/labels";
import { presignGet } from "@/lib/storage";

export const CATEGORY_ORDER: DeliveryCategory[] = ["PHOTOS", "VIDEO", "PLAN", "OTHER"];

/** Jeton de lien public, non devinable (128 bits). */
export function newToken(): string {
  return randomBytes(16).toString("base64url");
}

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function deliveryUrl(token: string): string {
  return `${appUrl()}/livraison/${token}`;
}

export function clientPortalUrl(token: string): string {
  return `${appUrl()}/espace-client/${token}`;
}

/** Nom de fichier sûr pour une clé de stockage (le nom d'origine est gardé en base). */
export function safeName(filename: string): string {
  const base = filename.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").slice(-120) || "fichier";
}

export function fileKeys(deliveryId: string, fileId: string, filename: string) {
  const root = `livraisons/${deliveryId}/${fileId}`;
  return {
    key: `${root}/${safeName(filename)}`,
    thumbKey: `${root}/miniature.jpg`,
    webKey: `${root}/web.jpg`,
  };
}

export function isImage(f: Pick<DeliveryFile, "contentType">) {
  return f.contentType.startsWith("image/");
}
export function isVideo(f: Pick<DeliveryFile, "contentType">) {
  return f.contentType.startsWith("video/");
}

/** Nom du fichier « version web » proposé au téléchargement. */
export function webFilename(filename: string): string {
  return filename.replace(/\.[^.]+$/, "") + "-web.jpg";
}

export type GalleryFile = {
  id: string;
  filename: string;
  size: number;
  kind: "image" | "video" | "pdf" | "file";
  width: number | null;
  height: number | null;
  thumbUrl: string | null;
  viewUrl: string;
  downloadUrl: string;
  webUrl: string | null;
  webDownloadUrl: string | null;
  webFilename: string | null;
};

export type GallerySection = {
  category: DeliveryCategory;
  label: string;
  files: GalleryFile[];
};

/** Prépare les sections de la galerie avec des URL de lecture signées (24 h). */
export async function gallerySections(files: DeliveryFile[]): Promise<GallerySection[]> {
  const ready = files.filter((f) => f.status === "READY");
  const sections: GallerySection[] = [];
  for (const category of CATEGORY_ORDER) {
    const list = ready
      .filter((f) => f.category === category)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.filename.localeCompare(b.filename, "fr", { numeric: true }));
    if (!list.length) continue;
    sections.push({
      category,
      label: deliveryCategoryLabel[category],
      files: await Promise.all(list.map(galleryFile)),
    });
  }
  return sections;
}

async function galleryFile(f: DeliveryFile): Promise<GalleryFile> {
  const kind = isImage(f) ? "image" : isVideo(f) ? "video" : f.contentType === "application/pdf" ? "pdf" : "file";
  const [thumbUrl, viewUrl, downloadUrl, webUrl, webDownloadUrl] = await Promise.all([
    f.thumbKey ? presignGet(f.thumbKey) : Promise.resolve(null),
    presignGet(f.webKey ?? f.key),
    presignGet(f.key, { downloadAs: f.filename }),
    f.webKey ? presignGet(f.webKey) : Promise.resolve(null),
    f.webKey ? presignGet(f.webKey, { downloadAs: webFilename(f.filename) }) : Promise.resolve(null),
  ]);
  return {
    id: f.id,
    filename: f.filename,
    size: Number(f.size),
    kind,
    width: f.width,
    height: f.height,
    thumbUrl,
    viewUrl,
    downloadUrl,
    webUrl,
    webDownloadUrl,
    webFilename: f.webKey ? webFilename(f.filename) : null,
  };
}
