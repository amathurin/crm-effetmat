import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { prisma } from "@/lib/prisma";
import { DeliveryForm } from "../delivery-form";

export default async function NewDeliveryPage({ searchParams }: PageProps<"/livraisons/nouveau">) {
  const { clientId } = await searchParams;
  const clients = await prisma.client.findMany({
    where: { archived: false },
    orderBy: { name: "asc" },
    select: { id: true, name: true, company: true },
  });
  return (
    <>
      <PageHeader
        title="Nouvelle livraison"
        description="Astuce : depuis la fiche d'un rendez-vous, « Créer la livraison » reprend le client et l'adresse."
      />
      <Card>
        <CardContent className="py-6">
          <DeliveryForm clients={clients} defaultClientId={typeof clientId === "string" ? clientId : undefined} />
        </CardContent>
      </Card>
    </>
  );
}
