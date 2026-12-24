// Mais: conta, admin, economia de internet, sobre o app, musica e sair.
import { api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { music } from "../lib/music.js";
import { esc } from "../lib/fmt.js";
import { router, me } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, confirmBox } from "../ui/dom.js";

let el;

export function mount(root) {
  el = root;
  const u = me || store.get("me", {}) || {};
  const item = (a, icon, label, sub) => `<button class="mi" data-a="${a}">${ic(icon)}<div class="grow"><div>${label}</div>${sub ? `<div class="mu">${sub}</div>` : ""}</div>${ic("chevron")}</button>`;
  el.innerHTML = `
  <div class="top"><div class="ti"><span>Mais</span></div></div>
  <div class="main">
    <div class="card"><div class="row">${ic("user")}<div class="grow"><div class="nm">${esc(u.username || "")}</div><div class="mu">${u.admin ? "Administrador" : "Usuário"}</div></div></div></div>
    <div class="card menu">
      ${item("account", "user", "Minha conta", "Nome, e-mail, senha e foto")}
      ${u.admin ? item("admin", "users", "Administração", "Contas, permissões, aparência e atividade") : ""}
      ${item("economy", "activity", "Economia de internet", "Quanto o app gastou e o que fica desligado")}
      ${item("about", "info", "Sobre o app", "Versão e atualização")}
    </div>
    <div class="card" id="mus" hidden>
      <div class="row nm">${ic("music")}<span class="grow">Trilha do Minecraft</span></div>
      <div class="ytbox" id="ytbox"></div>
      <div class="btns"><button class="b" data-m="prev" aria-label="Anterior">${ic("skip-back")}</button><button class="b" data-m="pause" aria-label="Pausar">${ic("pause")}</button>
        <button class="b" data-m="play" aria-label="Tocar">${ic("play")}</button><button class="b" data-m="next" aria-label="Próxima">${ic("skip-forward")}</button></div>
    </div>
    <button class="b r full" id="logout">${ic("logout")}Sair da conta</button>
  </div>`;
  el.querySelectorAll(".mi").forEach(b => { b.onclick = () => router.go(b.dataset.a); });
  $("#logout", el).onclick = logout;
  if (store.get("music", false)) {
    $("#mus", el).hidden = false;
    music.mount($("#ytbox", el));
    el.querySelectorAll("[data-m]").forEach(b => { b.onclick = () => music[b.dataset.m](); });
  }
}

export function unmount() { music.unmount(); }

async function logout() {
  if (!(await confirmBox({ title: "Sair da conta?", text: "Você vai precisar da senha para entrar de novo.", ok: "Sair", danger: true }))) return;
  try { await api("/api/logout", { method: "POST", body: {} }); } catch { /* sai mesmo sem conexao */ }
  ["me", "overview", "events", "ev_seen"].forEach(k => store.del(k));
  router.reset("login");
}
