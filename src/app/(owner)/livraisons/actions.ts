"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DeliveryCategory } from "@prisma/client";
import { formatBytes } from "@/lib/bytes";
import { CATEGORY_ORDER, deliveryUrl, fileKeys, newToken } from "@/lib/delivery";
import { sendEmail } from "@/lib/email/send";
import { deliveryEmail } from "@/lib/email/templates";
import { type FormState, str } from "@/lib/form";
import { deliveryCategoryLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { deleteObjects, presignPut, storageReady } from "@/lib/storage";

function refresh(id: string) {
  revalidatePath(`/livraisons/${id}`);
  revalidatePath("/livraisons");
}

// ---------------------------------------------------------------------------
// Création / modification
// ---------------------------------------------------------------------------

export async function createDelivery(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const clientId = str(formData, "clientId");
  const title = str(formData, "title").trim();
  const fieldErrors: Record<string, string> = {};
  if (!clientId) fieldErrors.clientId = "Choisis un client.";
  if (!title) fieldErrors.title = "Indique l'adresse de l'inscription.";
  if (Object.keys(fieldErrors).length) return { error: "Vérifie les champs.", fieldErrors };

  const delivery = await prisma.delivery.create({ data: { clientId, title, token: newToken() } });
  revalidatePath("/livraisons");
  redirect(`/livraisons/${delivery.id}`);
}

/** Depuis la fiche d'un rendez-vous : une livraison par séance, adresse reprise. */
export async function createDeliveryFromBooking(formData: FormData) {
  await requireUser();
  const bookingId = str(formData, "bookingId");
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { delivery: true } });
  if (!booking) return;
  const delivery =
    booking.delivery ??
    (await prisma.delivery.create({
      data: { clientId: booking.clientId, bookingId, title: booking.propertyAddress, token: newToken() },
    }));
  revalidatePath(`/agenda/${bookingId}`);
  redirect(`/livraisons/${delivery.id}`);
}

export async function renameDelivery(formData: FormData) {
  await requireUser();
  const id = str(formData, "id");
  const title = str(formData, "title").trim();
  if (title) await prisma.delivery.update({ where: { id }, data: { title } });
  refresh(id);
}

export async function setDeliveryPublished(formData: FormData) {
  await requireUser();
  const id = str(formData, "id");
  const publish = str(formData, "publish") === "true";
  await prisma.delivery.update({
    where: { id },
    data: publish ? { status: "PUBLISHED", publishedAt: new Date() } : { status: "DRAFT" },
  });
  refresh(id);
}

export async function setCover(deliveryId: string, fileId: string) {
  await requireUser();
  await prisma.delivery.update({ where: { id: deliveryId }, data: { coverFileId: fileId } });
  refresh(deliveryId);
}

export async function deleteDelivery(formData: FormData) {
  await requireUser();
  const id = str(formData, "id");
  const files = await prisma.deliveryFile.findMany({ where: { deliveryId: id } });
  await deleteObjects(files.flatMap((f) => [f.key, f.thumbKey, f.webKey].filter((k): k is string => !!k)));
  await prisma.delivery.delete({ where: { id } });
  revalidatePath("/livraisons");
  redirect("/livraisons");
}

// ---------------------------------------------------------------------------
// Envoi des fichiers (appelé depuis le navigateur, fichiers envoyés en direct)
// ---------------------------------------------------------------------------

export type UploadRequest = {
  name: string;
  type: string;
  size: number;
  width?: number;
  height?: number;
  hasThumb: boolean;
  hasWeb: boolean;
};

export type UploadTicket = {
  id: string;
  putUrl: string;
  thumbPutUrl: string | null;
  webPutUrl: string | null;
};

export async function prepareUploads(
  deliveryId: string,
  category: DeliveryCategory,
  files: UploadRequest[],
): Promise<{ tickets?: UploadTicket[]; error?: string }> {
  await requireUser();
  if (!storageReady) return { error: "Le stockage des fichiers n'est pas configuré (clés Cloudflare R2 manquantes)." };
  if (!CATEGORY_ORDER.includes(category)) return { error: "Catégorie invalide." };
  const delivery = await prisma.delivery.findUnique({ where: { id: deliveryId } });
  if (!delivery) return { error: "Livraison introuvable." };

  const last = await prisma.deliveryFile.aggregate({ where: { deliveryId, category }, _max: { sortOrder: true } });
  let order = (last._max.sortOrder ?? 0) + 1;

  const tickets: UploadTicket[] = [];
  for (const f of files) {
    const row = await prisma.deliveryFile.create({
      data: {
        deliveryId,
        category,
        filename: f.name.slice(0, 200),
        contentType: f.type || "application/octet-stream",
        size: BigInt(Math.max(0, Math.round(f.size))),
        key: "",
        width: f.width ?? null,
        height: f.height ?? null,
        sortOrder: order++,
      },
    });
    const keys = fileKeys(deliveryId, row.id, f.name);
    await prisma.deliveryFile.update({
      where: { id: row.id },
      data: { key: keys.key, thumbKey: f.hasThumb ? keys.thumbKey : null, webKey: f.hasWeb ? keys.webKey : null },
    });
    tickets.push({
      id: row.id,
      putUrl: await presignPut(keys.key),
      thumbPutUrl: f.hasThumb ? await presignPut(keys.thumbKey) : null,
      webPutUrl: f.hasWeb ? await presignPut(keys.webKey) : null,
    });
  }
  return { tickets };
}

export async function completeUploads(deliveryId: string, fileIds: string[]) {
  await requireUser();
  await prisma.deliveryFile.updateMany({ where: { id: { in: fileIds }, deliveryId }, data: { status: "READY" } });
  // Couverture par défaut : première photo prête.
  const delivery = await prisma.delivery.findUnique({ where: { id: deliveryId } });
  if (delivery && !delivery.coverFileId) {
    const first = await prisma.deliveryFile.findFirst({
      where: { deliveryId, status: "READY", category: "PHOTOS", thumbKey: { not: null } },
      orderBy: [{ sortOrder: "asc" }],
    });
    if (first) await prisma.delivery.update({ where: { id: deliveryId }, data: { coverFileId: first.id } });
  }
  refresh(deliveryId);
}

export async function deleteFiles(deliveryId: string, fileIds: string[]) {
  await requireUser();
  const files = await prisma.deliveryFile.findMany({ where: { id: { in: fileIds }, deliveryId } });
  await deleteObjects(files.flatMap((f) => [f.key, f.thumbKey, f.webKey].filter((k): k is string => !!k)));
  await prisma.deliveryFile.deleteMany({ where: { id: { in: files.map((f) => f.id) } } });
  const delivery = await prisma.delivery.findUnique({ where: { id: deliveryId } });
  if (delivery?.coverFileId && fileIds.includes(delivery.coverFileId)) {
    await prisma.delivery.update({ where: { id: deliveryId }, data: { coverFileId: null } });
  }
  refresh(deliveryId);
}

// ---------------------------------------------------------------------------
// Courriel au client
// ---------------------------------------------------------------------------

export type SendState = FormState & { sent?: boolean; consoleMode?: boolean };

export async function sendDeliveryEmail(_prev: SendState, formData: FormData): Promise<SendState> {
  await requireUser();
  const id = str(formData, "id");
  const to = str(formData, "to").trim();
  const message = str(formData, "message").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "Adresse courriel invalide.", fieldErrors: { to: "Invalide." } };
  if (!message) return { error: "Le message est vide.", fieldErrors: { message: "Requis." } };

  const delivery = await prisma.delivery.findUnique({ where: { id }, include: { files: { where: { status: "READY" } } } });
  if (!delivery) return { error: "Livraison introuvable." };
  if (!delivery.files.length) return { error: "Ajoute des fichiers avant d'envoyer le lien." };

  const settings = await getSettings();
  const counts = CATEGORY_ORDER.map((c) => [c, delivery.files.filter((f) => f.category === c)] as const)
    .filter(([, l]) => l.length)
    .map(([c, l]) => `${deliveryCategoryLabel[c]} : ${l.length}`);
  const total = delivery.files.reduce((s, f) => s + Number(f.size), 0);
  const email = deliveryEmail({
    address: delivery.title,
    message,
    url: deliveryUrl(delivery.token),
    summary: `${counts.join(" · ")} · ${formatBytes(total)}`,
    businessName: settings.businessName,
  });
  const result = await sendEmail({ to, ...email, replyTo: settings.businessEmail || undefined });
  if (result.error) return { error: `Le courriel n'est pas parti : ${result.error}` };

  await prisma.delivery.update({
    where: { id },
    data: {
      message,
      // Sans Resend (mode console), rien n'est réellement envoyé.
      ...(result.sent ? { emailSentAt: new Date() } : {}),
      status: "PUBLISHED",
      publishedAt: delivery.publishedAt ?? new Date(),
    },
  });
  refresh(id);
  return { ok: true, sent: result.sent, consoleMode: !result.sent };
}

// ---------------------------------------------------------------------------
// Portail client (toutes les livraisons d'un client)
// ---------------------------------------------------------------------------

export async function enableClientPortal(formData: FormData) {
  await requireUser();
  const clientId = str(formData, "clientId");
  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (client && !client.portalToken) {
    await prisma.client.update({ where: { id: clientId }, data: { portalToken: newToken() } });
  }
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/livraisons");
}
