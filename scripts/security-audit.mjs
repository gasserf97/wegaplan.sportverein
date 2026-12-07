/**
 * Prüft npm-Schwachstellen aus dem Lockfile.
 *
 * Abbruch nur bei hoher oder kritischer Lücke in den Produktionsabhängigkeiten,
 * für die ein Fix ohne Major-Sprung existiert. Ein angebotener Downgrade
 * (isSemVerMajor) gilt nicht als brauchbarer Fix.
 *
 * Aufruf: node scripts/security-audit.mjs
 */
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const BLOCKING_SEVERITY = new Set(["high", "critical"]);
const SEVERITY_RANK = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 };

export function isBlockingFix(fixAvailable) {
  if (fixAvailable === true) return true;
  if (fixAvailable && typeof fixAvailable === "object") {
    return fixAvailable.isSemVerMajor !== true;
  }
  return false;
}

function titlesOf(via) {
  if (!Array.isArray(via)) return [];
  return via
    .filter((entry) => entry && typeof entry === "object" && entry.title)
    .map((entry) => entry.title);
}

function fixLabel(fixAvailable) {
  if (fixAvailable === true) return "Fix im bestehenden Bereich";
  if (fixAvailable && typeof fixAvailable === "object") {
    const target = `${fixAvailable.name}@${fixAvailable.version}`;
    if (fixAvailable.isSemVerMajor) return `nur per Major/Downgrade (${target})`;
    return `Fix ${target}`;
  }
  return "kein Fix gemeldet";
}

export function classify(vulnerabilities) {
  const blocking = [];
  const noted = [];
  for (const [name, info] of Object.entries(vulnerabilities ?? {})) {
    const item = {
      name,
      severity: info.severity ?? "unknown",
      fix: fixLabel(info.fixAvailable),
      titles: titlesOf(info.via),
    };
    if (BLOCKING_SEVERITY.has(info.severity) && isBlockingFix(info.fixAvailable)) {
      blocking.push(item);
    } else {
      noted.push(item);
    }
  }
  const bySeverity = (a, b) =>
    (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9) ||
    a.name.localeCompare(b.name);
  blocking.sort(bySeverity);
  noted.sort(bySeverity);
  return { blocking, noted };
}

function runAudit(omitDev) {
  const args = ["audit", "--json", "--package-lock-only"];
  if (omitDev) args.push("--omit=dev");
  const result = spawnSync("npm", args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  if (!result.stdout) {
    const detail = (result.stderr || "").trim() || "npm audit lieferte keine Ausgabe.";
    throw new Error(detail);
  }
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    throw new Error("npm audit lieferte kein JSON.");
  }
  if (report.error) {
    const detail = report.error.summary || report.error.detail || "npm audit ist fehlgeschlagen.";
    throw new Error(detail);
  }
  return report;
}

function printItems(items, annotate) {
  for (const item of items) {
    console.log(`- ${item.severity}  ${item.name}  ${item.fix}`);
    for (const title of item.titles) console.log(`  ${title}`);
    if (annotate && process.env.GITHUB_ACTIONS) {
      const title = item.titles[0] || item.fix;
      console.log(`::${annotate} title=${item.name}::${item.severity}: ${title}`);
    }
  }
}

function main() {
  const production = runAudit(true);
  const development = runAudit(false);
  const prod = classify(production.vulnerabilities);
  const devNames = new Set(Object.keys(production.vulnerabilities ?? {}));
  const devOnly = {};
  for (const [name, info] of Object.entries(development.vulnerabilities ?? {})) {
    if (!devNames.has(name)) devOnly[name] = info;
  }
  const dev = classify(devOnly);

  const counts = production.metadata?.vulnerabilities;
  if (counts) {
    console.log(
      `Produktion: ${counts.critical} kritisch, ${counts.high} hoch, ${counts.moderate} mittel, ${counts.low} niedrig.`,
    );
  }
  console.log("");
  console.log("Blockierend (hoch oder kritisch, Fix ohne Major-Sprung):");
  if (prod.blocking.length === 0) console.log("- keine");
  else printItems(prod.blocking, "error");

  console.log("");
  console.log("Zur Kenntnis (Produktion, bricht nicht ab):");
  if (prod.noted.length === 0) console.log("- keine");
  else printItems(prod.noted, "warning");

  if (dev.blocking.length || dev.noted.length) {
    console.log("");
    console.log("Nur Entwicklung (bricht nicht ab):");
    printItems([...dev.blocking, ...dev.noted].sort((a, b) => a.name.localeCompare(b.name)), null);
  }

  if (prod.blocking.length > 0) {
    console.error(
      `\n${prod.blocking.length} blockierende Lücken. Patch- und Minor-Fixes mergen, Major-Updates einzeln prüfen.`,
    );
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
