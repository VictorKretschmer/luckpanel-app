// Mais: conta, economia de internet, atualizacao do app e sair.
import { api, bytesUsed } from "../lib/api.js";
import { store } from "../lib/store.js";
import { native } from "../lib/native.js";
import { fmtBytes, esc } from "../lib/fmt.js";
import { router, me, bgStart } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox } from "../ui/dom.js";

let el;
const POLL = [["auto", "Automático (30 s no Wi-Fi, 60 s no 4G)"], ["15", "A cada 15 segundos"], ["30", "A cada 30 segundos"], ["60", "A cada 1 minuto"], ["manual", "Só quando eu tocar em atualizar"]];

export function mount(root) {
  el = root;
  const u = me || store.get("me", {}) || {};
  const b = bytesUsed();
  el.innerHTML = `
  <div class="top">
    <button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button>
    <div class="ti"><span>Mais opções</span></div>
  </div>
  <div class="main">
    <div class="card"><div class="row">${ic("user")}<div class="grow"><div class="nm">${esc(u.username || "")}</div><div class="mu">${u.admin ? "Administrador" : "Usuário"}</div></div></div></div>
    <div class="card">
      <div class="row">${ic("activity")}<div class="grow nm">Internet gasta pelo app</div></div>
      <div class="mu" style="margin-top:6px">Hoje: <b>${fmtBytes(b.today)}</b> · Este mês: <b>${fmtBytes(b.month)}</b></div>
      <label class="lab" for="poll">Atualizar a lista de servidores</label>
      <select id="poll">${POLL.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
      <label class="row" style="margin-top:14px;gap:10px"><input type="checkbox" id="bgoff" style="width:auto"><span>Desligar as imagens de fundo</span></label>
    </div>
    <div class="card">
      <div class="row">${ic("refresh")}<div class="grow"><div class="nm">Atualização do app</div><div class="mu" id="ver">Versão ?</div></div></div>
      <div class="mu" id="upd" style="margin-top:8px"></div>
      <div class="btns"><button class="b" id="check">${ic("search")}Verificar agora</button><button class="b pr" id="go" hidden>${ic("download")}Atualizar</button></div>
    </div>
    <button class="b r full" id="logout">${ic("logout")}Sair da conta</button>
  </div>`;
  $("#back", el).onclick = () => router.back();
  const poll = $("#poll", el);
  poll.value = store.get("poll", "auto");
  poll.onchange = () => store.set("poll", poll.value);
  const bgoff = $("#bgoff", el);
  bgoff.checked = store.get("bg_off", false);
  bgoff.onchange = () => { store.set("bg_off", bgoff.checked); bgStart(); };
  $("#logout", el).onclick = logout;
  $("#check", el).onclick = () => check(true);
  $("#go", el).onclick = () => native.call("startUpdate").catch(e => toast(e.message, "err"));
  native.on("update", m => { const x = $("#upd", el); if (x) x.textContent = m.msg; });
  if (native.available) {
    native.call("info").then(i => { $("#ver", el).textContent = "Versão " + i.version; }).catch(() => {});
    check(false);
  } else {
    $("#ver", el).textContent = "Versão de teste (navegador)";
  }
}

export function unmount() {}

async function check(force) {
  const u = $("#upd", el);
  if (!native.available) return;
  u.textContent = "Verificando...";
  try {
    const r = await native.call("checkUpdate", { force });
    if (r.error) u.textContent = r.error;
    else if (r.available) { u.textContent = "Nova versão " + r.tag + " (" + fmtBytes(r.size) + ")" + (r.notes ? ": " + r.notes : ""); $("#go", el).hidden = false; }
    else u.textContent = "O app está na versão mais nova.";
  } catch (e) { u.textContent = e.message; }
}

async function logout() {
  if (!(await confirmBox({ title: "Sair da conta?", text: "Você vai precisar da senha para entrar de novo.", ok: "Sair", danger: true }))) return;
  try { await api("/api/logout", { method: "POST", body: {} }); } catch { /* sai mesmo sem conexao */ }
  store.del("me"); store.del("overview");
  router.reset("login");
}
