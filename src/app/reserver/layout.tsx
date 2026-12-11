import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { PortalFooter, PortalTopBar } from "../portal-chrome";
import "../portal.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Réserver une séance — effetmat",
  description: "Réservez votre séance de photo ou de vidéo immobilière directement dans l'horaire d'effetmat.",
};

export default async function ReserverLayout({ children }: { children: React.ReactNode }) {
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
          <h1>Réserver une séance</h1>
          <p className="pt-meta">
            <span>Photo et vidéo immobilière</span>
            <span>Lévis · Québec · Partout au Québec</span>
          </p>
        </div>
      </section>
      <main className="pt-wrap pt-booking">{children}</main>
      {settings.businessEmail || settings.businessPhone ? (
        <p className="pt-wrap" style={{ marginTop: 32, fontSize: 14, color: "var(--pt-muted)" }}>
          Une question avant de réserver?{" "}
          {settings.businessEmail ? <a href={`mailto:${settings.businessEmail}`}>{settings.businessEmail}</a> : null}
          {settings.businessEmail && settings.businessPhone ? " · " : null}
          {settings.businessPhone ? <a href={`tel:${settings.businessPhone.replace(/[^\d+]/g, "")}`}>{settings.businessPhone}</a> : null}
        </p>
      ) : null}
      <PortalFooter settings={settings} />
    </div>
  );
}
