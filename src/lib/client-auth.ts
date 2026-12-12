import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ClientAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Authentification de l'espace client, indépendante de la connexion du
 * propriétaire (Auth.js). Session = cookie signé (HMAC, AUTH_SECRET) qui
 * contient l'id du compte, sa version de session et une date d'expiration.
 * Les liens de confirmation / réinitialisation sont aussi signés : aucune
 * table de jetons à gérer, et changer le mot de passe les invalide.
 */

const COOKIE = "em_client";
const SESSION_DAYS = 30;
export const PASSWORD_MIN = 8;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET manquant");
  return s;
}

function mac(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 11);
}

let dummy: Promise<string> | null = null;

/**
 * Compare le mot de passe; sans compte, compare quand même à un hachage
 * factice pour que le temps de réponse ne révèle pas si l'adresse existe.
 */
export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  if (!hash) {
    dummy ??= bcrypt.hash("compte-inexistant", 11);
    await bcrypt.compare(password, await dummy);
    return false;
  }
  return bcrypt.compare(password, hash);
}

// ---------------------------------------------------------------------------
// Jetons signés (confirmation du courriel, réinitialisation du mot de passe)
// ---------------------------------------------------------------------------

type Purpose = "verify" | "reset";
const TOKEN_TTL_MS: Record<Purpose, number> = {
  verify: 3 * 24 * 3_600_000, // 3 jours
  reset: 60 * 60_000, // 1 heure
};

function tokenPayload(purpose: Purpose, account: ClientAccount, exp: number): string {
  // La version de session et l'adresse font partie de la signature : le lien
  // devient invalide dès que le mot de passe change ou qu'il a servi.
  return `client-${purpose}:${account.id}:${exp}:${account.sessionVersion}:${account.email}`;
}

export function makeAccountToken(purpose: Purpose, account: ClientAccount): string {
  const exp = Date.now() + TOKEN_TTL_MS[purpose];
  return `${account.id}.${exp}.${mac(tokenPayload(purpose, account, exp))}`;
}

export async function readAccountToken(
  purpose: Purpose,
  token: string | null | undefined,
): Promise<ClientAccount | null> {
  if (!token) return null;
  const [id, expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!id || !sig || !Number.isFinite(exp) || exp < Date.now()) return null;
  const account = await prisma.clientAccount.findUnique({ where: { id } });
  if (!account) return null;
  return safeEqual(sig, mac(tokenPayload(purpose, account, exp))) ? account : null;
}

export function accountLinkUrl(purpose: Purpose, account: ClientAccount): string {
  const token = makeAccountToken(purpose, account);
  return purpose === "verify"
    ? `${appUrl()}/espace-client/confirmer?t=${encodeURIComponent(token)}`
    : `${appUrl()}/espace-client/reinitialiser?t=${encodeURIComponent(token)}`;
}

// ---------------------------------------------------------------------------
// Session (cookie)
// ---------------------------------------------------------------------------

export async function startClientSession(account: ClientAccount): Promise<void> {
  const exp = Date.now() + SESSION_DAYS * 24 * 3_600_000;
  const body = `${account.id}.${account.sessionVersion}.${exp}`;
  const jar = await cookies();
  jar.set(COOKIE, `${body}.${mac(`client-session:${body}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(exp),
  });
  await prisma.clientAccount.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });
}

export async function endClientSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

/** Compte connecté (courriel confirmé), ou null. */
export async function getClientAccount(): Promise<ClientAccount | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [id, version, expRaw, sig] = parts;
  const body = `${id}.${version}.${expRaw}`;
  if (!safeEqual(sig, mac(`client-session:${body}`))) return null;
  if (Number(expRaw) < Date.now()) return null;
  const account = await prisma.clientAccount.findUnique({ where: { id } });
  if (!account || !account.emailVerifiedAt) return null;
  if (String(account.sessionVersion) !== version) return null; // mot de passe changé depuis
  return account;
}

export async function requireClientAccount(): Promise<ClientAccount> {
  const account = await getClientAccount();
  if (!account) redirect("/espace-client");
  return account;
}

// ---------------------------------------------------------------------------
// Limite de tentatives (simple, par instance)
// ---------------------------------------------------------------------------

const attempts = new Map<string, { n: number; since: number }>();

/** true si la clé a dépassé `max` tentatives dans la fenêtre. */
export function tooManyAttempts(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = attempts.get(key);
  if (!cur || now - cur.since > windowMs) {
    attempts.set(key, { n: 1, since: now });
    if (attempts.size > 10_000) attempts.clear();
    return false;
  }
  cur.n += 1;
  return cur.n > max;
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}
