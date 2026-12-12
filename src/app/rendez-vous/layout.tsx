import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { PortalFooter, PortalTopBar } from "../portal-chrome";
import "../portal.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Votre rendez-vous — effetmat",
  robots: { index: false, follow: false },
};

export default async function RendezVousLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <div className="pt">
      <PortalTopBar>
        <a href="https://effetmat.com" className="pt-btn pt-btn-light">
          effetmat.com
        </a>
      </PortalTopBar>
      <section className="pt-hero pt-hero-plain pt-hero-compact">
        <div className="pt-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pt-wave" src="/effetmat-vague.svg" alt="" width={120} height={120} />
          <h1>Votre rendez-vous</h1>
          <p className="pt-meta">
            <span>Photo et vidéo immobilière</span>
          </p>
        </div>
      </section>
      <main className="pt-wrap pt-booking">{children}</main>
      <PortalFooter settings={settings} />
    </div>
  );
}
