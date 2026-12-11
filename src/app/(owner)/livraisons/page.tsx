import Link from "next/link";
import { ImageIcon, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { formatBytes } from "@/lib/bytes";
import { formatDateShort } from "@/lib/datetime";
import { deliveryStatusLabel, deliveryStatusTone } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { getTimezone } from "@/lib/settings";
import { presignGet } from "@/lib/storage";

export default async function DeliveriesPage() {
  const [deliveries, tz] = await Promise.all([
    prisma.delivery.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        client: { select: { id: true, name: true, company: true } },
        files: { where: { status: "READY" }, select: { id: true, size: true, thumbKey: true } },
      },
    }),
    getTimezone(),
  ]);

  // Regroupement par client, clients triés par livraison la plus récente.
  const groups = new Map<string, { client: (typeof deliveries)[number]["client"]; items: typeof deliveries }>();
  for (const d of deliveries) {
    const g = groups.get(d.clientId) ?? { client: d.client, items: [] };
    g.items.push(d);
    groups.set(d.clientId, g);
  }

  const covers = new Map<string, string>();
  await Promise.all(
    deliveries.map(async (d) => {
      const cover = d.files.find((f) => f.id === d.coverFileId) ?? d.files.find((f) => f.thumbKey);
      if (cover?.thumbKey) covers.set(d.id, await presignGet(cover.thumbKey, { ttlSec: 6 * 3600 }));
    }),
  );

  return (
    <>
      <PageHeader
        title="Livraisons"
        description="Photos, vidéos et plans livrés à tes clients, classés par client puis par inscription."
        actions={
          <Link href="/livraisons/nouveau" className={buttonVariants()}>
            <Plus className="size-4" /> Nouvelle livraison
          </Link>
        }
      />
      {groups.size === 0 ? (
        <EmptyState
          title="Aucune livraison pour l'instant"
          description="Crée une livraison depuis un rendez-vous ou avec le bouton « Nouvelle livraison », puis dépose les fichiers."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {[...groups.values()].map(({ client, items }) => (
            <Card key={client.id}>
              <CardHeader>
                <CardTitle>
                  <Link href={`/clients/${client.id}`} className="hover:underline">
                    {client.name}
                  </Link>
                  {client.company ? <span className="font-normal text-text-muted"> · {client.company}</span> : null}
                </CardTitle>
                <span className="text-xs text-text-muted">{items.length} inscription(s)</span>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {items.map((d) => (
                    <li key={d.id}>
                      <Link href={`/livraisons/${d.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-surface-muted">
                        <div className="flex h-12 w-18 shrink-0 items-center justify-center overflow-hidden rounded bg-surface-muted">
                          {covers.get(d.id) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={covers.get(d.id)} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageIcon className="size-5 text-text-muted" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text">{d.title}</p>
                          <p className="truncate text-xs text-text-muted">
                            {formatDateShort(d.createdAt, tz)} · {d.files.length} fichier(s) ·{" "}
                            {formatBytes(d.files.reduce((s, f) => s + Number(f.size), 0))}
                            {d.viewCount ? ` · ouvert ${d.viewCount} fois` : ""}
                          </p>
                        </div>
                        <Badge tone={deliveryStatusTone[d.status]}>{deliveryStatusLabel[d.status]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
