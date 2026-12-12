import Link from "next/link";
import { DateTime } from "luxon";
import { bookingManageUrl } from "@/lib/booking-link";
import { requireClientAccount } from "@/lib/client-auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { PortalHelp } from "../../portal-chrome";
import { logoutAction } from "../compte-actions";
import { DeliveryCards, loadDeliveryCards } from "../delivery-cards";
import { PortalShell } from "../shell";

export const metadata = { title: "Espace client · Mon espace" };

export default async function ComptePage({
  searchParams,
}: {
  searchParams: Promise<{ bienvenue?: string; mdp?: string }>;
}) {
  const account = await requireClientAccount();
  const { bienvenue, mdp } = await searchParams;
  const settings = await getSettings();
  const tz = settings.timezone;

  // Fiches client reliées par l'adresse courriel (confirmée) du compte.
  const clients = await prisma.client.findMany({
    where: { email: { equals: account.email, mode: "insensitive" } },
    select: { id: true },
  });
  const clientIds = clients.map((c) => c.id);

  const [bookings, cards] = await Promise.all([
    clientIds.length
      ? prisma.booking.findMany({
          where: {
            clientId: { in: clientIds },
            status: { in: ["REQUESTED", "CONFIRMED"] },
            endAt: { gte: new Date() },
          },
          orderBy: { startAt: "asc" },
          include: { package: { select: { name: true, isOnline: true } } },
        })
      : Promise.resolve([]),
    loadDeliveryCards(clientIds, tz),
  ]);

  const first = account.name.split(/\s+/)[0] || account.name;

  return (
    <PortalShell
      title={`Bonjour ${first}`}
      subtitle={
        <>
          <span>Votre espace client</span>
          <span>{account.email}</span>
        </>
      }
      topRight={
        <nav className="pt-account-nav">
          <Link href="/espace-client/compte/mot-de-passe">Mot de passe</Link>
          <form action={logoutAction}>
            <button type="submit">Se déconnecter</button>
          </form>
        </nav>
      }
    >
      {bienvenue ? (
        <div className="pt-access-done" role="status">
          <h2>Bienvenue!</h2>
          <p>Votre adresse est confirmée et votre compte est actif.</p>
        </div>
      ) : null}
      {mdp ? (
        <div className="pt-access-done" role="status">
          <h2>Mot de passe enregistré</h2>
          <p>Vous êtes connecté avec votre nouveau mot de passe.</p>
        </div>
      ) : null}

      <section className="pt-account-section">
        <div className="pt-account-head">
          <h2>Mes rendez-vous</h2>
          <Link href="/reserver" className="pt-btn pt-btn-light">
            Prendre rendez-vous
          </Link>
        </div>
        {bookings.length ? (
          <ul className="pt-bookings">
            {bookings.map((b) => {
              const when = DateTime.fromJSDate(b.startAt, { zone: tz })
                .setLocale("fr-CA")
                .toFormat("cccc d LLLL yyyy 'à' HH'h'mm");
              return (
                <li key={b.id}>
                  <div>
                    <b>{when}</b>
                    <span>
                      {b.package?.name ?? "Séance"}
                      {" · "}
                      {b.package?.isOnline ? "En ligne (Google Meet)" : b.propertyAddress}
                      {b.status === "REQUESTED" ? " · en attente de confirmation" : ""}
                    </span>
                  </div>
                  <span className="pt-bookings-actions">
                    {b.package?.isOnline && b.meetUrl ? (
                      <a href={b.meetUrl} target="_blank" rel="noopener noreferrer">
                        Rejoindre
                      </a>
                    ) : null}
                    <a href={bookingManageUrl(b.id)}>Gérer</a>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>Aucun rendez-vous à venir.</p>
        )}
      </section>

      <section className="pt-account-section">
        <h2>Mes fichiers</h2>
        <DeliveryCards cards={cards} />
      </section>

      <PortalHelp settings={settings} />
    </PortalShell>
  );
}
