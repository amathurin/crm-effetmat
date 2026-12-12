/** Valeur enregistrée comme « adresse » pour une rencontre en ligne (Google Meet). */
export const ONLINE_ADDRESS = "En ligne (Google Meet)";

export function isOnlineAddress(address: string | null | undefined): boolean {
  return address === ONLINE_ADDRESS;
}
