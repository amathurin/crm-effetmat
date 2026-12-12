import { ForgotForm } from "../auth-forms";
import { PortalShell } from "../shell";

export const metadata = { title: "Espace client · Mot de passe oublié" };

export default function MotDePasseOubliePage() {
  return (
    <PortalShell title="Mot de passe oublié" subtitle={<span>Recevez un lien pour en choisir un nouveau</span>}>
      <ForgotForm />
    </PortalShell>
  );
}
