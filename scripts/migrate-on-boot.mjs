import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Der Demo-Dienst auf Render (asclajen-6y0m) übernimmt geänderte
 * preDeploy-Befehle aus render.yaml nicht. Migrationen laufen deshalb
 * beim Start, wo die private Datenbank erreichbar ist.
 * Ein Fehlschlag beendet den Prozess nicht: der Web-Server soll hochkommen
 * und den Prisma-Code anzeigen, statt beim Deploy hängen zu bleiben.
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

const result = spawnSync(bin, ["migrate", "deploy"], { stdio: "inherit" });
if (result.status !== 0) {
  console.error(
    `migrate-on-boot: prisma migrate deploy beendet mit Status ${result.status ?? "unbekannt"}`,
  );
}
