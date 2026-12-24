import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmNeeded, pollMs } from "../../app/src/main/assets/www/js/lib/netpolicy.js";

test("confirm above 1 MB on cellular", () => {
  assert.equal(confirmNeeded(1048577, "cellular"), true);
  assert.equal(confirmNeeded(1048576, "cellular"), false);
});

test("no confirm on wifi", () => assert.equal(confirmNeeded(50 * 1048576, "wifi"), false));

test('pollMs("auto","cellular") === 60000', () => {
  assert.equal(pollMs("auto", "cellular"), 60000);
  assert.equal(pollMs("auto", "wifi"), 30000);
  assert.equal(pollMs("15", "cellular"), 15000);
});

test('pollMs("manual",x) === null', () => {
  assert.equal(pollMs("manual", "wifi"), null);
  assert.equal(pollMs("manual", "cellular"), null);
});
