import Link from "next/link";
import { redirect } from "next/navigation";
import { getClientAccount } from "@/lib/client-auth";
import { getSettings } from "@/lib/settings";
import { AccessForm } from "./access-form";
import { LoginForm } from "./auth-forms";
import { PortalShell } from "./shell";

export const metadata = { title: "Espace client · Connexion" };

export default async function EspaceClientLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ lien?: string }>;
}) {
  if (await getClientAccount()) redirect("/espace-client/compte");
  const { lien } = await searchParams;
  const settings = await getSettings();
  const email = settings.businessEmail;

  return (
    <PortalShell
      title="Espace client"
      subtitle={<span>Vos rendez-vous, photos, vidéos et plans au même endroit</span>}
    >
      {lien === "expire" ? (
        <p className="pt-error pt-form-error" role="alert">
          Ce lien de confirmation a expiré ou a déjà servi. Connectez-vous : si votre adresse n&apos;est pas encore confirmée, un nouveau
          lien vous sera envoyé.
        </p>
      ) : null}

      <h2 className="pt-auth-h">Se connecter</h2>
      <LoginForm />

      <div className="pt-auth-alt">
        <p>
          <strong>Première visite?</strong> Créez votre compte avec l&apos;adresse courriel de vos réservations.
        </p>
        <Link href="/espace-client/inscription" className="pt-btn pt-btn-light">
          Créer mon compte
        </Link>
      </div>

      <details className="pt-auth-link">
        <summary>Ou recevoir un lien d&apos;accès par courriel, sans mot de passe</summary>
        <AccessForm />
      </details>

      {email ? (
        <p className="pt-access-help">
          Un problème? Écrivez à <a href={`mailto:${email}`}>{email}</a>.
        </p>
      ) : null}
    </PortalShell>
  );
}
