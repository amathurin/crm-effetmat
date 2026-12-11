import { getSettings } from "@/lib/settings";
import { PortalFooter, PortalTopBar } from "../portal-chrome";
import { AccessForm } from "./access-form";

export const metadata = { title: "Espace client · Accès" };

/** Accès à l'espace client sans mot de passe : le client reçoit son lien personnel par courriel. */
export default async function EspaceClientAccessPage() {
  const settings = await getSettings();
  const email = settings.businessEmail;
  return (
    <div className="pt">
      <PortalTopBar />
      <section className="pt-hero pt-hero-plain">
        <div className="pt-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/effetmat-vague.svg" alt="" width={150} height={150} style={{ margin: "-60px 0 -50px -18px" }} />
          <h1>Espace client</h1>
          <p className="pt-meta">
            <span>Toutes vos inscriptions, photos, vidéos et plans au même endroit</span>
          </p>
        </div>
      </section>
      <main className="pt-wrap pt-access">
        <p>
          Entrez l&apos;adresse courriel utilisée lors de vos réservations. Vous recevrez un lien personnel vers vos archives : aucun mot de
          passe à retenir.
        </p>
        <AccessForm />
        <p className="pt-access-help">
          Vous avez déjà reçu un courriel de livraison? Le lien « Récupérer mes fichiers » vous mène aussi à vos fichiers.
          {email ? (
            <>
              {" "}
              Un problème? Écrivez à <a href={`mailto:${email}`}>{email}</a>.
            </>
          ) : null}
        </p>
      </main>
      <PortalFooter settings={settings} />
    </div>
  );
}
