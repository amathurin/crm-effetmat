import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, Clock, MapPin, Video } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CancelForm } from "./cancel-form";
import { loadManagedBooking } from "./load";

const STATUS: Record<string, string> = {
  REQUESTED: "En attente de confirmation",
  CONFIRMED: "Confirmé",
  COMPLETED: "Complété",
  CANCELLED: "Annulé",
};

export default async function ManageBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ fait?: string }>;
}) {
  const { token } = await params;
  const { fait } = await searchParams;
  const ctx = await loadManagedBooking(token);
  if (!ctx) notFound();
  const { booking, settings, whenLabel, canChange, active, leadHours } = ctx;
  const contact = settings.businessEmail;

  return (
    <div className="flex flex-col gap-5">
      {fait === "annule" ? (
        <Notice>Votre rendez-vous a été annulé. Un courriel de confirmation vous a été envoyé.</Notice>
      ) : fait === "deplace" ? (
        <Notice>Votre rendez-vous a été déplacé. Un courriel avec la nouvelle date vous a été envoyé.</Notice>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-4 py-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-text-muted">Bonjour {booking.client.name.split(/\s+/)[0]},</p>
              <h2 className="text-lg font-semibold text-text">{booking.package?.name ?? "Séance"}</h2>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                booking.status === "CANCELLED"
                  ? "bg-danger-bg text-danger"
                  : booking.status === "CONFIRMED"
                    ? "bg-success-bg text-success"
                    : "bg-surface-muted text-text-muted"
              }`}
            >
              {STATUS[booking.status]}
            </span>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm text-text">
            <li className="flex items-center gap-2">
              <CalendarClock className="size-4 shrink-0 text-text-muted" /> {whenLabel}
            </li>
            {booking.package ? (
              <li className="flex items-center gap-2">
                <Clock className="size-4 shrink-0 text-text-muted" /> {booking.package.durationMin} min
              </li>
            ) : null}
            {booking.package?.isOnline ? (
              <li className="flex items-start gap-2">
                <Video className="mt-0.5 size-4 shrink-0 text-text-muted" />
                {booking.meetUrl && active ? (
                  <a href={booking.meetUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
                    Rejoindre la rencontre (Google Meet)
                  </a>
                ) : (
                  <span>En ligne (Google Meet)</span>
                )}
              </li>
            ) : (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-text-muted" /> {booking.propertyAddress}
              </li>
            )}
          </ul>

          {canChange ? (
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <div className="flex flex-wrap gap-2">
                <Link href={`/rendez-vous/${token}/modifier`} className={buttonVariants()}>
                  Modifier la date
                </Link>
                <CancelForm token={token} />
              </div>
              <p className="text-xs text-text-muted">
                Modification ou annulation possible en ligne jusqu&apos;à {leadHours} h avant le rendez-vous.
              </p>
            </div>
          ) : active ? (
            <p className="border-t border-border pt-4 text-sm text-text-muted">
              Le rendez-vous est dans moins de {leadHours} h : pour le modifier ou l&apos;annuler, contactez-nous
              {contact ? (
                <>
                  {" "}
                  à <a className="underline" href={`mailto:${contact}`}>{contact}</a>
                </>
              ) : null}
              {settings.businessPhone ? <> ou au {settings.businessPhone}</> : null}.
            </p>
          ) : booking.status === "CANCELLED" ? (
            <div className="border-t border-border pt-4">
              <Link href="/reserver" className={buttonVariants({ variant: "secondary" })}>
                Réserver une nouvelle séance
              </Link>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 rounded-[var(--radius-card)] bg-success-bg px-4 py-3 text-sm text-success">
      <CheckCircle2 className="size-4 shrink-0" /> {children}
    </p>
  );
}
