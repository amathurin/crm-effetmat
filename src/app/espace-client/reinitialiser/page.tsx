import Link from "next/link";
import { readAccountToken } from "@/lib/client-auth";
import { ResetForm } from "../auth-forms";
import { PortalShell } from "../shell";

export const metadata = { title: "Espace client · Nouveau mot de passe" };

export default async function ReinitialiserPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const account = await readAccountToken("reset", t);
  return (
    <PortalShell title="Nouveau mot de passe">
      {account && t ? (
        <>
          <p>
            Compte : <strong>{account.email}</strong>
          </p>
          <ResetForm token={t} />
        </>
      ) : (
        <div className="pt-access-done" role="alert">
          <h2>Lien expiré</h2>
          <p>
            Ce lien a expiré ou a déjà servi. <Link href="/espace-client/mot-de-passe-oublie">Demander un nouveau lien</Link>
          </p>
        </div>
      )}
    </PortalShell>
  );
}
