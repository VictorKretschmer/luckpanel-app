// Dentro de um servidor: liga/desliga no topo e abas embaixo (Console, Arquivos, Plugins, Mais).
import { sapi } from "../lib/api.js";
import { store } from "../lib/store.js";
import { network } from "../lib/native.js";
import { pollMs } from "../lib/netpolicy.js";
import { esc } from "../lib/fmt.js";
import { canPower, doPower } from "../lib/power.js";
import { router } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, sheet, toast } from "../ui/dom.js";

const TABS = {
  console: { label: "Console", icon: "terminal", perm: "console", load: () => import("./console.js") },
  files: { label: "Arquivos", icon: "folder", perm: "files.read", load: () => import("./files.js") },
  plugins: { label: "Plugins", icon: "puzzle", perm: "plugins", load: () => import("./plugins.js") },
};
const MORE = [
  { key: "backups", label: "Backups", icon: "archive", perm: "backups.read", load: () => import("./backups.js") },
  { key: "version", label: "Versão do Minecraft", icon: "layers", perm: "version", load: () => import("./version.js") },
  { key: "startup", label: "Inicialização e Java", icon: "coffee", perm: "startup.read", load: () => import("./startup.js") },
  { key: "map", label: "Mapa da seed", icon: "map", perm: null, load: () => import("./map.js") },
  { key: "resources", label: "Recursos (memória, porta)", icon: "sliders", admin: true, load: () => import("./resources.js") },
];

let el, srv, status = null, tab = null, tabMod = null, timer = null, alive = false;

export function mount(root, params) {
  el = root; alive = true;
  srv = { id: params.id, name: params.name || "Servidor", perms: [] };
  el.innerHTML = `
  <div class="top">
    <button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button>
    <div class="ti"><span class="dot" id="dot"></span><span id="nm">${esc(srv.name)}</span></div>
    <div id="pw" class="row"></div>
  </div>
  <div class="main flush" id="body"></div>
  <nav class="tabs" id="tabs">
    ${Object.entries(TABS).map(([k, t]) => `<button data-t="${k}">${ic(t.icon)}<span>${t.label}</span></button>`).join("")}
    <button data-t="more">${ic("more")}<span>Mais</span></button>
  </nav>`;
  $("#back", el).onclick = () => router.back();
  $("#tabs", el).onclick = e => {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    if (b.dataset.t === "more") openMore(); else openTab(b.dataset.t);
  };
  openTab(params.tab || "console");
  refresh();
  document.addEventListener("visibilitychange", onVis);
}

export function unmount() {
  alive = false; clearTimeout(timer);
  document.removeEventListener("visibilitychange", onVis);
  if (tabMod && tabMod.unmount) tabMod.unmount();
  tabMod = null; tab = null;
}

export function back() {
  if (tabMod && tabMod.back && tabMod.back()) return true;
  const home = Object.keys(TABS).find(k => !el.querySelector(`#tabs [data-t="${k}"]`).hidden) || "console";
  if (tab !== home) { openTab(home); return true; }
  return false;
}

// Esconde as abas que a conta nao pode usar; se a aberta sumiu, abre a primeira permitida.
function allowTabs() {
  const ok = k => srv.admin || !TABS[k].perm || srv.perms.includes(TABS[k].perm);
  el.querySelectorAll("#tabs [data-t]").forEach(b => { if (TABS[b.dataset.t]) b.hidden = !ok(b.dataset.t); });
  if (TABS[tab] && !ok(tab)) {
    const first = Object.keys(TABS).find(ok);
    if (first) openTab(first); else openTab("map", MORE.find(m => m.key === "map"));
  }
}

function onVis() { if (document.hidden) clearTimeout(timer); else refresh(); }

async function openTab(key, def) {
  const t = def || TABS[key];
  if (tabMod && tabMod.unmount) tabMod.unmount();
  tab = key; tabMod = null;
  el.querySelectorAll("#tabs [data-t]").forEach(b => b.classList.toggle("act", b.dataset.t === (TABS[key] ? key : "more")));
  const body = $("#body", el);
  body.innerHTML = '<div class="spin"></div>';
  const mod = await t.load();
  if (!alive || tab !== key) return;
  tabMod = mod;
  body.innerHTML = "";
  mod.mount(body, { srv, status, refresh, goTab: k => openTab(k) });
}

function openMore() {
  const items = MORE.filter(m => (m.admin ? srv.admin : !m.perm || srv.perms.includes(m.perm)))
    .map(m => ({ icon: m.icon, label: m.label, onClick: () => openTab(m.key, m) }));
  if (!items.length) { toast("Sem outras opções para a sua conta"); return; }
  sheet({ title: srv.name, items });
}

async function refresh() {
  clearTimeout(timer);
  try {
    status = await sapi(srv.id, "/status");
    srv.name = status.name; srv.perms = status.perms || [];
    srv.state = status.state;
    srv.admin = !!(store.get("me", {}) || {}).admin;
    if (alive) { allowTabs(); paint(); }
    if (tabMod && tabMod.onStatus) tabMod.onStatus(status);
  } catch (e) {
    if (e.status === 401) return;
    if (e.status === 404 || e.status === 403) { toast(e.message, "err"); router.back(); return; }
  }
  if (!alive || document.hidden) return;
  const ms = pollMs(store.get("poll", "auto"), await network());
  if (ms) timer = setTimeout(refresh, Math.min(ms, 30000));
}

function paint() {
  $("#nm", el).textContent = srv.name;
  $("#dot", el).className = "dot " + srv.state;
  const on = srv.state === "running" || srv.state === "starting";
  let h = "";
  if (on) {
    if (canPower(srv.perms, "restart")) h += `<button class="ib y" data-a="restart" aria-label="Reiniciar">${ic("restart")}</button>`;
    if (canPower(srv.perms, "stop")) h += `<button class="ib r" data-a="stop" aria-label="Desligar">${ic("power")}</button>`;
  } else if (canPower(srv.perms, "start")) h += `<button class="ib g" data-a="start" aria-label="Ligar">${ic("play")}</button>`;
  const pw = $("#pw", el);
  pw.innerHTML = h;
  pw.querySelectorAll("[data-a]").forEach(b => { b.onclick = () => doPower(srv, b.dataset.a).then(ok => ok && setTimeout(refresh, 1500)); });
}
