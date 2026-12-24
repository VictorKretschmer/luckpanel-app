import { test } from "node:test";
import assert from "node:assert/strict";
const { pickScale, zoomAt, tileRange, clampZoom } = await import("../../app/src/main/assets/www/js/lib/mapmath.js");

test("escala do tile: a menor que cobre o zoom, no maximo 256", () => {
  assert.equal(pickScale(0.5), 4);
  assert.equal(pickScale(4), 4);
  assert.equal(pickScale(5), 16);
  assert.equal(pickScale(100), 256);
  assert.equal(pickScale(900), 256);
});

test("zoom em volta de um ponto mantem o bloco embaixo do dedo", () => {
  const v = { cx: 100, cz: -50, zoom: 4 };
  const w = 300, h = 600, px = 50, py = 500;
  const bx = v.cx + (px - w / 2) * v.zoom, bz = v.cz + (py - h / 2) * v.zoom;
  const n = zoomAt(v, 0.5, px, py, w, h);
  assert.equal(n.zoom, 2);
  assert.equal(n.cx + (px - w / 2) * n.zoom, bx);
  assert.equal(n.cz + (py - h / 2) * n.zoom, bz);
});

test("zoom fica entre 0,5 e 512", () => {
  assert.equal(clampZoom(0.1), 0.5);
  assert.equal(clampZoom(9999), 512);
  assert.equal(zoomAt({ cx: 0, cz: 0, zoom: 512 }, 2, 0, 0, 10, 10).zoom, 512);
});

test("tiles visiveis cobrem a tela inteira, inclusive coordenadas negativas", () => {
  // tela 300x600 px, 4 blocos por px, tile de 1024 blocos, canto em (-700, -1300)
  assert.deepEqual(tileRange(-700, -1300, 300, 600, 4, 1024), { tx0: -1, tz0: -2, tx1: 0, tz1: 1 });
});
