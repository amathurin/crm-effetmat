import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { formatBytes } from "@/lib/bytes";
import { formatDateTime } from "@/lib/datetime";
import { CATEGORY_ORDER, deliveryUrl, isImage, isVideo } from "@/lib/delivery";
import { defaultDeliveryMessage } from "@/lib/email/templates";
import { deliveryCategoryLabel, deliveryStatusLabel, deliveryStatusTone } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { presignGet, storageDriver, storageReady } from "@/lib/storage";
import { renameDelivery, setDeliveryPublished } from "../actions";
import { DeleteDeliveryButton } from "./delete-delivery-button";
import { CopyLinkButton, EmailComposer } from "./email-composer";
import { FileManager, type ManagerSection } from "./file-manager";

const SECTION_META = {
  PHOTOS: { accept: "image/*", hint: "Photos retouchées. Une miniature et une version web (2048 px, pour Centris) sont créées automatiquement." },
  VIDEO: { accept: "video/*", hint: "Vidéo de la propriété (MP4 recommandé)." },
  PLAN: { accept: "image/*,application/pdf", hint: "Plans 2D et 3D (PDF, PNG ou JPG), par exemple ceux exportés de CubiCasa." },
  OTHER: { accept: "", hint: "Tout autre fichier : visite virtuelle, documents…" },
} as const;

export default async function DeliveryPage({ params }: PageProps<"/livraisons/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const [delivery, settings] = await Promise.all([
    prisma.delivery.findUnique({
      where: { id },
      include: { client: true, booking: true, files: { orderBy: [{ sortOrder: "asc" }, { filename: "asc" }] } },
    }),
    getSettings(),
  ]);
  if (!delivery) notFound();
  const tz = settings.timezone;
  const ready = delivery.files.filter((f) => f.status === "READY");
  const url = deliveryUrl(delivery.token);

  const sections: ManagerSection[] = await Promise.all(
    CATEGORY_ORDER.map(async (category) => ({
      category,
      label: deliveryCategoryLabel[category],
      accept: SECTION_META[category].accept,
      hint: SECTION_META[category].hint,
      files: await Promise.all(
        ready
          .filter((f) => f.category === category)
          .map(async (f) => ({
            id: f.id,
            filename: f.filename,
            size: Number(f.size),
            kind: isImage(f) ? ("image" as const) : isVideo(f) ? ("video" as const) : f.contentType === "application/pdf" ? ("pdf" as const) : ("file" as const),
            thumbUrl: f.thumbKey ? await presignGet(f.thumbKey, { ttlSec: 6 * 3600 }) : null,
          })),
      ),
    })),
  );

  const published = delivery.status === "PUBLISHED";
  const totalSize = ready.reduce((s, f) => s + Number(f.size), 0);

  return (
    <>
      <PageHeader
        title={delivery.title}
        description={
          <>
            <Link href={`/clients/${delivery.clientId}`} className="text-primary hover:underline">
              {delivery.client.name}
            </Link>
            {delivery.booking ? (
              <>
                {" · "}
                <Link href={`/agenda/${delivery.booking.id}`} className="hover:underline">
                  séance du {formatDateTime(delivery.booking.startAt, tz)}
                </Link>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <CopyLinkButton url={url} />
            <a href={url} target="_blank" rel="noopener" className={buttonVariants({ variant: "secondary" })}>
              <ExternalLink className="size-4" /> Voir comme le client
            </a>
          </>
        }
      />

      {!storageReady ? (
        <p className="rounded-lg border border-warning/30 bg-warning-bg px-4 py-3 text-sm text-warning">
          Le stockage des fichiers n&apos;est pas configuré sur ce serveur. Ajoute les clés Cloudflare R2 (voir DEPLOY.md) pour pouvoir envoyer des fichiers.
        </p>
      ) : storageDriver === "local" ? (
        <p className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-xs text-text-muted">
          Mode développement : les fichiers sont gardés dans le dossier <code>.stockage/</code> de ce poste, pas dans Cloudflare R2.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <FileManager deliveryId={delivery.id} coverFileId={delivery.coverFileId} sections={sections} storageReady={storageReady} />

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Statut</CardTitle>
              <Badge tone={deliveryStatusTone[delivery.status]}>{deliveryStatusLabel[delivery.status]}</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="text-text-muted">
                {ready.length} fichier(s) · {formatBytes(totalSize)}
                <br />
                {delivery.emailSentAt ? `Courriel envoyé le ${formatDateTime(delivery.emailSentAt, tz)}` : "Courriel pas encore envoyé"}
                <br />
                {delivery.viewCount
                  ? `Ouvert ${delivery.viewCount} fois, dernière visite le ${formatDateTime(delivery.viewedAt!, tz)}`
                  : "Pas encore ouvert par le client"}
              </p>
              <p className="text-xs text-text-muted">
                {published
                  ? "Le lien est actif : le client voit les fichiers."
                  : "Brouillon : le lien affiche « bientôt disponible » tant que la livraison n'est pas publiée."}
              </p>
              <form action={setDeliveryPublished}>
                <input type="hidden" name="id" value={delivery.id} />
                <input type="hidden" name="publish" value={published ? "false" : "true"} />
                <Button type="submit" variant={published ? "secondary" : "primary"} size="sm" className="w-full">
                  {published ? "Repasser en brouillon" : "Publier sans envoyer de courriel"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Envoyer le lien au client</CardTitle>
            </CardHeader>
            <CardContent>
              <EmailComposer
                deliveryId={delivery.id}
                defaultTo={delivery.client.email}
                hasFiles={ready.length > 0}
                defaultMessage={
                  delivery.message ??
                  defaultDeliveryMessage({
                    clientName: delivery.client.name,
                    address: delivery.title,
                    signature: [user.name, settings.businessName].filter(Boolean).join("\n") || "effetmat",
                  })
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Réglages</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form action={renameDelivery} className="flex gap-2">
                <input type="hidden" name="id" value={delivery.id} />
                <Input name="title" defaultValue={delivery.title} aria-label="Adresse de l'inscription" />
                <Button type="submit" variant="secondary">Renommer</Button>
              </form>
              <DeleteDeliveryButton id={delivery.id} fileCount={ready.length} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
