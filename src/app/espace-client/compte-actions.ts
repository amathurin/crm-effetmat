"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  PASSWORD_MIN,
  accountLinkUrl,
  appUrl,
  clearAttempts,
  endClientSession,
  getClientAccount,
  hashPassword,
  normalizeEmail,
  readAccountToken,
  startClientSession,
  tooManyAttempts,
  verifyPassword,
} from "@/lib/client-auth";
import { sendEmail } from "@/lib/email/send";
import { accountExistsEmail, accountResetEmail, accountVerifyEmail } from "@/lib/email/templates";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export type AccountFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  sent?: boolean;
  ok?: boolean;
  /** Valeurs à réafficher après une erreur (jamais les mots de passe). */
  values?: Record<string, string>;
};

const MINUTE = 60_000;
const emailSchema = z.string().trim().toLowerCase().max(200).pipe(z.email("Adresse courriel invalide."));
const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Au moins ${PASSWORD_MIN} caractères.`)
  .max(200, "Mot de passe trop long.");

const field = (fd: FormData, k: string) => String(fd.get(k) ?? "");

async function mailFrom() {
  const settings = await getSettings();
  return { settings, replyTo: settings.businessEmail || undefined };
}

// ---------------------------------------------------------------------------
// Connexion
// ---------------------------------------------------------------------------

export async function loginAction(_prev: AccountFormState, fd: FormData): Promise<AccountFormState> {
  const email = emailSchema.safeParse(field(fd, "email"));
  const password = field(fd, "password");
  const values = { email: field(fd, "email") };
  if (!email.success || !password) return { error: "Entrez votre courriel et votre mot de passe.", values };

  const key = `login:${email.data}`;
  if (tooManyAttempts(key, 8, 15 * MINUTE)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes ou réinitialisez votre mot de passe.", values };
  }

  const account = await prisma.clientAccount.findUnique({ where: { email: email.data } });
  const valid = await verifyPassword(password, account?.passwordHash);
  if (!account || !valid) return { error: "Courriel ou mot de passe incorrect.", values };

  if (!account.emailVerifiedAt) {
    const { settings, replyTo } = await mailFrom();
    const mail = accountVerifyEmail({
      name: account.name,
      url: accountLinkUrl("verify", account),
      businessName: settings.businessName,
    });
    await sendEmail({ to: account.email, ...mail, replyTo });
    return {
      error:
        "Confirmez d'abord votre adresse courriel : nous venons de vous renvoyer le lien de confirmation (regardez aussi dans vos indésirables).",
      values,
    };
  }

  clearAttempts(key);
  await startClientSession(account);
  redirect("/espace-client/compte");
}

// ---------------------------------------------------------------------------
// Création de compte
// ---------------------------------------------------------------------------

const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Votre nom est requis.").max(120),
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "Les deux mots de passe ne correspondent pas.",
    path: ["confirm"],
  });

export async function signupAction(_prev: AccountFormState, fd: FormData): Promise<AccountFormState> {
  const parsed = signupSchema.safeParse({
    name: field(fd, "name"),
    email: field(fd, "email"),
    password: field(fd, "password"),
    confirm: field(fd, "confirm"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      fieldErrors[k] ??= issue.message;
    }
    return {
      error: "Vérifiez le formulaire.",
      fieldErrors,
      values: { name: field(fd, "name"), email: field(fd, "email") },
    };
  }
  const { name, password } = parsed.data;
  const email = normalizeEmail(parsed.data.email);

  // Même réponse dans tous les cas : on ne révèle pas si l'adresse a déjà un compte.
  if (tooManyAttempts(`signup:${email}`, 3, 60 * MINUTE)) return { sent: true };

  const { settings, replyTo } = await mailFrom();
  const existing = await prisma.clientAccount.findUnique({ where: { email } });

  if (existing?.emailVerifiedAt) {
    const mail = accountExistsEmail({
      name: existing.name,
      loginUrl: `${appUrl()}/espace-client`,
      resetUrl: `${appUrl()}/espace-client/mot-de-passe-oublie`,
    });
    await sendEmail({ to: email, ...mail, replyTo });
    return { sent: true };
  }

  const passwordHash = await hashPassword(password);
  const account = existing
    ? await prisma.clientAccount.update({ where: { id: existing.id }, data: { name, passwordHash } })
    : await prisma.clientAccount.create({ data: { email, name, passwordHash } });

  const mail = accountVerifyEmail({
    name: account.name,
    url: accountLinkUrl("verify", account),
    businessName: settings.businessName,
  });
  await sendEmail({ to: email, ...mail, replyTo });
  return { sent: true };
}

// ---------------------------------------------------------------------------
// Mot de passe oublié / réinitialisation
// ---------------------------------------------------------------------------

export async function forgotPasswordAction(_prev: AccountFormState, fd: FormData): Promise<AccountFormState> {
  const email = emailSchema.safeParse(field(fd, "email"));
  if (!email.success) {
    return { error: "Entrez une adresse courriel valide.", values: { email: field(fd, "email") } };
  }

  if (tooManyAttempts(`forgot:${email.data}`, 3, 30 * MINUTE)) return { sent: true };

  const account = await prisma.clientAccount.findUnique({ where: { email: email.data } });
  if (account) {
    const { replyTo } = await mailFrom();
    const mail = accountResetEmail({ name: account.name, url: accountLinkUrl("reset", account) });
    await sendEmail({ to: account.email, ...mail, replyTo });
  }
  return { sent: true };
}

const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "Les deux mots de passe ne correspondent pas.",
    path: ["confirm"],
  });

export async function resetPasswordAction(_prev: AccountFormState, fd: FormData): Promise<AccountFormState> {
  const account = await readAccountToken("reset", field(fd, "token"));
  if (!account) {
    return { error: "Ce lien a expiré ou a déjà servi. Demandez un nouveau lien de réinitialisation." };
  }
  const parsed = newPasswordSchema.safeParse({ password: field(fd, "password"), confirm: field(fd, "confirm") });
  if (!parsed.success) {
    return { error: "Vérifiez le formulaire.", fieldErrors: firstErrors(parsed.error) };
  }

  const updated = await prisma.clientAccount.update({
    where: { id: account.id },
    data: {
      passwordHash: await hashPassword(parsed.data.password),
      sessionVersion: { increment: 1 }, // déconnecte les autres appareils, lien à usage unique
      // Le lien a été reçu par courriel : l'adresse est donc confirmée.
      emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
    },
  });
  clearAttempts(`login:${updated.email}`);
  await startClientSession(updated);
  redirect("/espace-client/compte?mdp=1");
}

// ---------------------------------------------------------------------------
// Changement de mot de passe (connecté)
// ---------------------------------------------------------------------------

export async function changePasswordAction(_prev: AccountFormState, fd: FormData): Promise<AccountFormState> {
  const account = await getClientAccount();
  if (!account) redirect("/espace-client");

  if (tooManyAttempts(`change:${account.id}`, 8, 15 * MINUTE)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  }
  const ok = await verifyPassword(field(fd, "current"), account.passwordHash);
  if (!ok) return { error: "Mot de passe actuel incorrect.", fieldErrors: { current: "Incorrect." } };

  const parsed = newPasswordSchema.safeParse({ password: field(fd, "password"), confirm: field(fd, "confirm") });
  if (!parsed.success) {
    return { error: "Vérifiez le formulaire.", fieldErrors: firstErrors(parsed.error) };
  }

  const updated = await prisma.clientAccount.update({
    where: { id: account.id },
    data: { passwordHash: await hashPassword(parsed.data.password), sessionVersion: { increment: 1 } },
  });
  // Les autres appareils sont déconnectés; celui-ci reste connecté.
  await startClientSession(updated);
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await endClientSession();
  redirect("/espace-client");
}

function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "form");
    out[k] ??= issue.message;
  }
  return out;
}
