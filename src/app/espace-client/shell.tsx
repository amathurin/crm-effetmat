import { getSettings } from "@/lib/settings";
import { PortalFooter, PortalTopBar } from "../portal-chrome";

/** Gabarit commun des pages de l'espace client (connexion, compte…). */
export async function PortalShell({
  title,
  subtitle,
  topRight,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const settings = await getSettings();
  return (
    <div className="pt">
      <PortalTopBar>{topRight}</PortalTopBar>
      <section className="pt-hero pt-hero-plain">
        <div className="pt-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/effetmat-vague.svg" alt="" width={150} height={150} style={{ margin: "-60px 0 -50px -18px" }} />
          <h1>{title}</h1>
          {subtitle ? <p className="pt-meta">{subtitle}</p> : null}
        </div>
      </section>
      <main className="pt-wrap pt-access">{children}</main>
      <PortalFooter settings={settings} />
    </div>
  );
}
