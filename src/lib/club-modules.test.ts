import assert from "node:assert/strict";
import test from "node:test";
import { modulesFromFlags } from "@/lib/club-modules";

test("fehlende Schalter gelten als aktiv", () => {
  assert.deepEqual(modulesFromFlags(null), {
    fleet: true,
    tennis: true,
    volleyball: true,
  });
});

test("jeder Schalter lässt sich einzeln ausmachen", () => {
  assert.deepEqual(
    modulesFromFlags({
      fleetEnabled: false,
      tennisEnabled: true,
      volleyballEnabled: false,
    }),
    { fleet: false, tennis: true, volleyball: false },
  );
});
