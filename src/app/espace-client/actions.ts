"use server";

import { z } from "zod";
import { clientPortalUrl } from "@/lib/delivery";
import { sendEmail } from "@/lib/email/send";
import { clientPortalLinkEmail } from "@/lib/email/templates";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export type AccessState = { sent?: boolean; error?: string };

// Limite simple contre les abus : une demande par adresse toutes les 2 minutes (par instance).
const recent = new Map<string, number>();
const COOLDOWN_MS = 2 * 60 * 1000;

/**
 * Envoie au client son lien d'espace client. La réponse est toujours la même,
 * que l'adresse existe ou non, pour ne pas révéler qui est client.
 */
export async function requestPortalLink(_prev: AccessState, formData: FormData): Promise<AccessState> {
  const parsed = z.string().trim().toLowerCase().email().max(200).safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Entrez une adresse courriel valide." };
  const email = parsed.data;

  const now = Date.now();
  const last = recent.get(email);
  if (last && now - last < COOLDOWN_MS) return { sent: true };
  recent.set(email, now);
  if (recent.size > 5000) recent.clear();

  const clients = await prisma.client.findMany({
    where: { email: { equals: email, mode: "insensitive" }, portalToken: { not: null } },
    select: { name: true, portalToken: true },
  });
  if (clients.length) {
    const settings = await getSettings();
    for (const c of clients) {
      const mail = clientPortalLinkEmail({
        clientName: c.name,
        url: clientPortalUrl(c.portalToken!),
        businessName: settings.businessName,
      });
      await sendEmail({ to: email, ...mail, replyTo: settings.businessEmail || undefined });
    }
  }
  return { sent: true };
}
