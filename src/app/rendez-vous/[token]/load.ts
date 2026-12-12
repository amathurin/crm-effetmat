import "server-only";
import { DateTime } from "luxon";
import { verifyBookingToken } from "@/lib/booking-link";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

/** Charge la réservation liée au jeton + règles de modification. */
export async function loadManagedBooking(token: string) {
  const id = verifyBookingToken(token);
  if (!id) return null;
  const [settings, booking] = await Promise.all([
    getSettings(),
    prisma.booking.findUnique({
      where: { id },
      include: { client: true, package: true },
    }),
  ]);
  if (!booking) return null;

  const tz = settings.timezone;
  const start = DateTime.fromJSDate(booking.startAt, { zone: tz }).setLocale("fr-CA");
  const whenLabel = start.toFormat("cccc d LLLL yyyy 'à' HH'h'mm");
  const active = booking.status === "REQUESTED" || booking.status === "CONFIRMED";
  // Modifiable/annulable en ligne jusqu'au délai minimal de réservation.
  const cutoff = start.minus({ hours: settings.minLeadTimeHours });
  const canChange = active && DateTime.now() < cutoff;

  return { booking, settings, tz, whenLabel, active, canChange, leadHours: settings.minLeadTimeHours };
}
