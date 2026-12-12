import { requireClientAccount } from "@/lib/client-auth";
import { ChangePasswordForm } from "../../auth-forms";
import { PortalShell } from "../../shell";

export const metadata = { title: "Espace client · Mot de passe" };

export default async function ChangerMotDePassePage() {
  const account = await requireClientAccount();
  return (
    <PortalShell title="Changer mon mot de passe" subtitle={<span>{account.email}</span>}>
      <ChangePasswordForm />
    </PortalShell>
  );
}
