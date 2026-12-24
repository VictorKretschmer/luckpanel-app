// Tela inicial: lista dos servidores com ligar/desligar.
import { api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { network } from "../lib/native.js";
import { pollMs } from "../lib/netpolicy.js";
import { fmtBytes, fmtAgo, esc } from "../lib/fmt.js";
import { canPower, doPower } from "../lib/power.js";
import { router, me } from "../app.js";
import { ic } from "../ui/icons.js";
import { $ } from "../ui/dom.js";
import { syncEvents } from "../lib/eventsync.js";

let el, timer = null, offline = false, alive = false;
const STATE = { running: "Ligado", starting: "Ligando", stopping: "Desligando", stopped: "Desligado", offline: "Desligado" };

export function mount(root) {
  el = root; alive = true;
  el.innerHTML = `
  <div class="top">
    <div class="ti"><img class="logo" src="logo.png" alt=""><svg class="wm" viewBox="-2 -2 590 104" role="img" aria-label="LuckPanel"><use href="#lpwm"/></svg></div>
    ${me && me.admin ? `<button class="ib" id="newsrv" aria-label="Novo servidor">${ic("plus")}</button>` : ""}
    <button class="ib" id="refresh" aria-label="Atualizar">${ic("refresh")}</button>
  </div>
  <div class="main" id="list"></div>`;
  $("#refresh", el).onclick = () => load(true);
  const ns = $("#newsrv", el);
  if (ns) ns.onclick = () => router.go("newServer");
  render(store.get("overview", null));
  load(false);
  document.addEventListener("visibilitychange", onVis);
}

export function unmount() { alive = false; clearTimeout(timer); document.removeEventListener("visibilitychange", onVis); }

function onVis() { if (document.hidden) clearTimeout(timer); else load(false); }

async function schedule() {
  clearTimeout(timer);
  if (!alive || document.hidden) return;
  const ms = pollMs(store.get("poll", "auto"), await network());
  if (ms) timer = setTimeout(() => load(false), ms);
}

async function load(manual) {
  const btn = $("#refresh", el);
  if (manual && btn) btn.disabled = true;
  try {
    const d = await api("/api/overview?status=1");
    d.at = Date.now() / 1000;
    store.set("overview", d);
    offline = false;
    syncEvents().catch(() => {});
    if (alive) render(d);
  } catch (e) {
    if (e.status === 401) return;
    offline = e.status === 0;
    if (alive) render(store.get("overview", null), e.message);
  } finally {
    if (btn) btn.disabled = false;
    schedule();
  }
}

function render(d, error) {
  const list = $("#list", el);
  if (!list) return;
  if (!d) { list.innerHTML = error ? `<div class="note warn">${ic("unplug")}<span>${esc(error)}</span></div>` : '<div class="spin"></div>'; return; }
  let h = "";
  if (offline) h += `<div class="note warn">${ic("unplug")}<span>Sem conexão. Mostrando os dados de ${esc(fmtAgo(d.at))}.</span></div>`;
  else if (error) h += `<div class="note warn">${ic("alert")}<span>${esc(error)}</span></div>`;
  if (d.system && me && me.admin) {
    const sy = d.system, mp = sy.mem_total ? Math.round(sy.mem_used * 100 / sy.mem_total) : 0, dp = sy.disk_total ? Math.round(sy.disk_used * 100 / sy.disk_total) : 0;
    h += `<div class="card"><div class="row mu">${ic("server")}<span class="grow">VPS</span><span>atualizado ${esc(fmtAgo(d.at))}</span></div>
      <div class="row" style="margin-top:8px;gap:14px"><div class="grow"><div class="mu">Memória ${mp}%</div><div class="bar"><i class="${mp > 90 ? "full" : mp > 75 ? "hi" : ""}" style="width:${mp}%"></i></div></div>
      <div class="grow"><div class="mu">Disco ${dp}%</div><div class="bar"><i class="${dp > 90 ? "full" : dp > 75 ? "hi" : ""}" style="width:${dp}%"></i></div></div></div></div>`;
  }
  if (!d.servers.length) h += `<div class="empty">${ic("box")}<div>Nenhum servidor liberado para a sua conta.</div></div>`;
  for (const s of d.servers) {
    const st = s.status || {}, state = st.state || s.state, on = state === "running";
    const mem = st.mem_limit ? Math.min(100, Math.round((st.mem_used || 0) * 100 / st.mem_limit)) : 0;
    const players = on && st.players != null ? `${st.players}/${st.max_players} jogadores` : STATE[state] || state;
    const dis = offline ? " disabled" : "";
    h += `<div class="card tap" data-id="${esc(s.id)}">
      <div class="row"><span class="dot ${esc(state)}"></span><span class="nm grow ellip">${esc(s.name)}</span><span class="mu">${esc(players)}</span></div>
      <div class="mu ellip" style="margin-top:4px">${esc(s.address || "")}${st.version ? " · " + esc(st.version) : ""}</div>
      ${on ? `<div class="bar"><i class="${mem > 90 ? "full" : mem > 75 ? "hi" : ""}" style="width:${mem}%"></i></div><div class="mu" style="margin-top:4px">Memória ${fmtBytes(st.mem_used)} de ${fmtBytes(st.mem_limit)}</div>` : ""}
      <div class="btns">
        ${on || state === "starting"
          ? (canPower(s.perms, "restart") ? `<button class="b y" data-a="restart"${dis}>${ic("restart")}Reiniciar</button>` : "") +
            (canPower(s.perms, "stop") ? `<button class="b r" data-a="stop"${dis}>${ic("power")}Desligar</button>` : "")
          : (canPower(s.perms, "start") ? `<button class="b g" data-a="start"${dis}>${ic("play")}Ligar</button>` : "")}
      </div></div>`;
  }
  list.innerHTML = h;
  list.querySelectorAll(".card[data-id]").forEach(c => {
    const srv = d.servers.find(x => x.id === c.dataset.id);
    c.onclick = e => {
      const b = e.target.closest("[data-a]");
      if (b) { e.stopPropagation(); doPower(srv, b.dataset.a).then(ok => ok && setTimeout(() => load(false), 1500)); return; }
      router.go("server", { id: srv.id, name: srv.name });
    };
  });
}
