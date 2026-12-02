/**
 * Vereinsmitgliedschaft ist Pflicht, bevor Kurse und Zusatzmitgliedschaften
 * gebucht werden. Gilt ab 02.12.2026 00:00 Europe/Rome.
 *
 * Eigene Datei ohne Prisma – sicher in Client-Komponenten.
 */
export const MEMBERSHIP_NOTICES_FROM_MS = Date.parse(
  "2026-12-02T00:00:00+01:00",
);

export function shouldShowMembershipNotices(now = new Date()) {
  return now.getTime() >= MEMBERSHIP_NOTICES_FROM_MS;
}
