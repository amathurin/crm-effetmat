"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Film, ImageIcon, Star, Trash2, Upload } from "lucide-react";
import type { DeliveryCategory } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/bytes";
import { prepareFile, putWithProgress } from "@/lib/client-media";
import { cn } from "@/lib/utils";
import { completeUploads, deleteFiles, prepareUploads, setCover } from "../actions";

export type ManagerFile = {
  id: string;
  filename: string;
  size: number;
  kind: "image" | "video" | "pdf" | "file";
  thumbUrl: string | null;
};

export type ManagerSection = {
  category: DeliveryCategory;
  label: string;
  accept: string;
  hint: string;
  files: ManagerFile[];
};

type Job = { name: string; size: number; loaded: number; state: "prep" | "upload" | "done" | "error"; error?: string };

const CONCURRENCY = 3;

export function FileManager({
  deliveryId,
  coverFileId,
  sections,
  storageReady,
}: {
  deliveryId: string;
  coverFileId: string | null;
  sections: ManagerSection[];
  storageReady: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      {sections.map((s) => (
        <CategoryBlock key={s.category} deliveryId={deliveryId} coverFileId={coverFileId} section={s} storageReady={storageReady} />
      ))}
    </div>
  );
}

function CategoryBlock({
  deliveryId,
  coverFileId,
  section,
  storageReady,
}: {
  deliveryId: string;
  coverFileId: string | null;
  section: ManagerSection;
  storageReady: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const busy = jobs.some((j) => j.state === "prep" || j.state === "upload");

  // Avertit avant de quitter la page pendant un envoi.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function patch(i: number, p: Partial<Job>) {
    setJobs((list) => list.map((j, k) => (k === i ? { ...j, ...p } : j)));
  }

  async function upload(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.size > 0);
    if (!files.length || busy) return;
    setError(null);
    setJobs(files.map((f) => ({ name: f.name, size: f.size, loaded: 0, state: "prep" })));
    const failures: { name: string; error: string }[] = [];

    let next = 0;
    const done: string[] = [];
    async function worker() {
      for (let i = next++; i < files.length; i = next++) {
        const file = files[i];
        let ticketId: string | null = null;
        try {
          const prep = await prepareFile(file);
          const res = await prepareUploads(deliveryId, section.category, [
            {
              name: file.name,
              type: file.type,
              size: file.size,
              width: prep.width,
              height: prep.height,
              hasThumb: !!prep.thumb,
              hasWeb: !!prep.web,
            },
          ]);
          if (!res.tickets) throw new Error(res.error ?? "Envoi refusé");
          const t = res.tickets[0];
          ticketId = t.id;
          patch(i, { state: "upload" });
          if (t.thumbPutUrl && prep.thumb) await putWithProgress(t.thumbPutUrl, prep.thumb, "image/jpeg");
          if (t.webPutUrl && prep.web) await putWithProgress(t.webPutUrl, prep.web, "image/jpeg");
          await putWithProgress(t.putUrl, file, file.type, (loaded) => patch(i, { loaded }));
          patch(i, { state: "done", loaded: file.size });
          done.push(t.id);
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Erreur";
          failures.push({ name: file.name, error: msg });
          if (ticketId) await deleteFiles(deliveryId, [ticketId]).catch(() => {});
          patch(i, { state: "error", error: msg });
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
    if (done.length) await completeUploads(deliveryId, done);
    router.refresh();
    setJobs([]);
    if (failures.length) {
      setError(`${failures.length} fichier(s) n'ont pas été envoyés : ${failures.map((f) => `${f.name} (${f.error})`).join(", ")}`);
    }
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function removeSelected() {
    if (!selected.size) return;
    if (!window.confirm(`Supprimer ${selected.size} fichier(s)? Cette action est définitive.`)) return;
    startTransition(async () => {
      await deleteFiles(deliveryId, [...selected]);
      setSelected(new Set());
      router.refresh();
    });
  }

  const total = jobs.reduce((s, j) => s + j.size, 0);
  const loaded = jobs.reduce((s, j) => s + j.loaded, 0);
  const totalSize = section.files.reduce((s, f) => s + f.size, 0);

  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-surface shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-text">
            {section.label} <span className="font-normal text-text-muted">· {section.files.length} fichier(s){section.files.length ? ` · ${formatBytes(totalSize)}` : ""}</span>
          </h2>
          <p className="text-xs text-text-muted">{section.hint}</p>
        </div>
        <div className="flex gap-2">
          {selected.size ? (
            <Button variant="danger" size="sm" onClick={removeSelected} disabled={pending}>
              <Trash2 className="size-4" /> Supprimer ({selected.size})
            </Button>
          ) : null}
          <Button size="sm" onClick={() => input.current?.click()} disabled={busy || !storageReady}>
            <Upload className="size-4" /> Ajouter
          </Button>
        </div>
      </header>

      <div
        className={cn("p-5 transition-colors", drag && "bg-mint/40")}
        onDragOver={(e) => {
          e.preventDefault();
          if (storageReady) setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (storageReady) upload(e.dataTransfer.files);
        }}
      >
        <input
          ref={input}
          type="file"
          multiple
          accept={section.accept}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) upload(e.target.files);
            e.target.value = "";
          }}
        />

        {jobs.length ? (
          <div className="mb-4 rounded-md border border-border bg-surface-muted p-3">
            <div className="mb-2 flex justify-between text-xs text-text-muted">
              <span>
                {busy ? "Envoi en cours… garde cette page ouverte." : "Envoi terminé"} ({jobs.filter((j) => j.state === "done").length}/{jobs.length})
              </span>
              <span>
                {formatBytes(loaded)} / {formatBytes(total)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${total ? (loaded / total) * 100 : 0}%` }} />
            </div>
          </div>
        ) : null}
        {error ? <p className="mb-4 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p> : null}

        {section.files.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {section.files.map((f) => {
              const isCover = f.id === coverFileId;
              const isSel = selected.has(f.id);
              return (
                <li key={f.id} className={cn("group relative overflow-hidden rounded-md border bg-surface-muted", isSel ? "border-danger ring-2 ring-danger" : "border-border")}>
                  <button type="button" onClick={() => toggle(f.id)} className="block w-full text-left" aria-pressed={isSel} title="Sélectionner">
                    <div className="flex aspect-[3/2] items-center justify-center bg-border/40">
                      {f.thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={f.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : f.kind === "video" ? (
                        <Film className="size-8 text-text-muted" />
                      ) : f.kind === "image" ? (
                        <ImageIcon className="size-8 text-text-muted" />
                      ) : (
                        <FileText className="size-8 text-text-muted" />
                      )}
                    </div>
                    <div className="px-2 py-1.5">
                      <p className="truncate text-xs font-medium text-text">{f.filename}</p>
                      <p className="text-[11px] text-text-muted">{formatBytes(f.size)}</p>
                    </div>
                  </button>
                  {f.thumbUrl ? (
                    <button
                      type="button"
                      title={isCover ? "Photo de couverture" : "Choisir comme couverture"}
                      onClick={() => startTransition(async () => { await setCover(deliveryId, f.id); router.refresh(); })}
                      className={cn(
                        "absolute right-1.5 top-1.5 rounded-full p-1.5 shadow",
                        isCover ? "bg-accent text-accent-foreground" : "bg-surface/90 text-text-muted opacity-0 group-hover:opacity-100 focus:opacity-100",
                      )}
                    >
                      <Star className={cn("size-3.5", isCover && "fill-current")} />
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={!storageReady}
            className="flex w-full flex-col items-center gap-2 rounded-md border-2 border-dashed border-border px-6 py-10 text-center text-sm text-text-muted hover:border-primary hover:text-text disabled:cursor-not-allowed"
          >
            <Upload className="size-6" />
            Glisse tes fichiers ici ou clique pour les choisir
          </button>
        )}
      </div>
    </section>
  );
}
