// Acessos (so admin): quem entrou no site e no painel, de onde, gráfico e bloqueio de IP.
import { api } from "../lib/api.js";
import { copyText, openLink } from "../lib/native.js";
import { esc, fmtDate } from "../lib/fmt.js";
import { vLabel, niceScale, people, nInt } from "../lib/visits.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox, openSheet } from "../ui/dom.js";

const KIND_TXT = { site: "Site", panel: "Painel", login: "Entrou", login_fail: "Senha errada", scan: "Varredura" };
const FILTERS = [["all", "Tudo"], ["people", "Pessoas"], ["site", "Site"], ["panel", "Painel"], ["login", "Entrou"], ["login_fail", "Senha errada"], ["bots", "Robôs"]];
let el, data = null, gran = "day", kind = "all", q = "", off = 0, alive = false, qTimer = null;

export function mount(root) {
  el = root; alive = true;
  el.innerHTML = `
  <div class="top"><div class="ti"><span>Acessos</span></div>
    <button class="ib" id="vref" aria-label="Atualizar">${ic("refresh")}</button></div>
  <div class="main" id="vmain"><div class="spin"></div></div>`;
  $("#vref", el).onclick = () => load(true);
  load(false);
}
export function unmount() { alive = false; clearTimeout(qTimer); }

async function load(manual) {
  const b = $("#vref", el);
  if (manual) b.disabled = true;
  try {
    data = await api("/api/admin/visits?days=30");
    if (!alive) return;
    render();
    await loadList(false);
  } catch (e) {
    if (alive && !data) $("#vmain", el).innerHTML = `<div class="note warn">${ic("unplug")}<span>${esc(e.message)}</span></div>`;
    else toast(e.message, "err");
  } finally { b.disabled = false; }
}

function tile(icn, k, v, sub) {
  return `<div class="stat">${ic(icn)}<div class="k">${k}</div><div class="v">${v}</div><div class="mu sub">${sub}</div></div>`;
}

function render() {
  const t = data.today, m = data.month;
  $("#vmain", el).innerHTML = `
    <div class="stats">
      ${tile("activity", "Agora", nInt(data.now), "últimos 5 minutos")}
      ${tile("users", "Hoje", nInt(t.u), nInt(people(t)) + " visitas")}
      ${tile("bot", "Robôs hoje", nInt(t.bots), "buscadores e varreduras")}
      ${tile("key", "Logins hoje", nInt(t.login_ok), "senha errada: " + nInt(t.login_fail))}
    </div>
    <div class="card">
      <div class="row"><div class="grow nm">Visitas de pessoas</div><div class="mu">Mês: ${nInt(m.u)} pessoas</div></div>
      <div class="seg" id="vgran"><button data-g="day">Dia</button><button data-g="month">Mês</button><button data-g="year">Ano</button></div>
      <div class="vchart" id="vchart"></div>
      <div class="mu vtip" id="vtip">Toque numa barra para ver os detalhes.</div>
    </div>
    <div id="vtops"></div>
    <div class="card">
      <div class="nm">Quem entrou</div>
      <div class="chips flush" id="vkinds">${FILTERS.map(([k, n]) => `<button class="chip" data-k="${k}">${n}</button>`).join("")}</div>
      <input id="vq" type="search" placeholder="Buscar IP, cidade, usuário..." autocomplete="off" autocapitalize="off" spellcheck="false">
      <div id="vlist" class="vlist"></div>
      <button class="b full" id="vmore" hidden>Carregar mais</button>
    </div>
    <div class="card"><div class="nm">${ic("ban")} IPs bloqueados</div><div id="vblk"></div></div>
    <div class="mu foot">Localização aproximada pela base gratuita <a href="#" id="dbip">IP Geolocation by DB-IP</a>, guardada na própria VPS.</div>`;
  $("#dbip", el).onclick = e => { e.preventDefault(); openLink("https://db-ip.com"); };
  $("#vgran", el).onclick = e => { const b = e.target.closest("[data-g]"); if (b) { gran = b.dataset.g; draw(); } };
  $("#vkinds", el).onclick = e => { const b = e.target.closest("[data-k]"); if (b) { kind = b.dataset.k; marks(); loadList(false); } };
  $("#vq", el).value = q;
  $("#vq", el).oninput = e => { clearTimeout(qTimer); qTimer = setTimeout(() => { q = e.target.value.trim(); loadList(false); }, 400); };
  $("#vmore", el).onclick = () => loadList(true);
  marks(); draw(); tops(); blocked();
}

function marks() {
  el.querySelectorAll("#vgran [data-g]").forEach(b => b.classList.toggle("on", b.dataset.g === gran));
  el.querySelectorAll("#vkinds [data-k]").forEach(b => b.classList.toggle("on", b.dataset.k === kind));
}

function draw() {
  marks();
  const rows = data.series[gran] || [], box = $("#vchart", el);
  const W = Math.max(280, box.clientWidth || 320), H = 170, pl = 30, pr = 2, pt = 8, pb = 20, iw = W - pl - pr, ih = H - pt - pb;
  const { step, top } = niceScale(Math.max(0, ...rows.map(people)));
  const n = Math.max(1, rows.length), bw = iw / n, w = Math.max(2, Math.min(bw - Math.max(1.5, bw * 0.28), 34)), base = pt + ih;
  const Y = v => base - v / top * ih;
  let o = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Visitas de pessoas">`;
  for (let v = 0; v <= top + 1e-9; v += step) {
    if (v) o += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    o += `<text class="ax" x="${pl - 5}" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`;
  }
  const every = Math.ceil(n / Math.max(2, Math.floor(iw / 44)));
  rows.forEach((r, i) => {
    const cx = pl + i * bw + bw / 2, x = cx - w / 2, h = people(r) / top * ih, y = base - h, rr = Math.min(3, w / 2, h);
    o += `<g class="col" data-i="${i}"><rect class="hit" x="${pl + i * bw}" y="${pt}" width="${bw}" height="${ih}"/>`;
    if (h > 0) o += `<path class="bar" d="M${x},${base}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${base}Z"/>`;
    o += "</g>";
    if ((n - 1 - i) % every === 0) o += `<text class="ax" x="${cx}" y="${H - 5}" text-anchor="middle">${vLabel(r.k, gran)}</text>`;
  });
  o += `<line class="base" x1="${pl}" x2="${W - pr}" y1="${base}" y2="${base}"/></svg>`;
  box.innerHTML = o;
  const tip = $("#vtip", el);
  tip.textContent = "Toque numa barra para ver os detalhes.";
  box.onclick = e => {
    const g = e.target.closest(".col");
    box.querySelectorAll(".col.hov").forEach(c => c.classList.remove("hov"));
    if (!g) return;
    g.classList.add("hov");
    const r = rows[+g.dataset.i];
    tip.innerHTML = `<b>${esc(vLabel(r.k, gran, true))}</b><br>` + (gran !== "year" ? `${nInt(r.u)} pessoas · ` : "") +
      `site ${nInt(r.site)} · painel ${nInt(r.panel)} · robôs ${nInt(r.bots)} · logins ${nInt(r.login_ok)} · senha errada ${nInt(r.login_fail)}`;
  };
}

function tops() {
  const t = data.tops || {};
  const box = (key, icn, title, unit) => {
    const rows = (t[key] || []).slice(0, 5), max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="card vtop"><div class="row nm">${ic(icn)}<span>${title}</span></div>` + (rows.length ? rows.map(r =>
      `<div class="r"><span class="ellip grow">${esc(r[0])}</span><span class="mu">${nInt(r[1])} ${r[1] === 1 ? unit[0] : unit[1]}</span>
       <div class="bar"><i style="width:${Math.max(2, r[1] / max * 100)}%"></i></div></div>`).join("") : '<div class="mu">Nada ainda.</div>') + "</div>";
  };
  const P = ["pessoa", "pessoas"];
  $("#vtops", el).innerHTML = box("country", "globe", "Países", P) + box("city", "map-pin", "Cidades", P) +
    box("org", "server", "Provedores de internet", P) + box("device", "smartphone", "Aparelhos", P) + box("ref", "link", "De onde vieram", P);
}

function where(r) {
  const place = [r.city, r.region].filter(Boolean).join(", ") || r.country || "Desconhecido";
  return (r.cc ? `<span class="cc">${esc(r.cc)}</span>` : "") + esc(place);
}
function tag(r) {
  if (r.k === "login_fail") return `<span class="tag warn">Senha errada${r.user ? ": " + esc(r.user) : ""}</span>`;
  if (r.k === "login") return `<span class="tag ok">Entrou${r.user ? ": " + esc(r.user) : ""}</span>`;
  if (r.bot) return `<span class="tag">${r.k === "scan" ? "Varredura" : "Robô"}</span>`;
  return `<span class="tag">${KIND_TXT[r.k] || esc(r.k)}${r.user ? ": " + esc(r.user) : ""}</span>`;
}
function what(r) {
  if (r.bot) return esc(r.bot) + (r.path ? " · " + esc(r.path) : "");
  return esc([r.device, r.browser, r.os].filter(Boolean).join(" · ") || "Navegador desconhecido");
}

async function loadList(more) {
  if (!more) off = 0;
  let d;
  try { d = await api("/api/admin/visits/list?kind=" + kind + "&offset=" + off + "&q=" + encodeURIComponent(q)); }
  catch (e) { toast(e.message, "err"); return; }
  if (!alive) return;
  const html = d.items.map(r => `
    <div class="vrow" data-ip="${esc(r.ip)}">
      <div class="row"><span class="grow ellip">${where(r)}</span>${tag(r)}</div>
      <div class="row mu"><span class="mono grow">${esc(r.ip)}${r.ip === data.me ? ' <span class="tag you">você</span>' : ""}</span><span>${esc(fmtDate(r.t))}</span></div>
      <div class="mu ellip">${what(r)}</div></div>`).join("");
  const list = $("#vlist", el);
  if (more) list.insertAdjacentHTML("beforeend", html);
  else list.innerHTML = html || `<div class="mu" style="padding:10px 0">Nada registrado ${q || kind !== "all" ? "com esse filtro." : "ainda."}</div>`;
  off += d.items.length;
  $("#vmore", el).hidden = !d.more;
  list.querySelectorAll(".vrow").forEach(x => { x.onclick = () => openIp(x.dataset.ip); });
}

function blocked() {
  const list = data.blocked || [];
  const b = $("#vblk", el);
  b.innerHTML = list.length ? list.map(ip => `<div class="row vblk"><span class="mono grow">${esc(ip)}</span>
    <button class="b" data-see="${esc(ip)}">${ic("eye")}Ver</button><button class="b" data-unb="${esc(ip)}">${ic("check")}Desbloquear</button></div>`).join("")
    : '<div class="mu" style="margin-top:6px">Nenhum IP bloqueado.</div>';
  b.querySelectorAll("[data-see]").forEach(x => { x.onclick = () => openIp(x.dataset.see); });
  b.querySelectorAll("[data-unb]").forEach(x => { x.onclick = () => block(x.dataset.unb, false); });
}

async function block(ip, on) {
  if (on && !(await confirmBox({ title: "Bloquear " + ip + "?", text: "Esse endereço não vai mais conseguir abrir o site nem o painel. O servidor de Minecraft continua funcionando para ele. Dá para desbloquear depois.", ok: "Bloquear", danger: true }))) return false;
  try {
    const r = await api("/api/admin/visits/block", { method: "POST", body: { ip, block: on } });
    data.blocked = r.blocked;
    if (alive) blocked();
    toast(on ? "IP bloqueado" : "IP desbloqueado", "ok");
    return true;
  } catch (e) { toast(e.message, "err"); return false; }
}

async function openIp(ip) {
  let d;
  try { d = await api("/api/admin/visits/ip?ip=" + encodeURIComponent(ip)); } catch (e) { toast(e.message, "err"); return; }
  const g = d.geo || {}, last = d.events[0] || {};
  const cell = (k, v) => `<div class="kv"><div class="mu">${k}</div><div>${v || '<span class="mu">-</span>'}</div></div>`;
  const html = `<div class="ipsheet">
    <div class="row" style="flex-wrap:wrap;gap:6px">${d.me ? '<span class="tag you">este é você</span>' : ""}${d.blocked ? '<span class="tag warn">bloqueado</span>' : ""}</div>
    <div class="kvs">
      ${cell("País", (g.cc ? `<span class="cc">${esc(g.cc)}</span>` : "") + esc(g.country || ""))}
      ${cell("Estado / região", esc(g.region || ""))}
      ${cell("Cidade (aproximada)", esc(g.city || ""))}
      ${cell("Provedor", esc(g.org || ""))}
      ${cell("Aparelho", last.bot ? esc(last.bot) : esc([last.device, last.browser, last.os].filter(Boolean).join(" · ")))}
      ${cell("Registros", nInt(d.count) + (d.count >= 500 ? "+" : ""))}
      ${cell("Primeira vez", d.first ? esc(fmtDate(d.first)) : "")}
      ${cell("Última vez", d.last ? esc(fmtDate(d.last)) : "")}
    </div>
    <div class="mu" style="margin:10px 0 4px">Histórico</div>
    ${d.events.slice(0, 30).map(r => `<div class="vev"><span class="mu">${esc(fmtDate(r.t))}</span> ${tag(r)}${r.path ? ` <span class="mono mu">${esc(r.path)}</span>` : ""}</div>`).join("")}
    <div class="btns"><button class="b" data-a="copy">${ic("copy")}Copiar IP</button>
      <button class="b ${d.blocked ? "" : "r"}" data-a="block"${d.me && !d.blocked ? " disabled" : ""}>${d.blocked ? ic("check") + "Desbloquear" : ic("ban") + "Bloquear"}</button></div>
    ${d.me && !d.blocked ? '<div class="mu" style="margin-top:6px;font-size:12px">Você não pode bloquear o seu próprio IP.</div>' : ""}
  </div>`;
  const S = openSheet(d.ip, html);
  S.el.querySelector('[data-a="copy"]').onclick = () => copyText(d.ip).then(() => toast("IP copiado", "ok"), e => toast(e.message, "err"));
  S.el.querySelector('[data-a="block"]').onclick = async () => { if (await block(d.ip, !d.blocked)) { S.close(); openIp(d.ip); } };
}
