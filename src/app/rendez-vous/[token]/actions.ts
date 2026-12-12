"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DateTime } from "luxon";
import { isSlotBookable } from "@/lib/availability";
import { bookingManageUrl } from "@/lib/booking-link";
import {
  bookingCancelledEmail,
  bookingConfirmationEmail,
  ownerBookingChangedEmail,
} from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";
import { type FormState, str } from "@/lib/form";
import { syncBookingToGoogle } from "@/lib/google";
import { buildIcs } from "@/lib/ics";
import { prisma } from "@/lib/prisma";
import { loadManagedBooking } from "./load";

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

function label(d: Date, tz: string) {
  return DateTime.fromJSDate(d, { zone: tz })
    .setLocale("fr-CA")
    .toFormat("cccc d LLLL yyyy 'à' HH'h'mm");
}

export async function cancelBookingByClient(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = str(formData, "token") ?? "";
  const ctx = await loadManagedBooking(token);
  if (!ctx) return { error: "Lien invalide." };
  if (!ctx.canChange) {
    return { error: "Ce rendez-vous ne peut plus être annulé en ligne. Contactez-nous directement." };
  }
  const { booking, settings, tz } = ctx;

  await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } });
  await syncBookingToGoogle(booking.id);

  const whenLabel = label(booking.startAt, tz);
  const businessName = settings.businessName || "effetmat";
  const packageName = booking.package?.name ?? "Séance";
  try {
    const mail = bookingCancelledEmail({
      clientName: booking.client.name,
      businessName,
      packageName,
      whenLabel,
      address: booking.propertyAddress,
      rebookUrl: `${appUrl()}/reserver`,
    });
    await sendEmail({ to: booking.client.email, ...mail, replyTo: settings.businessEmail || undefined });
  } catch (err) {
    console.error("Email annulation client:", err);
  }
  if (settings.businessEmail) {
    try {
      const mail = ownerBookingChangedEmail({
        kind: "cancelled",
        clientName: booking.client.name,
        clientEmail: booking.client.email,
        packageName,
        whenLabel,
        address: booking.propertyAddress,
        bookingUrl: `${appUrl()}/agenda/${booking.id}`,
      });
      await sendEmail({ to: settings.businessEmail, ...mail, replyTo: booking.client.email });
    } catch (err) {
      console.error("Email annulation propriétaire:", err);
    }
  }

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  redirect(`/rendez-vous/${token}?fait=annule`);
}

export async function rescheduleBookingByClient(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = str(formData, "token") ?? "";
  const ctx = await loadManagedBooking(token);
  if (!ctx) return { error: "Lien invalide." };
  if (!ctx.canChange) {
    return { error: "Ce rendez-vous ne peut plus être modifié en ligne. Contactez-nous directement." };
  }
  const { booking, settings, tz } = ctx;

  const start = new Date(str(formData, "start") ?? "");
  if (Number.isNaN(start.getTime())) return { error: "Créneau invalide." };

  const durationMin =
    booking.package?.durationMin ??
    Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / 60_000);
  const bufferMin = booking.package?.bufferMin ?? settings.bufferAfterMin;
  const online = Boolean(booking.package?.isOnline);
  const ok = await isSlotBookable(start, {
    durationMin,
    bufferMin,
    propertyAddress: online ? null : booking.propertyAddress,
    excludeBookingId: booking.id,
  });
  if (!ok) return { error: "Ce créneau vient d'être pris. Merci d'en choisir un autre." };

  const end = new Date(start.getTime() + durationMin * 60_000);
  const previousWhenLabel = label(booking.startAt, tz);
  const confirmed = settings.autoConfirm || booking.status === "CONFIRMED";

  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      startAt: start,
      endAt: end,
      status: confirmed ? "CONFIRMED" : "REQUESTED",
      reminderSentAt: null,
    },
  });
  await syncBookingToGoogle(booking.id);
  const meetUrl = online
    ? (await prisma.booking.findUnique({ where: { id: booking.id }, select: { meetUrl: true } }))
        ?.meetUrl ?? null
    : null;

  const whenLabel = label(start, tz);
  const businessName = settings.businessName || "effetmat";
  const packageName = booking.package?.name ?? "Séance";
  try {
    const mail = bookingConfirmationEmail({
      clientName: booking.client.name,
      businessName,
      packageName,
      whenLabel,
      address: booking.propertyAddress,
      confirmed,
      rescheduled: true,
      manageUrl: bookingManageUrl(booking.id),
      online,
      meetUrl,
    });
    await sendEmail({
      to: booking.client.email,
      ...mail,
      replyTo: settings.businessEmail || undefined,
      attachments: confirmed
        ? [
            {
              filename: "seance.ics",
              content: Buffer.from(
                buildIcs({
                  uid: `${booking.id}@crm-studio`,
                  start,
                  end,
                  summary: `${online ? "Rencontre" : "Séance"} — ${packageName}`,
                  description: meetUrl ? `${packageName}\nGoogle Meet : ${meetUrl}` : packageName,
                  location: meetUrl ?? booking.propertyAddress,
                  organizerEmail: settings.businessEmail || undefined,
                }),
              ).toString("base64"),
            },
          ]
        : undefined,
    });
  } catch (err) {
    console.error("Email déplacement client:", err);
  }
  if (settings.businessEmail) {
    try {
      const mail = ownerBookingChangedEmail({
        kind: "rescheduled",
        clientName: booking.client.name,
        clientEmail: booking.client.email,
        packageName,
        whenLabel,
        previousWhenLabel,
        address: booking.propertyAddress,
        bookingUrl: `${appUrl()}/agenda/${booking.id}`,
      });
      await sendEmail({ to: settings.businessEmail, ...mail, replyTo: booking.client.email });
    } catch (err) {
      console.error("Email déplacement propriétaire:", err);
    }
  }

  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  redirect(`/rendez-vous/${token}?fait=deplace`);
}
