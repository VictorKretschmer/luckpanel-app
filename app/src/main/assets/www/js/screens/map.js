// Mapa da seed: biomas em tiles, estruturas, arrastar, pinca para zoom, ir para X/Z e spawn.
import { sapi } from "../lib/api.js";
import { store } from "../lib/store.js";
import { copyText } from "../lib/native.js";
import { pickScale, zoomAt, tileRange } from "../lib/mapmath.js";
import { esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast, openSheet } from "../ui/dom.js";

const MTYPES = [
  ["spawn", "Spawn", "#34d399", "S"], ["stronghold", "Fortaleza do End", "#a78bfa", "F"],
  ["village", "Vila", "#f59e0b", "V"], ["outpost", "Posto de saqueadores", "#ef4444", "P"],
  ["desert_pyramid", "Templo do deserto", "#facc15", "D"], ["jungle_temple", "Templo da selva", "#4ade80", "J"],
  ["swamp_hut", "Cabana da bruxa", "#a3e635", "B"], ["igloo", "Iglu", "#e0f2fe", "I"],
  ["monument", "Monumento oceânico", "#22d3ee", "M"], ["mansion", "Mansão da floresta", "#d97706", "MF"],
  ["ancient_city", "Cidade antiga", "#60a5fa", "C"], ["trail_ruins", "Ruínas de trilha", "#fb923c", "R"],
  ["trial_chambers", "Câmara de testes", "#f97316", "T"], ["ruined_portal", "Portal em ruínas", "#c084fc", "Po"],
  ["shipwreck", "Naufrágio", "#a8a29e", "N"], ["ocean_ruin", "Ruína oceânica", "#38bdf8", "O"]];
const MT = Object.fromEntries(MTYPES.map(t => [t[0], t]));
const OFF = ["ruined_portal", "shipwreck", "ocean_ruin"];

let el, ctx, M = null, layers, raf = 0;
const S = p => sapi(ctx.srv.id, p);
const tileUrl = (sc, tx, tz) => "/api/s/" + encodeURIComponent(ctx.srv.id) + "/map/tile?s=" + sc + "&x=" + tx + "&z=" + tz + "&k=" + M.info.key;

export function mount(root, c) {
  el = root; ctx = c;
  layers = Object.assign(Object.fromEntries(MTYPES.map(t => [t[0], !OFF.includes(t[0])])), store.get("maplayers", {}));
  el.innerHTML = `
  <div class="mapv">
    <div class="mapw" id="mw"><div class="ml" id="mcoarse"></div><div class="ml" id="mfine"></div><div class="mks" id="mks"></div>
      <div class="mtop"><span class="mu" id="mxy">X 0  Z 0</span></div>
      <div class="mhint" id="mhint" hidden>Aproxime para ver vilas e outras estruturas</div>
      <div class="mbtns">
        <button class="ib" id="mzin" aria-label="Aproximar">${ic("plus")}</button>
        <button class="ib" id="mzout" aria-label="Afastar">${ic("minus")}</button>
        <button class="ib" id="mhome" aria-label="Voltar ao spawn">${ic("crosshair")}</button>
        <button class="ib" id="mmenu" aria-label="Opções do mapa">${ic("sliders")}</button>
      </div>
    </div>
    <div class="mbar" id="mbar"><div class="spin"></div></div>
  </div>`;
  const w = $("#mw", el);
  bindGestures(w);
  $("#mzin", el).onclick = () => zoomBy(0.5);
  $("#mzout", el).onclick = () => zoomBy(2);
  $("#mhome", el).onclick = () => { if (!M) return; const sp = M.info.spawn || [0, 0]; Object.assign(M, { cx: sp[0], cz: sp[1], zoom: 4 }); draw(); };
  $("#mmenu", el).onclick = options;
  addEventListener("resize", draw);
  load();
}
export function unmount() { removeEventListener("resize", draw); cancelAnimationFrame(raf); M = null; }

async function load() {
  let info;
  try { info = await S("/map/info"); }
  catch (e) { $("#mbar", el).innerHTML = `<div class="note warn">${ic("alert")}<span>${esc(e.message)}</span></div>`; return; }
  const sp = info.spawn || [0, 0];
  M = { info, cx: sp[0], cz: sp[1], zoom: 4, coarse: {}, fine: {}, structs: {}, pending: {} };
  $("#mbar", el).innerHTML = `
    <div class="row"><div class="grow"><div class="mu">Seed · Minecraft ${esc(info.version || "?")}</div><div class="nm mono ellip">${esc(info.seed)}</div></div>
      <button class="ib sm" id="mseed" aria-label="Copiar seed">${ic("copy")}</button></div>
    ${info.approx ? `<div class="mu" style="font-size:12px;margin-top:6px">O gerador conhece até a versão 1.21.4. Neste mundo (${esc(info.version || "?")}) alguns biomas ou estruturas novos podem aparecer um pouco diferentes.</div>` : ""}`;
  $("#mseed", el).onclick = () => copyText(info.seed).then(() => toast("Seed copiada", "ok"));
  draw();
}

function draw() { if (M && !raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }

function layer(box, sc, x0, z0, w, h, keep) {
  const T = 256 * sc, Z = M.zoom, r = tileRange(x0, z0, w, h, Z, T), want = new Set();
  for (let tz = r.tz0; tz <= r.tz1; tz++) for (let tx = r.tx0; tx <= r.tx1; tx++) {
    const k = sc + "_" + tx + "_" + tz;
    want.add(k);
    let img = keep[k];
    if (!img) {
      img = document.createElement("img");
      img.alt = ""; img.draggable = false; img.decoding = "async";
      img.onload = () => img.classList.add("ok");
      img.onerror = () => { if (!img.dataset.retry) { img.dataset.retry = 1; setTimeout(() => { img.src = tileUrl(sc, tx, tz) + "&r=1"; }, 2500); } };
      img.src = tileUrl(sc, tx, tz);
      keep[k] = img; box.appendChild(img);
    }
    const px = T / Z;
    img.style.cssText = `left:${Math.round((tx * T - x0) / Z)}px;top:${Math.round((tz * T - z0) / Z)}px;width:${Math.ceil(px) + 1}px;height:${Math.ceil(px) + 1}px`;
  }
  for (const k of Object.keys(keep)) if (!want.has(k)) { keep[k].remove(); delete keep[k]; }
}

function render() {
  if (!M) return;
  const wrap = $("#mw", el), w = wrap.clientWidth, h = wrap.clientHeight, Z = M.zoom;
  const x0 = M.cx - w / 2 * Z, z0 = M.cz - h / 2 * Z, sc = pickScale(Z);
  if (sc < 256) layer($("#mcoarse", el), sc * 4, x0, z0, w, h, M.coarse);
  else { $("#mcoarse", el).innerHTML = ""; M.coarse = {}; }
  layer($("#mfine", el), sc, x0, z0, w, h, M.fine);
  const showS = Z <= 8;
  $("#mhint", el).hidden = showS;
  const items = [];
  if (M.info.spawn && layers.spawn) items.push(["spawn", M.info.spawn[0], M.info.spawn[1]]);
  if (layers.stronghold) (M.info.strongholds || []).forEach(p => items.push(["stronghold", p[0], p[1]]));
  if (showS) {
    const r = tileRange(x0, z0, w, h, Z, 4096), info = M.info;
    for (let tz = r.tz0; tz <= r.tz1; tz++) for (let tx = r.tx0; tx <= r.tx1; tx++) {
      const k = tx + "_" + tz;
      if (M.structs[k]) { M.structs[k].forEach(it => { if (layers[it[0]]) items.push(it); }); continue; }
      if (M.pending[k]) continue;
      M.pending[k] = 1;
      S("/map/structs?x=" + tx + "&z=" + tz)
        .then(d => { if (M && M.info === info) { M.structs[k] = d.items; delete M.pending[k]; draw(); } })
        .catch(() => setTimeout(() => { if (M && M.info === info) { delete M.pending[k]; draw(); } }, 4000));
    }
  }
  const parts = [];
  let n = 0;
  for (const it of items) {
    const x = (it[1] - x0) / Z, y = (it[2] - z0) / Z;
    if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
    if (++n > 800) break;
    const t = MT[it[0]] || [it[0], it[0], "#fff", "?"];
    parts.push(`<button class="mk${it[0] === "spawn" || it[0] === "stronghold" ? " big" : ""}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;background:${t[2]}" data-t="${esc(it[0])}" data-x="${it[1]}" data-z="${it[2]}">${t[3]}</button>`);
  }
  const mks = $("#mks", el);
  mks.classList.toggle("small", Z > 5);
  mks.innerHTML = parts.join("");
  $("#mxy", el).textContent = "X " + Math.round(M.cx) + "   Z " + Math.round(M.cz);
}

function zoomBy(f, px, py) {
  if (!M) return;
  const wrap = $("#mw", el), w = wrap.clientWidth, h = wrap.clientHeight;
  Object.assign(M, zoomAt(M, f, px == null ? w / 2 : px, py == null ? h / 2 : py, w, h));
  draw();
}

function bindGestures(w) {
  const pts = new Map();
  let pinch = null, moved = 0;
  w.addEventListener("pointerdown", e => {
    if (!M || e.target.closest(".mbtns")) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    w.setPointerCapture(e.pointerId);
    moved = 0;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  w.addEventListener("pointermove", e => {
    if (!M || !pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId), cur = [e.clientX, e.clientY];
    pts.set(e.pointerId, cur);
    if (pts.size === 1) {
      moved += Math.abs(cur[0] - prev[0]) + Math.abs(cur[1] - prev[1]);
      M.cx -= (cur[0] - prev[0]) * M.zoom; M.cz -= (cur[1] - prev[1]) * M.zoom;
      draw();
    } else if (pts.size === 2 && pinch) {
      moved = 99;
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d > 0) {
        const r = w.getBoundingClientRect();
        zoomBy(pinch / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
        pinch = d;
      }
    }
  });
  const end = e => {
    const tap = pts.size === 1 && moved < 8;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (tap && e.type === "pointerup") {
      const mk = document.elementFromPoint(e.clientX, e.clientY);
      const b = mk && mk.closest(".mk");
      if (b) structSheet(b.dataset.t, +b.dataset.x, +b.dataset.z);
    }
  };
  w.addEventListener("pointerup", end);
  w.addEventListener("pointercancel", end);
  w.addEventListener("wheel", e => { e.preventDefault(); const r = w.getBoundingClientRect(); zoomBy(e.deltaY > 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
}

function structSheet(type, x, z) {
  const t = MT[type] || [type, type, "#fff", "?"];
  const s = openSheet(t[1], `
    <div class="row" style="gap:12px"><span class="mk big static" style="background:${t[2]}">${t[3]}</span>
      <div class="grow"><div class="nm mono">X ${x}   Z ${z}</div><div class="mu">Comando: /tp ${x} ~ ${z}</div></div></div>
    <div class="btns"><button class="b pr" id="sc">${ic("copy")}Copiar coordenadas</button><button class="b" id="sg">${ic("crosshair")}Centralizar</button></div>`);
  $("#sc", s.el).onclick = () => copyText(x + " ~ " + z).then(() => { toast("Coordenadas copiadas", "ok"); s.close(); });
  $("#sg", s.el).onclick = () => { Object.assign(M, { cx: x, cz: z }); if (M.zoom > 4) M.zoom = 2; draw(); s.close(); };
}

function options() {
  if (!M) return;
  const s = openSheet("Opções do mapa", `
    <form id="mgo" class="row" style="gap:8px">
      <input id="gx" inputmode="numeric" placeholder="X" autocomplete="off"><input id="gz" inputmode="numeric" placeholder="Z" autocomplete="off">
      <button class="b pr" style="flex:none">${ic("arrow-right")}Ir</button></form>
    <div class="nm" style="margin:14px 0 4px">O que mostrar</div>
    <div class="mleg">${MTYPES.map(t => `<label class="row chk"><input type="checkbox" data-l="${t[0]}"${layers[t[0]] ? " checked" : ""}><span class="mk static" style="background:${t[2]}">${t[3]}</span><span>${esc(t[1])}</span></label>`).join("")}</div>`);
  $("#mgo", s.el).onsubmit = e => {
    e.preventDefault();
    const x = parseInt($("#gx", s.el).value, 10), z = parseInt($("#gz", s.el).value, 10);
    if (isNaN(x) || isNaN(z)) { toast("Digite X e Z (números)", "err"); return; }
    Object.assign(M, { cx: x, cz: z }); if (M.zoom > 8) M.zoom = 4; draw(); s.close();
  };
  s.el.querySelectorAll("[data-l]").forEach(cb => { cb.onchange = () => { layers[cb.dataset.l] = cb.checked; store.set("maplayers", layers); draw(); }; });
}
