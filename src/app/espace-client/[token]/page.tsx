import { notFound } from "next/navigation";
import { formatDate } from "@/lib/datetime";
import { deliveryUrl } from "@/lib/delivery";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { presignGet } from "@/lib/storage";
import { PortalFooter, PortalHelp, PortalTopBar } from "../../portal-chrome";

export default async function EspaceClientPage({ params }: PageProps<"/espace-client/[token]">) {
  const { token } = await params;
  const [client, settings] = await Promise.all([
    prisma.client.findUnique({
      where: { portalToken: token },
      include: {
        deliveries: {
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          include: { files: { where: { status: "READY" }, select: { id: true, thumbKey: true, webKey: true } } },
        },
      },
    }),
    getSettings(),
  ]);
  if (!client) notFound();

  const cards = await Promise.all(
    client.deliveries.map(async (d) => {
      const cover = d.files.find((f) => f.id === d.coverFileId) ?? d.files.find((f) => f.thumbKey);
      return {
        id: d.id,
        title: d.title,
        url: deliveryUrl(d.token),
        date: d.publishedAt ? formatDate(d.publishedAt, settings.timezone) : null,
        count: d.files.length,
        img: cover?.thumbKey ? await presignGet(cover.thumbKey) : null,
      };
    }),
  );

  return (
    <div className="pt">
      <PortalTopBar />
      <section className="pt-hero pt-hero-plain">
        <div className="pt-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/effetmat-vague.svg" alt="" width={150} height={150} style={{ margin: "-60px 0 -50px -18px" }} />
          <h1>Bonjour {client.name.split(/\s+/)[0]}</h1>
          <p className="pt-meta">
            <span>Votre espace client</span>
            <span>
              {cards.length} inscription{cards.length > 1 ? "s" : ""}
            </span>
          </p>
        </div>
      </section>
      <main className="pt-wrap">
        {cards.length ? (
          <div className="pt-cards">
            {cards.map((c) => (
              <a key={c.id} href={c.url} className="pt-card">
                <div className="pt-card-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.img ? <img src={c.img} alt="" loading="lazy" /> : null}
                </div>
                <div className="pt-card-body">
                  <b>{c.title}</b>
                  <span>
                    {c.date ? `Livré le ${c.date} · ` : ""}
                    {c.count} fichier{c.count > 1 ? "s" : ""}
                  </span>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <p style={{ marginTop: 40 }}>Vos fichiers apparaîtront ici dès votre première livraison.</p>
        )}
        <PortalHelp settings={settings} />
      </main>
      <PortalFooter settings={settings} />
    </div>
  );
}
