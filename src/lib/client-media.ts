/**
 * Traitement des fichiers dans le navigateur, avant l'envoi direct au stockage :
 * miniature (galerie) et version web 2048 px (Centris, lightbox) pour les images,
 * image d'aperçu pour les vidéos. Aucun traitement côté serveur.
 */

export type Prepared = {
  file: File;
  width?: number;
  height?: number;
  thumb: Blob | null;
  web: Blob | null;
};

const THUMB_MAX = 720;
const WEB_MAX = 2048;
const RESIZABLE = /^image\/(jpeg|png|webp|gif|bmp|avif)$/;

async function toJpeg(source: CanvasImageSource, w: number, h: number, max: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff"; // fond blanc pour les PNG transparents (plans)
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, cw, ch);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", quality));
}

async function prepareImage(file: File): Promise<Prepared> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = bmp;
    const thumb = await toJpeg(bmp, width, height, THUMB_MAX, 0.8);
    // Pas de version web si l'original est déjà petit.
    const web = Math.max(width, height) > WEB_MAX * 1.1 || file.size > 3_000_000 ? await toJpeg(bmp, width, height, WEB_MAX, 0.86) : null;
    bmp.close();
    return { file, width, height, thumb, web };
  } catch {
    return { file, thumb: null, web: null }; // format non lisible par le navigateur (HEIC, RAW…)
  }
}

async function prepareVideo(file: File): Promise<Prepared> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("vidéo illisible"));
      setTimeout(() => reject(new Error("délai")), 15000);
    });
    video.currentTime = Math.min(1.5, (video.duration || 2) / 3);
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve();
      setTimeout(() => reject(new Error("délai")), 15000);
    });
    const thumb = await toJpeg(video, video.videoWidth, video.videoHeight, THUMB_MAX, 0.8);
    return { file, width: video.videoWidth, height: video.videoHeight, thumb, web: null };
  } catch {
    return { file, thumb: null, web: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareFile(file: File): Promise<Prepared> {
  if (RESIZABLE.test(file.type)) return prepareImage(file);
  if (file.type.startsWith("video/")) return prepareVideo(file);
  return { file, thumb: null, web: null };
}

/** PUT direct vers une URL présignée, avec progression. */
export function putWithProgress(url: string, body: Blob, contentType: string, onProgress?: (loaded: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType || "application/octet-stream");
    xhr.upload.onprogress = (e) => onProgress?.(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Erreur ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Connexion interrompue"));
    xhr.send(body);
  });
}
