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

function runPrisma(args) {
  const result = spawnSync(bin, args, { stdio: "inherit" });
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

const migrated = runPrisma(["migrate", "deploy"]);
if (migrated && isShowcaseBoot()) {
  runPrisma(["db", "seed"]);
}
