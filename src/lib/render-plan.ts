const MB = 1024 * 1024;
const GB = 1024 * MB;

/** Legacy web names from before Render's August 2026 plan ids. */
const WEB_LEGACY_RAM: Record<string, number> = {
  free: 512 * MB,
  starter: 512 * MB,
  standard: 2 * GB,
  pro: 4 * GB,
  pro_plus: 8 * GB,
  pro_max: 16 * GB,
  pro_ultra: 32 * GB,
};

/** Postgres names whose RAM is not encoded at the end of the id. */
const POSTGRES_LEGACY_RAM: Record<string, number> = {
  free: 256 * MB,
};

/**
 * RAM of a Render compute plan.
 * New ids end in the memory size (`1c-2g`, `0.5c-512mb`). Legacy names are mapped.
 */
export function ramBytesFromRenderPlan(
  plan: string,
  kind: "web" | "postgres",
): number | null {
  const id = plan.trim().toLowerCase();
  if (!id) return null;
  const sized = id.match(/(\d+(?:\.\d+)?)(mb|gb|g)$/);
  if (sized) {
    const amount = Number(sized[1]);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    if (sized[2] === "mb") return Math.round(amount * MB);
    return Math.round(amount * GB);
  }
  const legacy = id.replace(/-/g, "_");
  const table = kind === "postgres" ? POSTGRES_LEGACY_RAM : WEB_LEGACY_RAM;
  return table[legacy] ?? null;
}

export function planIdFromRenderPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { plan?: unknown; serviceDetails?: { plan?: unknown } };
  if (typeof record.plan === "string" && record.plan.trim()) return record.plan.trim();
  const nested = record.serviceDetails?.plan;
  if (typeof nested === "string" && nested.trim()) return nested.trim();
  return null;
}
