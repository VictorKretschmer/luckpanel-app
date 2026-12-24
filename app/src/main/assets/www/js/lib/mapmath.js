// Contas do mapa da seed: escala do tile, zoom em volta de um ponto e tiles visiveis.
// zoom = blocos por pixel; o centro da tela fica em (cx, cz).
export const MSCALES = [4, 16, 64, 256];

export function pickScale(zoom) {
  for (const s of MSCALES) if (s >= zoom) return s;
  return 256;
}

export const clampZoom = z => Math.min(512, Math.max(0.5, z));

/** Novo {cx, cz, zoom} depois de multiplicar o zoom por f, mantendo parado o bloco em (px, py). */
export function zoomAt(v, f, px, py, w, h) {
  const bx = v.cx + (px - w / 2) * v.zoom, bz = v.cz + (py - h / 2) * v.zoom;
  const zoom = clampZoom(v.zoom * f);
  return { cx: bx - (px - w / 2) * zoom, cz: bz - (py - h / 2) * zoom, zoom };
}

/** Indices dos tiles de T blocos que cobrem a tela (canto x0,z0, tamanho w x h px, Z blocos/px). */
export function tileRange(x0, z0, w, h, Z, T) {
  return { tx0: Math.floor(x0 / T), tz0: Math.floor(z0 / T), tx1: Math.floor((x0 + w * Z) / T), tz1: Math.floor((z0 + h * Z) / T) };
}
