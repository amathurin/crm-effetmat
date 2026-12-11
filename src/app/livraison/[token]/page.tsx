import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { formatBytes } from "@/lib/bytes";
import { formatDate } from "@/lib/datetime";
import { gallerySections } from "@/lib/delivery";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { presignGet } from "@/lib/storage";
import { DownloadAll, SectionGallery } from "./gallery";
import { PortalFooter, PortalHelp, PortalTopBar } from "../../portal-chrome";

export async function generateMetadata({ params }: PageProps<"/livraison/[token]">): Promise<Metadata> {
  const { token } = await params;
  const d = await prisma.delivery.findUnique({ where: { token }, select: { title: true } });
  return { title: d ? d.title : "Livraison introuvable" };
}

export default async function LivraisonPage({ params }: PageProps<"/livraison/[token]">) {
  const { token } = await params;
  const [delivery, settings, session] = await Promise.all([
    prisma.delivery.findUnique({
      where: { token },
      include: { client: { select: { name: true, portalToken: true } }, files: true },
    }),
    getSettings(),
    auth(),
  ]);
  if (!delivery) notFound();
  const tz = settings.timezone;

  if (delivery.status !== "PUBLISHED") {
    return (
      <div className="pt">
        <PortalTopBar />
        <section className="pt-hero pt-hero-plain">
          <div className="pt-wrap">
            <h1>{delivery.title}</h1>
            <p>Vos fichiers seront bientôt disponibles ici. Vous recevrez un courriel dès qu&apos;ils seront prêts.</p>
          </div>
        </section>
        <PortalFooter settings={settings} />
      </div>
    );
  }

  // Statistique de consultation (pas pour le propriétaire connecté qui prévisualise).
  if (!session?.user) {
    await prisma.delivery.update({ where: { id: delivery.id }, data: { viewCount: { increment: 1 }, viewedAt: new Date() } });
  }

  const sections = await gallerySections(delivery.files);
  const cover = delivery.files.find((f) => f.id === delivery.coverFileId && f.status === "READY");
  const coverUrl = cover ? await presignGet(cover.webKey ?? cover.key) : null;
  const total = sections.reduce((s, x) => s + x.files.reduce((a, f) => a + f.size, 0), 0);

  return (
    <div className="pt">
      <PortalTopBar>{sections.length ? <DownloadAll title={delivery.title} sections={sections} /> : null}</PortalTopBar>

      <section className={coverUrl ? "pt-hero" : "pt-hero pt-hero-plain"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {coverUrl ? <img src={coverUrl} alt="" /> : null}
        <div className="pt-wrap">
          <h1>{delivery.title}</h1>
          <p className="pt-meta">
            <span>{delivery.client.name}</span>
            {delivery.publishedAt ? <span>Livré le {formatDate(delivery.publishedAt, tz)}</span> : null}
            <span>{formatBytes(total)}</span>
          </p>
        </div>
      </section>

      <main className="pt-wrap">
        {sections.length > 1 ? (
          <nav className="pt-toc" aria-label="Sections">
            {sections.map((s) => (
              <a key={s.category} href={`#${s.category.toLowerCase()}`}>
                <b>{s.label}</b>
                <span>
                  {s.files.length} fichier{s.files.length > 1 ? "s" : ""}
                </span>
              </a>
            ))}
          </nav>
        ) : null}

        {sections.map((s) => (
          <SectionGallery key={s.category} title={delivery.title} section={s} />
        ))}

        <PortalHelp settings={settings} portalToken={delivery.client.portalToken} />
      </main>

      <PortalFooter settings={settings} />
    </div>
  );
}
