import assert from "node:assert/strict";
import test from "node:test";
import { planIdFromRenderPayload, ramBytesFromRenderPlan } from "./render-plan";

const MB = 1024 * 1024;
const GB = 1024 * MB;

test("liest RAM aus neuen und alten Web-Tarifen", () => {
  assert.equal(ramBytesFromRenderPlan("starter", "web"), 512 * MB);
  assert.equal(ramBytesFromRenderPlan("standard", "web"), 2 * GB);
  assert.equal(ramBytesFromRenderPlan("1c-2g", "web"), 2 * GB);
  assert.equal(ramBytesFromRenderPlan("0.5c-512mb", "web"), 512 * MB);
  assert.equal(ramBytesFromRenderPlan("4c-8g", "web"), 8 * GB);
  assert.equal(ramBytesFromRenderPlan("pro_plus", "web"), 8 * GB);
});

test("liest RAM aus Postgres-Tarifen", () => {
  assert.equal(ramBytesFromRenderPlan("free", "postgres"), 256 * MB);
  assert.equal(ramBytesFromRenderPlan("basic-256mb", "postgres"), 256 * MB);
  assert.equal(ramBytesFromRenderPlan("basic-1gb", "postgres"), 1 * GB);
  assert.equal(ramBytesFromRenderPlan("0.5c-1g", "postgres"), 1 * GB);
  assert.equal(ramBytesFromRenderPlan("pro-4gb", "postgres"), 4 * GB);
  assert.equal(ramBytesFromRenderPlan("starter", "postgres"), null);
});

test("nimmt den Tarif aus der Service-Antwort", () => {
  assert.equal(planIdFromRenderPayload({ plan: "1c-2g" }), "1c-2g");
  assert.equal(
    planIdFromRenderPayload({ serviceDetails: { plan: "standard" } }),
    "standard",
  );
  assert.equal(planIdFromRenderPayload({}), null);
});
