import Link from "next/link";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { movePackage } from "./actions";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { mediaTypeLabel } from "@/lib/labels";
import { formatCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { MediaType } from "@prisma/client";

export const metadata = { title: "Forfaits — CRM" };

export default async function ForfaitsPage() {
  const packages = await prisma.package.findMany({
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }],
    include: { _count: { select: { bookings: true } } },
  });

  return (
    <>
      <PageHeader
        title="Forfaits"
        description="Les prestations que tes clients peuvent réserver."
        actions={
          <Link href="/forfaits/nouveau" className={buttonVariants()}>
            <Plus className="size-4" /> Nouveau forfait
          </Link>
        }
      />

      {packages.length === 0 ? (
        <EmptyState
          title="Aucun forfait"
          description="Crée tes prestations (photo, vidéo, drone…) avec leur durée et leur prix."
          action={
            <Link href="/forfaits/nouveau" className={buttonVariants()}>
              Nouveau forfait
            </Link>
          }
        />
      ) : (
        <Card className="divide-y divide-border">
          {packages.map((p, i) => (
            <div
              key={p.id}
              className="flex items-center gap-2 pr-3 first:rounded-t-[var(--radius-card)] last:rounded-b-[var(--radius-card)] hover:bg-surface-muted"
            >
            <Link
              href={`/forfaits/${p.id}/modifier`}
              className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 py-4 pl-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className="mt-1 size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text">
                    {p.name}
                    {!p.active ? <Badge>Inactif</Badge> : null}
                    {p.active && !p.onlineBookable ? (
                      <Badge tone="info">Hors ligne</Badge>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-text-muted">
                    {mediaTypeLabel[p.mediaType as MediaType]} · {p.durationMin}{" "}
                    min · {p._count.bookings} séance
                    {p._count.bookings > 1 ? "s" : ""}
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold text-text">
                {formatCents(p.priceCents)}
              </span>
            </Link>
            <div className="flex flex-col">
              {(["up", "down"] as const).map((dir) => {
                const disabled = dir === "up" ? i === 0 : i === packages.length - 1;
                return (
                  <form key={dir} action={movePackage}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="dir" value={dir} />
                    <button
                      type="submit"
                      disabled={disabled}
                      aria-label={dir === "up" ? "Monter" : "Descendre"}
                      title={dir === "up" ? "Monter" : "Descendre"}
                      className="rounded p-0.5 text-text-muted hover:bg-surface hover:text-text disabled:opacity-25"
                    >
                      {dir === "up" ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                  </form>
                );
              })}
            </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
