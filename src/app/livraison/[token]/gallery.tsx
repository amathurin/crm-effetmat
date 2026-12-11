"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, Film, X } from "lucide-react";
import { formatBytes } from "@/lib/bytes";

export type PortalFile = {
  id: string;
  filename: string;
  size: number;
  kind: "image" | "video" | "pdf" | "file";
  thumbUrl: string | null;
  viewUrl: string;
  downloadUrl: string;
  webDownloadUrl: string | null;
  webFilename: string | null;
};

export type PortalSection = {
  category: string;
  label: string;
  files: PortalFile[];
};

type ZipItem = { name: string; url: string; size: number };

type SaveHandle = { createWritable(): Promise<WritableStream> };
type SavePicker = (o: { suggestedName: string; types?: unknown[] }) => Promise<SaveHandle>;

/** Crée le ZIP dans le navigateur : rien ne transite par le serveur. */
function useZip() {
  const [state, setState] = useState<{ busy: boolean; loaded: number; total: number; error: string | null }>({
    busy: false,
    loaded: 0,
    total: 0,
    error: null,
  });

  const run = useCallback(async (zipName: string, items: ZipItem[]) => {
    if (!items.length) return;
    const total = items.reduce((s, i) => s + i.size, 0);
    setState({ busy: true, loaded: 0, total, error: null });

    // Chrome et Edge : écriture directe sur le disque (pas de limite de mémoire).
    // La boîte d'enregistrement doit s'ouvrir avant toute autre attente.
    const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
    let handle: SaveHandle | null = null;
    if (picker) {
      try {
        handle = await picker({ suggestedName: zipName });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") {
          setState((s) => ({ ...s, busy: false }));
          return;
        }
      }
    }

    try {
      const { downloadZip } = await import("client-zip");
      let loaded = 0;
      async function* entries() {
        for (const item of items) {
          const res = await fetch(item.url);
          if (!res.ok || !res.body) throw new Error(`Téléchargement impossible : ${item.name}`);
          const counter = new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, ctrl) {
              loaded += chunk.byteLength;
              setState((s) => ({ ...s, loaded }));
              ctrl.enqueue(chunk);
            },
          });
          yield { name: item.name, input: res.body.pipeThrough(counter), size: item.size || undefined };
        }
      }
      const zip = downloadZip(entries());
      if (handle) {
        await zip.body!.pipeTo(await handle.createWritable());
      } else {
        const blob = await zip.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = zipName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      setState({ busy: false, loaded: total, total, error: null });
    } catch (e) {
      setState((s) => ({
        ...s,
        busy: false,
        error: `${e instanceof Error ? e.message : "Erreur"}. Réessayez, ou téléchargez les fichiers un par un.`,
      }));
    }
  }, []);

  return { ...state, run };
}

function uniqueNames(items: ZipItem[]): ZipItem[] {
  const seen = new Map<string, number>();
  return items.map((i) => {
    const n = seen.get(i.name) ?? 0;
    seen.set(i.name, n + 1);
    return n ? { ...i, name: i.name.replace(/(\.[^.]+)?$/, `-${n + 1}$1`) } : i;
  });
}

function slug(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "fichiers";
}

export function DownloadAll({ title, sections }: { title: string; sections: PortalSection[] }) {
  const zip = useZip();
  const all = sections.flatMap((s) =>
    s.files.map((f) => ({ name: `${s.label}/${f.filename}`, url: f.downloadUrl, size: f.size })),
  );
  return (
    <div>
      <button type="button" className="pt-btn pt-btn-yellow" disabled={zip.busy} onClick={() => zip.run(`${slug(title)}.zip`, uniqueNames(all))}>
        <Download /> {zip.busy ? "Préparation…" : "Tout télécharger"}
      </button>
      <ZipStatus {...zip} />
    </div>
  );
}

function ZipStatus({ busy, loaded, total, error }: { busy: boolean; loaded: number; total: number; error: string | null }) {
  if (error) return <p className="pt-error">{error}</p>;
  if (!busy) return null;
  return (
    <div className="pt-progress" role="status">
      Téléchargement : {formatBytes(loaded)} sur {formatBytes(total)}. Gardez cette page ouverte.
      <div>
        <i style={{ width: `${total ? Math.min(100, (loaded / total) * 100) : 0}%` }} />
      </div>
    </div>
  );
}

export function SectionGallery({ title, section }: { title: string; section: PortalSection }) {
  const zip = useZip();
  const [open, setOpen] = useState<number | null>(null);
  const images = section.files.filter((f) => f.kind === "image");
  const videos = section.files.filter((f) => f.kind === "video");
  const others = section.files.filter((f) => f.kind !== "image" && f.kind !== "video");
  const hasWeb = images.some((f) => f.webDownloadUrl);
  const isPlan = section.category === "PLAN";
  const total = section.files.reduce((s, f) => s + f.size, 0);

  const hd = section.files.map((f) => ({ name: f.filename, url: f.downloadUrl, size: f.size }));
  const web = section.files.map((f) =>
    f.webDownloadUrl && f.webFilename ? { name: f.webFilename, url: f.webDownloadUrl, size: 0 } : { name: f.filename, url: f.downloadUrl, size: f.size },
  );

  return (
    <section id={section.category.toLowerCase()} className="pt-section">
      <div className="pt-section-head">
        <div>
          <h2>{section.label}</h2>
          <p>
            {section.files.length} fichier{section.files.length > 1 ? "s" : ""} · {formatBytes(total)}
          </p>
        </div>
        <div className="pt-actions">
          {section.files.length > 1 || hasWeb ? (
            <button type="button" className="pt-btn" disabled={zip.busy} onClick={() => zip.run(`${slug(title)}-${slug(section.label)}.zip`, uniqueNames(hd))}>
              <Download /> {hasWeb ? "Haute résolution" : "Télécharger"}
            </button>
          ) : null}
          {hasWeb ? (
            <button type="button" className="pt-btn pt-btn-light" disabled={zip.busy} onClick={() => zip.run(`${slug(title)}-${slug(section.label)}-web.zip`, uniqueNames(web))}>
              <Download /> Version web (Centris)
            </button>
          ) : null}
        </div>
      </div>
      <ZipStatus {...zip} />

      {videos.map((v) => (
        <div key={v.id} className="pt-video-row">
          <video className="pt-video" src={v.viewUrl} poster={v.thumbUrl ?? undefined} controls playsInline preload="metadata" />
          <div className="pt-caption">
            <span>{v.filename}</span>
            <a href={v.downloadUrl}>Télécharger ({formatBytes(v.size)})</a>
          </div>
        </div>
      ))}

      {images.length || others.length ? (
        <div className="pt-grid" style={videos.length ? { marginTop: 36 } : undefined}>
          {images.map((f, i) => (
            <button key={f.id} type="button" className={isPlan ? "pt-tile pt-tile-plan" : "pt-tile"} onClick={() => setOpen(i)} aria-label={`Agrandir ${f.filename}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.thumbUrl ?? f.viewUrl} alt={f.filename} loading="lazy" />
            </button>
          ))}
          {others.map((f) => (
            <a key={f.id} href={f.kind === "pdf" ? f.viewUrl : f.downloadUrl} target={f.kind === "pdf" ? "_blank" : undefined} rel="noopener" className={`pt-tile pt-tile-file ${isPlan ? "pt-tile-plan" : ""}`}>
              {f.kind === "video" ? <Film /> : <FileText />}
              <span>{f.filename}</span>
              <small>{f.kind === "pdf" ? "Ouvrir le PDF" : "Télécharger"} · {formatBytes(f.size)}</small>
            </a>
          ))}
        </div>
      ) : null}

      {open !== null ? <Lightbox files={images} index={open} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

function Lightbox({ files, index, onIndex, onClose }: { files: PortalFile[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const f = files[index];
  const prev = useCallback(() => onIndex((index - 1 + files.length) % files.length), [index, files.length, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % files.length), [index, files.length, onIndex]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
    };
  }, [onClose, prev, next]);

  return (
    <div className="pt-lb" role="dialog" aria-modal="true" aria-label={f.filename}>
      <div className="pt-lb-top">
        <span>
          {index + 1} / {files.length} · {f.filename}
        </span>
        <button type="button" className="pt-lb-close" onClick={onClose} aria-label="Fermer">
          <X />
        </button>
      </div>
      <div className="pt-lb-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={f.viewUrl} alt={f.filename} />
        {files.length > 1 ? (
          <>
            <button type="button" className="pt-lb-nav pt-lb-prev" onClick={prev} aria-label="Photo précédente">
              <ChevronLeft />
            </button>
            <button type="button" className="pt-lb-nav pt-lb-next" onClick={next} aria-label="Photo suivante">
              <ChevronRight />
            </button>
          </>
        ) : null}
      </div>
      <div className="pt-lb-bottom">
        <span>{formatBytes(f.size)}</span>
        <div className="pt-actions">
          {f.webDownloadUrl ? (
            <a className="pt-btn pt-btn-light" href={f.webDownloadUrl}>
              <Download /> Web
            </a>
          ) : null}
          <a className="pt-btn pt-btn-yellow" href={f.downloadUrl}>
            <Download /> Haute résolution
          </a>
        </div>
      </div>
    </div>
  );
}
