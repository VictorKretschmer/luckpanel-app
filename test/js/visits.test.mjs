import { test } from "node:test";
import assert from "node:assert/strict";
import { vLabel, niceScale, people } from "../../app/src/main/assets/www/js/lib/visits.js";

test("vLabel curto e longo", () => {
  assert.equal(vLabel("2026-12-24", "day"), "24/12");
  assert.equal(vLabel("2026-12-24", "day", true), "qui, 24/12/2026");
  assert.equal(vLabel("2026-12", "month"), "dez 26");
  assert.equal(vLabel("2026-12", "month", true), "dezembro de 2026");
  assert.equal(vLabel("2026", "year"), "2026");
});

test("niceScale arredonda o topo do grafico", () => {
  assert.deepEqual(niceScale(0), { step: 1, top: 1 });
  assert.deepEqual(niceScale(37), { step: 10, top: 40 });
  assert.deepEqual(niceScale(4), { step: 1, top: 4 });
});

test("people soma site e painel", () => {
  assert.equal(people({ site: 3, panel: 2, bots: 9 }), 5);
  assert.equal(people({}), 0);
});
