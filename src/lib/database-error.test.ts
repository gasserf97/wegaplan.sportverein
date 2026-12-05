import assert from "node:assert/strict";
import test from "node:test";
import { publicDatabaseErrorCode } from "./database-error";

test("liest den Prisma-Code aus der Fehlermeldung", () => {
  const error = new Error(
    "\nInvalid `prisma.platformAdmin.count()` invocation:\n\nThe table `public.PlatformAdmin` does not exist in the current database.\nP2021",
  );
  assert.equal(publicDatabaseErrorCode(error), "P2021");
});

test("bevorzugt die code-Eigenschaft und verwirft Verbindungsdetails", () => {
  const error = Object.assign(new Error("postgresql://user:secret@db:5432/app"), {
    code: "P1001",
  });
  assert.equal(publicDatabaseErrorCode(error), "P1001");
  assert.equal(publicDatabaseErrorCode(new Error("sonstwas")), "DB");
});
