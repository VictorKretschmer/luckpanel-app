import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtBytes, fmtUptime, fmtAgo } from "../../app/src/main/assets/www/js/lib/fmt.js";

test("fmtBytes", () => {
  assert.equal(fmtBytes(0), "0 B");
  assert.equal(fmtBytes(1536), "1,5 KB");
  assert.equal(fmtBytes(5 * 1048576), "5,0 MB");
});

test("fmtUptime", () => {
  assert.equal(fmtUptime(0), "-");
  assert.equal(fmtUptime(90 * 60000), "1h 30min");
  assert.equal(fmtUptime(3 * 86400000 + 3600000), "3d 1h");
});

test("fmtAgo", () => {
  const now = Date.now() / 1000;
  assert.equal(fmtAgo(now - 5), "agora");
  assert.equal(fmtAgo(now - 120), "há 2 min");
  assert.equal(fmtAgo(now - 7200), "há 2 h");
});
