import assert from "node:assert/strict";
import test from "node:test";
import { checkoutSessionIdFromStripeClients } from "@/lib/stripe";

function listClient(
  data: Array<{ id?: string | null }>,
  opts?: { throwCode?: string },
) {
  return {
    checkout: {
      sessions: {
        async list() {
          if (opts?.throwCode) {
            const error = new Error(opts.throwCode) as Error & { code: string };
            error.code = opts.throwCode;
            throw error;
          }
          return { data };
        },
      },
    },
  };
}

test("findet cs_… im zweiten Konto, wenn das erste leer ist", async () => {
  const sessionId = await checkoutSessionIdFromStripeClients("pi_test", [
    listClient([]),
    listClient([{ id: "cs_test_abc" }]),
  ]);
  assert.equal(sessionId, "cs_test_abc");
});

test("überspringt resource_missing und nimmt den nächsten Treffer", async () => {
  const sessionId = await checkoutSessionIdFromStripeClients("pi_test", [
    listClient([], { throwCode: "resource_missing" }),
    listClient([{ id: "cs_from_other_account" }]),
  ]);
  assert.equal(sessionId, "cs_from_other_account");
});

test("ohne Treffer und ohne Intent-ID → null", async () => {
  assert.equal(await checkoutSessionIdFromStripeClients("pi_x", [listClient([])]), null);
  assert.equal(await checkoutSessionIdFromStripeClients("", [listClient([{ id: "cs_x" }])]), null);
});
