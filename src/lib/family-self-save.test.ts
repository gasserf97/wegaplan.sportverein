import assert from "node:assert/strict";
import test from "node:test";
import {
  FAMILY_SELF_SAVE_ABOS,
  FAMILY_SELF_SAVE_FAMILY,
  familySelfSaveRedirectPath,
} from "./family-self-save";

test("ohne weitere Familienmitglieder geht es zu den Abos", () => {
  assert.equal(familySelfSaveRedirectPath(FAMILY_SELF_SAVE_ABOS), "/abos");
});

test("weitere Familienmitglieder anlegen bleibt auf der Familien-Seite", () => {
  assert.equal(familySelfSaveRedirectPath(FAMILY_SELF_SAVE_FAMILY), null);
  assert.equal(familySelfSaveRedirectPath(""), null);
});
