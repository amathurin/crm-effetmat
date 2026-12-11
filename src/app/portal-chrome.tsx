import type { Settings } from "@prisma/client";
import { clientPortalUrl } from "@/lib/delivery";

/** Éléments communs aux pages publiques (livraison, espace client). */

export function PortalTopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="pt-bar">
      <div className="pt-wrap">
        <a href="https://effetmat.com" aria-label="effetmat">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/effetmat-logo.png" alt="effetmat" width={130} height={30} />
        </a>
        {children}
      </div>
    </header>
  );
}

export function PortalHelp({ settings, portalToken }: { settings: Settings; portalToken?: string | null }) {
  const email = settings.businessEmail;
  const phone = settings.businessPhone;
  return (
    <section className="pt-help">
      <h2>Besoin d&apos;aide?</h2>
      <p>
        <strong>Haute résolution</strong> : les fichiers originaux, pour l&apos;impression et vos archives.{" "}
        <strong>Version web</strong> : des photos plus légères (2048 px), prêtes à téléverser sur Centris et les réseaux sociaux.
      </p>
      <p>
        Sur téléphone, touchez une photo puis « Haute résolution » pour l&apos;enregistrer. Le bouton « Tout télécharger » crée un
        fichier ZIP ; il fonctionne mieux sur ordinateur.
      </p>
      {portalToken ? (
        <p>
          Toutes vos inscriptions sont regroupées dans <a href={clientPortalUrl(portalToken)}>votre espace client</a>.
        </p>
      ) : null}
      {email || phone ? (
        <p>
          Une question? {email ? <a href={`mailto:${email}`}>{email}</a> : null}
          {email && phone ? " · " : null}
          {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> : null}
        </p>
      ) : null}
    </section>
  );
}

export function PortalFooter({ settings }: { settings: Settings }) {
  return (
    <footer className="pt-foot">
      <div className="pt-wrap">
        <span>© {new Date().getFullYear()} {settings.businessName || "effetmat"} · Photo et vidéo immobilière</span>
        <a href="https://effetmat.com">effetmat.com</a>
      </div>
    </footer>
  );
}
