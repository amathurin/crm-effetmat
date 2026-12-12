import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarX } from "lucide-react";
import { DateTime } from "luxon";
import { Card, CardContent } from "@/components/ui/card";
import { PackageAside } from "@/components/package-aside";
import { getAvailability } from "@/lib/availability";
import { loadManagedBooking } from "../load";
import { RescheduleFlow } from "./reschedule-flow";

export default async function ReschedulePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await loadManagedBooking(token);
  if (!ctx) notFound();
  if (!ctx.canChange) redirect(`/rendez-vous/${token}`);
  const { booking, settings, tz, whenLabel } = ctx;

  const durationMin =
    booking.package?.durationMin ??
    Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / 60_000);
  const { days } = await getAvailability({
    durationMin,
    bufferMin: booking.package?.bufferMin ?? settings.bufferAfterMin,
    propertyAddress: booking.package?.isOnline ? null : booking.propertyAddress,
    excludeBookingId: booking.id,
  });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/rendez-vous/${token}`}
        className="inline-flex items-center gap-1.5 self-start text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" /> Retour à mon rendez-vous
      </Link>
      <p className="text-sm text-text-muted">
        Date actuelle : <span className="font-medium text-text">{whenLabel}</span>. Choisissez une nouvelle date :
      </p>
      {days.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <CalendarX className="size-6 text-text-muted" />
            <p className="text-sm text-text-muted">Aucune autre disponibilité pour le moment. Écrivez-nous directement.</p>
          </CardContent>
        </Card>
      ) : (
        <RescheduleFlow
          token={token}
          days={days}
          today={DateTime.now().setZone(tz).toFormat("yyyy-MM-dd")}
          aside={
            <PackageAside
              name={booking.package?.name ?? "Séance"}
              color={booking.package?.color}
              durationMin={durationMin}
              address={booking.propertyAddress}
              online={Boolean(booking.package?.isOnline)}
            />
          }
        />
      )}
    </div>
  );
}
