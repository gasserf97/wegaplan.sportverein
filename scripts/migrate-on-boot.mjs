import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Der Demo-Dienst auf Render (asclajen-6y0m) übernimmt geänderte
 * preDeploy-Befehle aus render.yaml nicht. Migrationen laufen deshalb
 * beim Start, wo die private Datenbank erreichbar ist.
 * Ein Fehlschlag beendet den Prozess nicht: der Web-Server soll hochkommen
 * und den Prisma-Code anzeigen, statt beim Deploy hängen zu bleiben.
 *
 * Mit SHOWCASE_MODE=1 folgt ein idempotenter Seed (Demo-Verein + Zugänge).
 * Auf dem wegaplan-Dienst legt SEED_PLATFORM_DEMO nur den Verein „demo“ an.
 */
if (!process.env.DATABASE_URL) {
  console.error("migrate-on-boot: DATABASE_URL fehlt, übersprungen");
  process.exit(0);
}

const bin = "node_modules/.bin/prisma";
if (!existsSync(bin)) {
  console.error("migrate-on-boot: prisma CLI fehlt");
  process.exit(0);
}

function runPrisma(args, extraEnv) {
  const result = spawnSync(bin, args, {
    stdio: "inherit",
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
  });
  if (result.status !== 0) {
    console.error(
      `migrate-on-boot: prisma ${args.join(" ")} beendet mit Status ${result.status ?? "unbekannt"}`,
    );
  }
  return result.status === 0;
}

function isShowcaseBoot() {
  if (process.env.SHOWCASE_MODE?.trim() === "1") return true;
  const host = (process.env.RENDER_EXTERNAL_HOSTNAME ?? "").trim().toLowerCase();
  return host === "asclajen-6y0m.onrender.com";
}

/** Nur der Verein slug „demo“ auf dem wegaplan-Dienst. Andere Vereine bleiben unberührt. */
function shouldSeedPlatformDemo() {
  const flag = process.env.SEED_PLATFORM_DEMO?.trim();
  if (flag === "0") return false;
  if (flag === "1") return true;
  const name = (process.env.RENDER_SERVICE_NAME ?? "").trim().toLowerCase();
  const host = (process.env.RENDER_EXTERNAL_HOSTNAME ?? "").trim().toLowerCase();
  if (host === "asclajen-6y0m.onrender.com") return false;
  return name === "wegaplan" || host === "wegaplan.onrender.com";
}

const migrated = runPrisma(["migrate", "deploy"]);
if (migrated && isShowcaseBoot()) {
  runPrisma(["db", "seed"]);
} else if (migrated && shouldSeedPlatformDemo()) {
  const seeded = runPrisma(["db", "seed"], { SEED_PLATFORM_DEMO: "1" });
  if (!seeded) {
    console.error(
      "migrate-on-boot: Demo-Verein auf wegaplan fehlt, Start abgebrochen",
    );
    process.exit(1);
  }
}
