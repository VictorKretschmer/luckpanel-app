import { test } from "node:test";
import assert from "node:assert/strict";
import { ConsoleBuffer } from "../../app/src/main/assets/www/js/lib/console-buffer.js";

test("keeps at most 100 lines", () => {
  const b = new ConsoleBuffer();
  for (let i = 1; i <= 150; i++) b.push({ s: i, l: "linha " + i });
  assert.equal(b.lines.length, 100);
  assert.equal(b.lines[0].l, "linha 51");
});

test("dedups by seq and resets on new boot", () => {
  const b = new ConsoleBuffer(100);
  b.reset("boot1");
  assert.equal(b.push({ s: 1, l: "a" }), true);
  assert.equal(b.push({ s: 1, l: "a" }), false);
  assert.equal(b.push({ s: 2, l: "b" }), true);
  b.reset("boot1");
  assert.equal(b.lines.length, 2, "same boot keeps lines");
  b.reset("boot2");
  assert.equal(b.lines.length, 0, "new boot clears");
  assert.equal(b.push({ s: 1, l: "novo" }), true);
});
