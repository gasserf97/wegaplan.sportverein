import { AsyncLocalStorage } from "node:async_hooks";

type ClubStore = { clubId: string | null };

type TenantGlobal = typeof globalThis & {
  __wegaplanClubAls?: AsyncLocalStorage<ClubStore>;
  __wegaplanClubRequestResolver?: (() => Promise<string | null>) | null;
};

const tenantGlobal = globalThis as TenantGlobal;

/** Eine Instanz für den Prozess, auch wenn das Modul mehrfach gebündelt wird. */
const als =
  tenantGlobal.__wegaplanClubAls ?? new AsyncLocalStorage<ClubStore>();
tenantGlobal.__wegaplanClubAls = als;

/** Wird von der Host-Auflösung gesetzt, sobald die Datenbank bereitsteht. */
export function setClubRequestResolver(fn: () => Promise<string | null>) {
  tenantGlobal.__wegaplanClubRequestResolver = fn;
}

/**
 * Verein dieser Ausführung.
 * Explizit gesetzt (Cron, Seed) hat Vorrang vor dem Host der Anfrage.
 * null = kein Verein (Plattform, Skript).
 */
export async function currentClubId(): Promise<string | null> {
  const stored = als.getStore();
  if (stored) return stored.clubId;
  const resolveFromRequest = tenantGlobal.__wegaplanClubRequestResolver;
  if (!resolveFromRequest) return null;
  try {
    return await resolveFromRequest();
  } catch {
    return null;
  }
}

export function runWithClub<T>(clubId: string, fn: () => Promise<T>): Promise<T> {
  // Native async, damit der Verein auch in Prisma-Thenables sichtbar bleibt.
  // Ein synchron zurückgegebenes Thenable verliert den Kontext in Next.js.
  return als.run({ clubId }, async () => fn());
}
