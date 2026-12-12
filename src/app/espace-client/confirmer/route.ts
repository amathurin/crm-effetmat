import { NextResponse, type NextRequest } from "next/server";
import { appUrl, readAccountToken, startClientSession } from "@/lib/client-auth";
import { prisma } from "@/lib/prisma";

/** Lien reçu par courriel après l'inscription : confirme l'adresse et connecte. */
export async function GET(req: NextRequest) {
  const account = await readAccountToken("verify", req.nextUrl.searchParams.get("t"));
  if (!account) return NextResponse.redirect(`${appUrl()}/espace-client?lien=expire`);

  const updated = await prisma.clientAccount.update({
    where: { id: account.id },
    // La version change : le lien ne peut servir qu'une fois.
    data: { emailVerifiedAt: account.emailVerifiedAt ?? new Date(), sessionVersion: { increment: 1 } },
  });
  await startClientSession(updated);
  return NextResponse.redirect(`${appUrl()}/espace-client/compte?bienvenue=1`);
}
