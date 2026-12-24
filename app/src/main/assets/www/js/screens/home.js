// Tela inicial com abas embaixo: Servidores, Avisos, Acessos (so admin) e Mais.
import { me } from "../app.js";
import { store } from "../lib/store.js";
import { ic } from "../ui/icons.js";
import { $ } from "../ui/dom.js";
import { onUnread, syncEvents } from "../lib/eventsync.js";

const TABS = [
  { key: "servers", label: "Servidores", icon: "server", load: () => import("./servers.js") },
  { key: "alerts", label: "Avisos", icon: "bell", load: () => import("./alerts.js") },
  { key: "access", label: "Acessos", icon: "globe", admin: true, load: () => import("./access.js") },
  { key: "more", label: "Mais", icon: "settings", load: () => import("./more.js") },
];
let el, tab = null, mod = null, seq = 0, lastTab = "servers";

export function mount(root, params) {
  el = root;
  const admin = !!(me || store.get("me", {}) || {}).admin;
  const tabs = TABS.filter(t => !t.admin || admin);
  el.innerHTML = `<div class="hbody" id="hbody"></div>
    <nav class="tabs" id="htabs">${tabs.map(t => `<button data-t="${t.key}">${ic(t.icon)}<span>${t.label}</span><i class="badge" hidden></i></button>`).join("")}</nav>`;
  $("#htabs", el).onclick = e => { const b = e.target.closest("[data-t]"); if (b) open(b.dataset.t); };
  onUnread(n => setBadge("alerts", n));
  syncEvents().catch(() => {});
  open((params && params.tab) || lastTab);
}

export function unmount() { if (mod && mod.unmount) mod.unmount(); mod = null; tab = null; }

export function back() {
  if (mod && mod.back && mod.back()) return true;
  if (tab !== "servers") { open("servers"); return true; }
  return false;
}

/** Numero vermelho em cima de uma aba (ex.: avisos novos). */
export function setBadge(key, n) {
  const b = el && el.querySelector(`#htabs [data-t="${key}"] .badge`);
  if (!b) return;
  b.hidden = !n; b.textContent = n > 99 ? "99+" : String(n || "");
}

async function open(key) {
  const t = TABS.find(x => x.key === key);
  if (!t) return;
  const id = ++seq;
  if (mod && mod.unmount) mod.unmount();
  mod = null; tab = key; lastTab = key;
  el.querySelectorAll("#htabs [data-t]").forEach(b => b.classList.toggle("act", b.dataset.t === key));
  const body = $("#hbody", el);
  body.innerHTML = '<div class="spin"></div>';
  const m = await t.load();
  if (id !== seq) return;
  mod = m; body.innerHTML = "";
  m.mount(body, { inHome: true });
}
