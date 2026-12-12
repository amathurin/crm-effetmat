import { formatDate } from "@/lib/datetime";
import { deliveryUrl } from "@/lib/delivery";
import { prisma } from "@/lib/prisma";
import { presignGet } from "@/lib/storage";

export type DeliveryCard = {
  id: string;
  title: string;
  url: string;
  date: string | null;
  count: number;
  img: string | null;
};

/** Livraisons publiées des fiches client données (plus récentes d'abord). */
export async function loadDeliveryCards(clientIds: string[], tz: string): Promise<DeliveryCard[]> {
  if (clientIds.length === 0) return [];
  const deliveries = await prisma.delivery.findMany({
    where: { clientId: { in: clientIds }, status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    include: { files: { where: { status: "READY" }, select: { id: true, thumbKey: true } } },
  });
  return Promise.all(
    deliveries.map(async (d) => {
      const cover = d.files.find((f) => f.id === d.coverFileId) ?? d.files.find((f) => f.thumbKey);
      return {
        id: d.id,
        title: d.title,
        url: deliveryUrl(d.token),
        date: d.publishedAt ? formatDate(d.publishedAt, tz) : null,
        count: d.files.length,
        img: cover?.thumbKey ? await presignGet(cover.thumbKey) : null,
      };
    }),
  );
}

export function DeliveryCards({ cards }: { cards: DeliveryCard[] }) {
  if (cards.length === 0) {
    return <p style={{ marginTop: 24 }}>Vos fichiers apparaîtront ici dès votre première livraison.</p>;
  }
  return (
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
  );
}
