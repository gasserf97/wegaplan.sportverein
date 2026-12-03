import { currentClubId } from "@/lib/tenant-context";

/** true, wenn die Ressource zum Verein der aktuellen Anfrage gehört. */
export async function isInCurrentClub(
  resourceClubId: string | null | undefined,
): Promise<boolean> {
  const clubId = await currentClubId();
  if (!clubId || !resourceClubId) return false;
  return resourceClubId === clubId;
}

/** Club der Anfrage oder null (Plattform ohne Vereinskontext). */
export async function requestClubId(): Promise<string | null> {
  return currentClubId();
}

/**
 * Verein für Kind-Tabellen ohne eigenes clubId (Abos, Anmeldungen, Reservierungen).
 * Ohne Vereinskontext trifft der Filter keine Zeile, damit ein Job nicht alle Vereine mischt.
 */
export async function isolatedClubId(): Promise<{ clubId: string }> {
  const clubId = await currentClubId();
  return { clubId: clubId ?? "__none__" };
}
