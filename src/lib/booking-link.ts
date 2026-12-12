import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lien personnel « gérer mon rendez-vous » : id de la réservation + signature
 * HMAC (AUTH_SECRET). Aucun stockage requis ; impossible à deviner.
 */
function sign(id: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET manquant");
  return createHmac("sha256", secret)
    .update(`booking-manage:${id}`)
    .digest("base64url")
    .slice(0, 32);
}

export function bookingManageToken(id: string): string {
  return `${id}.${sign(id)}`;
}

export function bookingManageUrl(id: string): string {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  return `${appUrl}/rendez-vous/${bookingManageToken(id)}`;
}

/** Renvoie l'id de la réservation si le jeton est valide, sinon null. */
export function verifyBookingToken(token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  let expected: Buffer;
  try {
    expected = Buffer.from(sign(id));
  } catch {
    return null;
  }
  if (given.length !== expected.length) return null;
  return timingSafeEqual(given, expected) ? id : null;
}
