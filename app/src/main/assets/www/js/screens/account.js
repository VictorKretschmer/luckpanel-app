// Minha conta: foto, nome, e-mail e troca de senha.
import { api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { shrinkImage } from "../lib/image.js";
import { esc } from "../lib/fmt.js";
import { router, setMe } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, toast } from "../ui/dom.js";

let el;

export function mount(root) {
  el = root;
  el.innerHTML = `
  <div class="top"><button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button><div class="ti"><span>Minha conta</span></div></div>
  <div class="main" id="acc"><div class="spin"></div></div>`;
  $("#back", el).onclick = () => router.back();
  load();
}
export function unmount() {}

async function load() {
  let u;
  try { u = await api("/api/me"); } catch (e) { $("#acc", el).innerHTML = `<div class="note warn">${ic("alert")}<span>${esc(e.message)}</span></div>`; return; }
  setMe(u); store.set("me", u);
  $("#acc", el).innerHTML = `
    <div class="card"><div class="row" style="gap:14px">
      <div class="avbig">${u.avatar ? `<img src="/api/avatar/${encodeURIComponent(u.id)}?v=${esc(u.avatar)}" alt="">` : esc((u.username || "?")[0].toUpperCase())}</div>
      <div class="grow"><div class="nm">${esc(u.username)}</div><div class="mu">${u.admin ? "Administrador" : "Usuário"}</div></div></div>
      <div class="btns"><button class="b" id="avup">${ic("camera")}Trocar foto</button>${u.avatar ? `<button class="b r" id="avdel" style="flex:none;width:48px;padding:0" aria-label="Tirar foto">${ic("trash")}</button>` : ""}</div>
      <input type="file" id="avfile" accept="image/*" hidden></div>
    <form class="card" id="prof">
      <div class="nm">Perfil</div>
      <label class="lab" for="pu">Nome de usuário</label><input id="pu" autocomplete="username" autocapitalize="off" value="${esc(u.username)}">
      <label class="lab" for="pe">E-mail (para recuperar a senha)</label><input id="pe" type="email" autocomplete="email" value="${esc(u.email || "")}">
      <label class="lab" for="pc">Senha atual (para confirmar)</label><input id="pc" type="password" autocomplete="current-password">
      <button class="b pr full" style="margin-top:12px">${ic("save")}Salvar perfil</button></form>
    <form class="card" id="pw">
      <div class="nm">Trocar senha</div>
      <label class="lab" for="w1">Senha atual</label><input id="w1" type="password" autocomplete="current-password">
      <label class="lab" for="w2">Senha nova</label><input id="w2" type="password" autocomplete="new-password">
      <label class="lab" for="w3">Repita a senha nova</label><input id="w3" type="password" autocomplete="new-password">
      <button class="b pr full" style="margin-top:12px">${ic("key")}Trocar senha</button></form>`;
  $("#avup", el).onclick = () => $("#avfile", el).click();
  $("#avfile", el).onchange = async e => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try { const b = await shrinkImage(f, 384, 0.85); await api("/api/avatar/upload", { method: "POST", raw: b, timeout: 60000 }); toast("Foto atualizada", "ok"); load(); }
    catch (err) { toast(err.message, "err"); }
  };
  const del = $("#avdel", el);
  if (del) del.onclick = async () => { try { await api("/api/avatar/delete", { method: "POST", body: {} }); toast("Foto removida", "ok"); load(); } catch (err) { toast(err.message, "err"); } };
  $("#prof", el).onsubmit = async e => {
    e.preventDefault();
    try { await api("/api/account", { method: "POST", body: { username: $("#pu", el).value.trim(), email: $("#pe", el).value.trim(), current: $("#pc", el).value } }); toast("Perfil salvo", "ok"); load(); }
    catch (err) { toast(err.message, "err"); }
  };
  $("#pw", el).onsubmit = async e => {
    e.preventDefault();
    if ($("#w2", el).value !== $("#w3", el).value) { toast("As senhas novas não são iguais", "err"); return; }
    try { await api("/api/password", { method: "POST", body: { current: $("#w1", el).value, new: $("#w2", el).value } }); toast("Senha trocada!", "ok"); e.target.reset(); }
    catch (err) { toast(err.message, "err"); }
  };
}
