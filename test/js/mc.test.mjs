import { test } from "node:test";
import assert from "node:assert/strict";
import { mcToHtml } from "../../app/src/main/assets/www/js/lib/mc.js";

test("§a becomes green span", () => {
  const h = mcToHtml("§aOla");
  assert.match(h, /<span class="c-a">Ola<\/span>/);
});

test("escapes < and &", () => {
  const h = mcToHtml("<script>&");
  assert.ok(!h.includes("<script>"));
  assert.match(h, /&lt;script&gt;&amp;/);
});

test("ANSI red becomes span", () => {
  assert.match(mcToHtml("\u001b[31mErro\u001b[0m"), /<span class="c-c">Erro<\/span>/);
});
