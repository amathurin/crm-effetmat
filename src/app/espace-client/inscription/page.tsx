import { redirect } from "next/navigation";
import { getClientAccount } from "@/lib/client-auth";
import { SignupForm } from "../auth-forms";
import { PortalShell } from "../shell";

export const metadata = { title: "Espace client · Créer un compte" };

export default async function InscriptionPage() {
  if (await getClientAccount()) redirect("/espace-client/compte");
  return (
    <PortalShell title="Créer mon compte" subtitle={<span>Accès à vos rendez-vous et à vos fichiers</span>}>
      <SignupForm />
    </PortalShell>
  );
}
