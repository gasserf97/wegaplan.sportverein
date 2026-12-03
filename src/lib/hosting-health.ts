import { promises as fs } from "node:fs";
import path from "node:path";
import {
  CONCURRENT_METRIC_ID,
  concurrentPeakId,
  concurrentValueLabel,
  countOnlineUsers,
  ONLINE_WINDOW_MS,
} from "@/lib/concurrent-users";
import { prisma } from "@/lib/prisma";
import { CLUB_TIMEZONE } from "@/lib/format";
import { planIdFromRenderPayload, ramBytesFromRenderPlan } from "@/lib/render-plan";
import { currentClubId } from "@/lib/tenant-context";

export type HealthLevel = "ok" | "warn" | "critical" | "unknown";

export type HealthMetric = {
  id: string;
  label: string;
  level: HealthLevel;
  valueLabel: string;
  detail?: string;
  percent?: number | null;
  upgradeHint?: string | null;
  /** Numeric sample used to track all-time high (bytes, ms, percent, counts). */
  sampleValue?: number | null;
  /** Peak line shows calendar date only (daily counters). */
  peakDayOnly?: boolean;
  peak?: {
    valueLabel: string;
    at: string;
  } | null;
};

export type HostingHealthReport = {
  checkedAt: string;
  overall: HealthLevel;
  metrics: HealthMetric[];
  recommendations: string[];
  renderConfigured: boolean;
  renderError?: string;
};

const WARN_PCT = 70;
const CRITICAL_PCT = 85;

/**
 * Fallback only when the Render API is not configured.
 * With an API key the limit comes from the service plan.
 */
const WEB_RAM_BYTES = 512 * 1024 * 1024;
const DB_RAM_BYTES = 256 * 1024 * 1024;
const DB_CONN_LIMIT = 100;
const DISK_BYTES = 1 * 1024 * 1024 * 1024;

type RenderCapacity = {
  configured: boolean;
  webRamBytes: number | null;
  dbRamBytes: number | null;
  webPlan: string | null;
  dbPlan: string | null;
  error?: string;
};

function env(name: string) {
  return process.env[name]?.trim() ?? "";
}

function levelFromPercent(percent: number | null | undefined): HealthLevel {
  if (percent == null || !Number.isFinite(percent)) return "unknown";
  if (percent >= CRITICAL_PCT) return "critical";
  if (percent >= WARN_PCT) return "warn";
  return "ok";
}

function worstLevel(levels: HealthLevel[]): HealthLevel {
  if (levels.includes("critical")) return "critical";
  if (levels.includes("warn")) return "warn";
  if (levels.includes("ok")) return "ok";
  return "unknown";
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

function formatPercent(percent: number | null | undefined) {
  if (percent == null || !Number.isFinite(percent)) return "—";
  return `${Math.round(percent)} %`;
}

function usageLabel(used: number, limit: number) {
  const percent = (used / limit) * 100;
  return `${formatBytes(used)} / ${formatBytes(limit)} (${formatPercent(percent)})`;
}

function nodeRssMetric(rss: number, capacity: RenderCapacity): HealthMetric {
  const limit = capacity.configured ? capacity.webRamBytes : WEB_RAM_BYTES;
  if (limit == null) {
    return {
      id: "web_rss",
      label: "App-Speicher (Node RSS)",
      level: "unknown",
      valueLabel: formatBytes(rss),
      detail: "Node-Prozess. Das Limit des Render-Tarifs konnte nicht gelesen werden.",
      sampleValue: rss,
      upgradeHint: null,
    };
  }
  const percent = (rss / limit) * 100;
  const level = levelFromPercent(percent);
  return {
    id: "web_rss",
    label: "App-Speicher (Node RSS)",
    level,
    valueLabel: usageLabel(rss, limit),
    detail: capacity.configured
      ? `Node-Prozess. Tarif ${capacity.webPlan}.`
      : "Geschätzt gegen Starter-Limit (512 MB). Mit Render-API genauer.",
    percent,
    sampleValue: rss,
    upgradeHint:
      level === "ok"
        ? null
        : "Web-Service in Render auf einen größeren Tarif hochstufen.",
  };
}

function lastSeriesValue(
  payload: unknown,
): { value: number; unit?: string } | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const series = payload[0] as {
    unit?: string;
    values?: Array<{ value?: number }>;
  };
  const values = series.values;
  if (!Array.isArray(values) || values.length === 0) return null;
  const last = values[values.length - 1];
  if (typeof last?.value !== "number" || !Number.isFinite(last.value)) {
    return null;
  }
  return { value: last.value, unit: series.unit };
}

function toBytes(value: number, unit?: string) {
  const u = (unit ?? "").toUpperCase();
  if (u === "GB") return value * 1024 ** 3;
  if (u === "MB") return value * 1024 ** 2;
  if (u === "KB") return value * 1024;
  return value;
}

function calendarDayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLUB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function collectDailyLoginMetric(): Promise<HealthMetric> {
  const today = calendarDayKey(new Date());
  let count = 0;
  try {
    const recent = await prisma.user.findMany({
      where: {
        lastLoginAt: { gte: new Date(Date.now() - 36 * 60 * 60 * 1000) },
      },
      select: { lastLoginAt: true },
    });
    count = recent.filter(
      (row) => row.lastLoginAt && calendarDayKey(row.lastLoginAt) === today,
    ).length;
  } catch (error) {
    console.error("Hosting-Logins heute", error);
  }
  const clubId = await currentClubId();
  return {
    id: clubId ? `logins_today:${clubId}` : "logins_today",
    label: "User angemeldet (heute)",
    level: "ok",
    valueLabel: String(count),
    detail:
      count === 1
        ? "1 Person war heute in der App online (angemeldet)."
        : `${count} Personen waren heute in der App online (angemeldet).`,
    sampleValue: count,
    peakDayOnly: true,
  };
}

async function collectConcurrentUsersMetric(): Promise<HealthMetric> {
  let count = 0;
  try {
    count = await countOnlineUsers();
  } catch (error) {
    console.error("Hosting-User gleichzeitig", error);
  }
  const windowLabel =
    ONLINE_WINDOW_MS <= 60_000
      ? "der letzten Minute"
      : `den letzten ${Math.round(ONLINE_WINDOW_MS / 60_000)} Minuten`;
  const clubId = await currentClubId();
  return {
    id: clubId ? concurrentPeakId(clubId) : CONCURRENT_METRIC_ID,
    label: "User gleichzeitig online",
    level: "ok",
    valueLabel: concurrentValueLabel(count),
    detail:
      count === 0
        ? `Keine angemeldete Aktivität in ${windowLabel}.`
        : count === 1
          ? `1 angemeldete Person war in ${windowLabel} aktiv.`
          : `${count} angemeldete Personen waren in ${windowLabel} aktiv.`,
    sampleValue: count,
  };
}

async function fetchRenderMetric(
  kind: "memory" | "cpu",
  resourceId: string,
  apiKey: string,
) {
  const end = new Date();
  const start = new Date(end.getTime() - 15 * 60 * 1000);
  const params = new URLSearchParams({
    resource: resourceId,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    resolutionSeconds: "60",
    aggregationMethod: "AVG",
  });
  const response = await fetch(
    `https://api.render.com/v1/metrics/${kind}?${params}`,
    {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      cache: "no-store",
    },
  );
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Render ${kind} ${response.status}: ${body.slice(0, 180)}`);
  }
  return response.json();
}

async function dirSizeBytes(root: string): Promise<number | null> {
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    let total = 0;
    for (const entry of entries) {
      const full = path.join(root, entry.name);
      if (entry.isDirectory()) {
        const nested = await dirSizeBytes(full);
        if (nested != null) total += nested;
      } else if (entry.isFile()) {
        const stat = await fs.stat(full);
        total += stat.size;
      }
    }
    return total;
  } catch {
    return null;
  }
}

async function collectLocalMetrics(capacity: RenderCapacity): Promise<HealthMetric[]> {
  const metrics: HealthMetric[] = [];
  metrics.push(nodeRssMetric(process.memoryUsage().rss, capacity));

  const uploadRoot = env("UPLOAD_DIR") || path.join(process.cwd(), "uploads");
  const usedDisk = await dirSizeBytes(uploadRoot);
  if (usedDisk != null) {
    const diskPercent = (usedDisk / DISK_BYTES) * 100;
    const diskLevel = levelFromPercent(diskPercent);
    metrics.push({
      id: "disk",
      label: "Upload-Speicher",
      level: diskLevel,
      valueLabel: `${formatBytes(usedDisk)} / ${formatBytes(DISK_BYTES)} (${formatPercent(diskPercent)})`,
      detail: uploadRoot,
      percent: diskPercent,
      sampleValue: usedDisk,
      upgradeHint:
        diskLevel === "ok"
          ? null
          : "Persistente Disk in Render vergrößern (Web-Service → Disk).",
    });
  }

  try {
    const t0 = Date.now();
    const rows = await prisma.$queryRaw<
      Array<{ db_bytes: bigint; connections: bigint }>
    >`
      SELECT
        pg_database_size(current_database())::bigint AS db_bytes,
        (SELECT count(*)::bigint FROM pg_stat_activity WHERE datname = current_database()) AS connections
    `;
    const latencyMs = Date.now() - t0;
    const row = rows[0];
    const dbBytes = Number(row?.db_bytes ?? 0);
    const connections = Number(row?.connections ?? 0);

    const storageGuideBytes = 2 * 1024 * 1024 * 1024;
    const storagePercent = (dbBytes / storageGuideBytes) * 100;
    const storageLevel =
      dbBytes >= 1.5 * 1024 ** 3
        ? "critical"
        : dbBytes >= 1 * 1024 ** 3
          ? "warn"
          : "ok";

    metrics.push({
      id: "db_size",
      label: "Postgres-Datenmenge",
      level: storageLevel,
      valueLabel: formatBytes(dbBytes),
      detail: `Richtwert für Upgrade ab ca. 1 GB (aktuell ${formatPercent(storagePercent)} von 2 GB).`,
      percent: Math.min(storagePercent, 100),
      sampleValue: dbBytes,
      upgradeHint:
        storageLevel === "ok"
          ? null
          : "Postgres in Render auf Basic-1gb (oder größer) hochstufen und Speicher erweitern.",
    });

    const connPercent = (connections / DB_CONN_LIMIT) * 100;
    const connLevel = levelFromPercent(connPercent);
    metrics.push({
      id: "db_connections",
      label: "Postgres-Verbindungen",
      level: connLevel,
      valueLabel: `${connections} / ${DB_CONN_LIMIT} (${formatPercent(connPercent)})`,
      percent: connPercent,
      sampleValue: connections,
      upgradeHint:
        connLevel === "ok"
          ? null
          : "Postgres-Plan erhöhen oder Verbindungen prüfen (zu viele parallele Clients).",
    });

    const latencyLevel =
      latencyMs >= 800 ? "critical" : latencyMs >= 300 ? "warn" : "ok";
    metrics.push({
      id: "db_latency",
      label: "DB-Antwortzeit",
      level: latencyLevel,
      valueLabel: `${latencyMs} ms`,
      detail: "Einfache Statusabfrage.",
      sampleValue: latencyMs,
      upgradeHint:
        latencyLevel === "ok"
          ? null
          : "Postgres-Plan erhöhen oder langsame Queries/Last prüfen.",
    });
  } catch (error) {
    metrics.push({
      id: "db_error",
      label: "Postgres",
      level: "critical",
      valueLabel: "nicht erreichbar",
      detail: error instanceof Error ? error.message : "Unbekannter DB-Fehler",
      upgradeHint: "Datenbankstatus in Render prüfen (Postgres-Service).",
    });
  }

  return metrics;
}

function limitForMetric(id: string, capacity: RenderCapacity) {
  if (id === "web_rss" || id === "render_web_memory") {
    return capacity.configured ? capacity.webRamBytes : WEB_RAM_BYTES;
  }
  if (id === "render_db_memory") {
    return capacity.configured ? capacity.dbRamBytes : DB_RAM_BYTES;
  }
  return null;
}

async function applyMetricPeaks(metrics: HealthMetric[], capacity: RenderCapacity) {
  const now = new Date();
  const ids = metrics.map((metric) => metric.id);
  const existing =
    ids.length === 0
      ? []
      : await prisma.hostingMetricPeak.findMany({
          where: { metricId: { in: ids } },
        });
  const byId = new Map(existing.map((row) => [row.metricId, row]));

  for (const metric of metrics) {
    const sample = metric.sampleValue;
    if (sample == null || !Number.isFinite(sample)) {
      const row = byId.get(metric.id);
      metric.peak = row
        ? { valueLabel: row.peakLabel, at: row.peakedAt.toISOString() }
        : null;
      continue;
    }

    const previous = byId.get(metric.id);
    const isNewPeak = !previous || sample > previous.peakValue;
    const peakBytes = isNewPeak ? sample : previous.peakValue;
    const peakAt = isNewPeak ? now : previous.peakedAt;
    const limit = limitForMetric(metric.id, capacity);
    const peakLabel =
      limit != null
        ? usageLabel(peakBytes, limit)
        : isNewPeak
          ? metric.valueLabel
          : previous.peakLabel;
    if (isNewPeak) {
      await prisma.hostingMetricPeak.upsert({
        where: { metricId: metric.id },
        create: {
          metricId: metric.id,
          peakValue: sample,
          peakLabel,
          peakedAt: now,
        },
        update: {
          peakValue: sample,
          peakLabel,
          peakedAt: now,
        },
      });
    }
    metric.peak = {
      valueLabel: peakLabel,
      at: peakAt.toISOString(),
    };
  }
}

async function fetchRenderResource(path: string, apiKey: string) {
  const response = await fetch(`https://api.render.com/v1${path}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Render ${response.status}: ${body.slice(0, 180)}`);
  }
  return response.json() as Promise<unknown>;
}

async function loadRenderCapacity(): Promise<RenderCapacity> {
  const apiKey = env("RENDER_API_KEY");
  const serviceId = env("RENDER_SERVICE_ID");
  const postgresId = env("RENDER_POSTGRES_ID");
  if (!apiKey || (!serviceId && !postgresId)) {
    return {
      configured: false,
      webRamBytes: null,
      dbRamBytes: null,
      webPlan: null,
      dbPlan: null,
    };
  }

  const errors: string[] = [];
  let webPlan: string | null = null;
  let dbPlan: string | null = null;
  let webRamBytes: number | null = null;
  let dbRamBytes: number | null = null;

  await Promise.all([
    serviceId
      ? fetchRenderResource(`/services/${encodeURIComponent(serviceId)}`, apiKey)
          .then((payload) => {
            webPlan = planIdFromRenderPayload(payload);
            webRamBytes = webPlan ? ramBytesFromRenderPlan(webPlan, "web") : null;
            if (!webPlan) errors.push("Web-Tarif fehlt in der Render-Antwort.");
            else if (webRamBytes == null) errors.push(`Unbekannter Web-Tarif ${webPlan}.`);
          })
          .catch((error: unknown) => {
            errors.push(
              error instanceof Error ? error.message : "Web-Tarif fehlgeschlagen",
            );
          })
      : Promise.resolve(),
    postgresId
      ? fetchRenderResource(`/postgres/${encodeURIComponent(postgresId)}`, apiKey)
          .then((payload) => {
            dbPlan = planIdFromRenderPayload(payload);
            dbRamBytes = dbPlan ? ramBytesFromRenderPlan(dbPlan, "postgres") : null;
            if (!dbPlan) errors.push("Postgres-Tarif fehlt in der Render-Antwort.");
            else if (dbRamBytes == null) {
              errors.push(`Unbekannter Postgres-Tarif ${dbPlan}.`);
            }
          })
          .catch((error: unknown) => {
            errors.push(
              error instanceof Error ? error.message : "Postgres-Tarif fehlgeschlagen",
            );
          })
      : Promise.resolve(),
  ]);

  return {
    configured: true,
    webPlan,
    dbPlan,
    webRamBytes,
    dbRamBytes,
    error: errors.length > 0 ? errors.join(" · ") : undefined,
  };
}

function renderRamMetric(input: {
  id: string;
  label: string;
  used: number;
  limit: number | null;
  plan: string | null;
  upgradeHint: string;
}): HealthMetric {
  if (input.limit == null) {
    return {
      id: input.id,
      label: input.label,
      level: "unknown",
      valueLabel: formatBytes(input.used),
      detail: input.plan
        ? `Tarif ${input.plan}`
        : "Tarif-Limit von Render nicht gelesen.",
      sampleValue: input.used,
      upgradeHint: null,
    };
  }
  const percent = (input.used / input.limit) * 100;
  const level = levelFromPercent(percent);
  return {
    id: input.id,
    label: input.label,
    level,
    valueLabel: usageLabel(input.used, input.limit),
    detail: input.plan ? `Tarif ${input.plan}` : undefined,
    percent,
    sampleValue: input.used,
    upgradeHint: level === "ok" ? null : input.upgradeHint,
  };
}

async function collectRenderMetrics(capacity: RenderCapacity): Promise<{
  metrics: HealthMetric[];
  error?: string;
}> {
  const apiKey = env("RENDER_API_KEY");
  const serviceId = env("RENDER_SERVICE_ID");
  const postgresId = env("RENDER_POSTGRES_ID");
  if (!capacity.configured || !apiKey) {
    return { metrics: [] };
  }

  const metrics: HealthMetric[] = [];
  const errors: string[] = [];

  if (serviceId) {
    try {
      const [memJson, cpuJson] = await Promise.all([
        fetchRenderMetric("memory", serviceId, apiKey),
        fetchRenderMetric("cpu", serviceId, apiKey),
      ]);
      const mem = lastSeriesValue(memJson);
      if (mem) {
        const usageBytes =
          mem.unit || mem.value > 10_000
            ? toBytes(mem.value, mem.unit)
            : mem.value * 1024 ** 2;
        metrics.push(
          renderRamMetric({
            id: "render_web_memory",
            label: "Render Web – RAM",
            used: usageBytes,
            limit: capacity.webRamBytes,
            plan: capacity.webPlan,
            upgradeHint: "Web-Service in Render auf einen größeren Tarif hochstufen.",
          }),
        );
      }
      const cpu = lastSeriesValue(cpuJson);
      if (cpu) {
        let percent = cpu.value;
        if (percent <= 2) percent = percent * 100;
        const level = levelFromPercent(percent);
        metrics.push({
          id: "render_web_cpu",
          label: "Render Web – CPU",
          level,
          valueLabel: formatPercent(percent),
          detail: `Service ${serviceId}`,
          percent,
          sampleValue: percent,
          upgradeHint:
            level === "ok"
              ? null
              : "Web-Service in Render auf einen größeren Tarif hochstufen.",
        });
      }
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : "Web-Metriken fehlgeschlagen",
      );
    }
  }

  if (postgresId) {
    try {
      const memJson = await fetchRenderMetric("memory", postgresId, apiKey);
      const mem = lastSeriesValue(memJson);
      if (mem) {
        const usageBytes =
          mem.unit || mem.value > 10_000
            ? toBytes(mem.value, mem.unit)
            : mem.value * 1024 ** 2;
        metrics.push(
          renderRamMetric({
            id: "render_db_memory",
            label: "Render Postgres – RAM",
            used: usageBytes,
            limit: capacity.dbRamBytes,
            plan: capacity.dbPlan,
            upgradeHint: "Postgres in Render auf einen größeren Tarif hochstufen.",
          }),
        );
      }
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : "Postgres-Metriken fehlgeschlagen",
      );
    }
  }

  return {
    metrics,
    error: errors.length > 0 ? errors.join(" · ") : undefined,
  };
}

async function withPeaks(metrics: HealthMetric[], capacity?: RenderCapacity) {
  try {
    await applyMetricPeaks(
      metrics,
      capacity ?? {
        configured: false,
        webRamBytes: null,
        dbRamBytes: null,
        webPlan: null,
        dbPlan: null,
      },
    );
  } catch (error) {
    console.error("Hosting-Höchststände", error);
  }
  return metrics;
}

/** Besucherzahlen des aktuellen Vereins. */
export async function getClubUsage(): Promise<HostingHealthReport> {
  const metrics = await withPeaks([
    await collectDailyLoginMetric(),
    await collectConcurrentUsersMetric(),
  ]);
  return {
    checkedAt: new Date().toISOString(),
    overall: "ok",
    metrics,
    recommendations: [],
    renderConfigured: true,
  };
}

/** Server, Datenbank und Render der ganzen Installation. */
export async function getPlatformHostingHealth(): Promise<HostingHealthReport> {
  const capacity = await loadRenderCapacity();
  const [local, render] = await Promise.all([
    collectLocalMetrics(capacity),
    collectRenderMetrics(capacity),
  ]);
  const metrics = await withPeaks([...render.metrics, ...local], capacity);
  const overall = worstLevel(metrics.map((m) => m.level));
  const recommendations = [
    ...new Set(
      metrics
        .map((m) => m.upgradeHint)
        .filter((hint): hint is string => Boolean(hint)),
    ),
  ];

  if (!capacity.configured) {
    recommendations.push(
      "Für genaue Render-CPU/RAM: RENDER_API_KEY, RENDER_SERVICE_ID und RENDER_POSTGRES_ID in Render Environment setzen.",
    );
  }

  const renderError = [capacity.error, render.error].filter(Boolean).join(" · ");

  return {
    checkedAt: new Date().toISOString(),
    overall,
    metrics,
    recommendations,
    renderConfigured: capacity.configured,
    renderError: renderError || undefined,
  };
}

export function hostingNeedsAttention(report: HostingHealthReport) {
  return report.overall === "warn" || report.overall === "critical";
}
