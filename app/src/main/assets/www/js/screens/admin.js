// Administracao: contas e permissoes, aparencia do painel web, e-mail, atividade e sessoes.
import { api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { shrinkImage } from "../lib/image.js";
import { fmtDate, esc } from "../lib/fmt.js";
import { router, me } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox } from "../ui/dom.js";

const PERM_LABEL = { console: "Ver o console", command: "Mandar comandos", "power.start": "Ligar", "power.stop": "Desligar / forçar parada",
  "power.restart": "Reiniciar", "files.read": "Ver e baixar arquivos", "files.write": "Criar, editar e enviar arquivos", "files.delete": "Apagar arquivos",
  plugins: "Gerenciar plugins", version: "Trocar a versão do Minecraft", "startup.read": "Ver a inicialização", "startup.edit": "Editar o comando de início",
  "backups.read": "Ver e baixar backups", "backups.create": "Criar backups", "backups.restore": "Restaurar backups", "backups.delete": "Apagar backups",
  settings: "Mudar nome e opções básicas" };
const BASIC = ["console", "power.start", "power.restart", "files.read", "backups.read", "startup.read"];

let el, view = "menu", ADM = null;

export function mount(root) { el = root; show("menu"); }
export function unmount() {}
export function back() {
  if (view === "menu") return false;
  show(view === "user" ? "users" : "menu");
  return true;
}

function menu() { show("menu"); }

function frame(title, body) {
  el.innerHTML = `<div class="top"><button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button><div class="ti"><span>${esc(title)}</span></div></div><div class="main" id="ab">${body}</div>`;
  $("#back", el).onclick = () => { if (!back()) router.back(); };
  return $("#ab", el);
}

function show(v, arg) {
  view = v;
  if (v === "menu") {
    const item = (a, icon, label, sub) => `<button class="mi" data-v="${a}">${ic(icon)}<div class="grow"><div>${label}</div><div class="mu">${sub}</div></div>${ic("chevron")}</button>`;
    const b = frame("Administração", `
      <div class="card menu">
        ${item("users", "users", "Contas", "Criar, convidar e dar permissões")}
        ${item("look", "image", "Aparência do painel web", "Imagens de fundo, tempo de troca e escurecer")}
        ${item("mail", "mail", "E-mail", "Para convites e \"esqueci minha senha\"")}
        ${item("activity", "activity", "Atividade", "Quem fez o quê no painel")}
      </div>
      <div class="card"><div class="nm">Sessões</div><div class="mu" style="margin:4px 0 10px">Desconecta todas as contas, no app e no navegador, inclusive a sua.</div>
        <button class="b r full" id="kill">${ic("logout")}Desconectar todo mundo</button></div>`);
    b.querySelectorAll("[data-v]").forEach(x => { x.onclick = () => show(x.dataset.v); });
    $("#kill", b).onclick = async () => {
      if (!(await confirmBox({ title: "Desconectar todo mundo?", text: "Todos, inclusive você, vão precisar entrar de novo.", ok: "Desconectar", danger: true }))) return;
      try { await api("/api/admin/sessions/kill", { method: "POST", body: {} }); store.del("me"); router.reset("login"); } catch (e) { toast(e.message, "err"); }
    };
    return;
  }
  ({ users, user, look, mail, activity })[v](arg);
}

async function users() {
  const b = frame("Contas", '<div class="spin"></div>');
  try { ADM = await api("/api/admin/users"); } catch (e) { b.innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (view !== "users") return;
  const icons = store.get("icons", false);
  b.innerHTML = `<button class="b pr full" id="nu">${ic("user-plus")}Nova conta</button>
    <div class="card" style="margin-top:10px;padding:2px 0">${ADM.users.map((u, i) => `
      <button class="mi" data-i="${i}"><span class="av">${icons && u.avatar ? `<img src="/api/avatar/${encodeURIComponent(u.id)}?v=${esc(u.avatar)}" alt="">` : esc((u.username || "?")[0].toUpperCase())}</span>
        <div class="grow"><div>${esc(u.username)}${u.admin ? ' <span class="tag ok">ADMIN</span>' : ""}</div>
        <div class="mu">${esc(u.email || "sem e-mail")} · ${u.admin ? "todos os servidores" : Object.keys(u.servers || {}).length + " servidor(es)"}${u.last_login ? " · entrou " + esc(fmtDate(u.last_login)) : " · nunca entrou"}</div></div>${ic("chevron")}</button>`).join("")}</div>`;
  $("#nu", b).onclick = () => show("user", null);
  b.querySelectorAll("[data-i]").forEach(x => { x.onclick = () => show("user", ADM.users[x.dataset.i].id); });
}

async function user(id) {
  if (!ADM) { try { ADM = await api("/api/admin/users"); } catch (e) { toast(e.message, "err"); show("users"); return; } }
  const isNew = !id;
  const U = isNew ? { id: null, username: "", email: "", admin: false, servers: {} } : ADM.users.find(u => u.id === id);
  if (!U) { show("users"); return; }
  const b = frame(isNew ? "Nova conta" : U.username, `
    <form class="card" id="uf">
      <label class="lab" for="uu">Nome de usuário</label><input id="uu" autocapitalize="off" autocomplete="off" value="${esc(U.username)}">
      <label class="lab" for="ue">E-mail</label><input id="ue" type="email" autocomplete="off" value="${esc(U.email || "")}">
      <label class="lab" for="up">${isNew ? "Senha" : "Nova senha (deixe vazio para manter)"}</label><input id="up" type="password" autocomplete="new-password">
      ${isNew ? `<label class="row chk"><input type="checkbox" id="uinv"${ADM.mail_ready ? "" : " disabled"}><span>Mandar convite por e-mail (a pessoa cria a própria senha)${ADM.mail_ready ? "" : " · configure o E-mail antes"}</span></label>` : ""}
      <label class="row chk"><input type="checkbox" id="uadm"${U.admin ? " checked" : ""}><span>Administrador (vê e mexe em tudo)</span></label>
    </form>
    <div id="perms"></div>
    <button class="b pr full" id="usave">${ic("save")}Salvar</button>
    ${!isNew && U.email && ADM.mail_ready ? `<button class="b full" id="ureset" style="margin-top:8px">${ic("mail")}Mandar link de nova senha</button>` : ""}
    ${!isNew && (!me || U.id !== me.id) ? `<button class="b r full" id="udel" style="margin-top:8px">${ic("user-x")}Apagar conta</button>` : ""}`);
  const perms = () => {
    const box = $("#perms", b);
    if ($("#uadm", b).checked) { box.innerHTML = ""; return; }
    if (!ADM.servers.length) { box.innerHTML = '<div class="mu">Nenhum servidor criado ainda.</div>'; return; }
    box.innerHTML = ADM.servers.map(sv => {
      const has = U.servers[sv.id];
      return `<div class="card sp${has ? "" : " off"}" data-s="${esc(sv.id)}">
        <label class="row chk" style="margin:0"><input type="checkbox" class="acc"${has ? " checked" : ""}><span class="nm">${esc(sv.name)}</span></label>
        <div class="seg sm" style="margin-top:8px"><button type="button" data-pr="all">Tudo</button><button type="button" data-pr="basic">Só jogar/olhar</button><button type="button" data-pr="none">Nada</button></div>
        <div class="pg">${ADM.perms.map(p => `<label class="row chk"><input type="checkbox" data-p="${p}"${has && has.includes(p) ? " checked" : ""}><span>${esc(PERM_LABEL[p] || p)}</span></label>`).join("")}</div></div>`;
    }).join("");
    box.querySelectorAll(".sp").forEach(c => {
      c.querySelector(".acc").onchange = e => c.classList.toggle("off", !e.target.checked);
      c.querySelectorAll("[data-pr]").forEach(x => { x.onclick = () => {
        const pr = x.dataset.pr;
        c.querySelector(".acc").checked = pr !== "none"; c.classList.toggle("off", pr === "none");
        c.querySelectorAll("[data-p]").forEach(k => { k.checked = pr === "all" || (pr === "basic" && BASIC.includes(k.dataset.p)); });
      }; });
    });
  };
  $("#uadm", b).onchange = perms;
  perms();
  $("#usave", b).onclick = async () => {
    const servers = {};
    b.querySelectorAll(".sp").forEach(c => { if (c.querySelector(".acc").checked) servers[c.dataset.s] = [...c.querySelectorAll("[data-p]:checked")].map(k => k.dataset.p); });
    const inv = $("#uinv", b);
    const body = { id: U.id, username: $("#uu", b).value.trim(), email: $("#ue", b).value.trim(), password: $("#up", b).value, admin: $("#uadm", b).checked, invite: !!(inv && inv.checked), servers: $("#uadm", b).checked ? {} : servers };
    try { const r = await api("/api/admin/users/save", { method: "POST", body }); toast(r.sent ? "Conta criada e convite enviado" : "Conta salva", "ok"); ADM = null; show("users"); }
    catch (e) { toast(e.message, "err"); }
  };
  const rs = $("#ureset", b);
  if (rs) rs.onclick = async () => { try { await api("/api/admin/users/reset", { method: "POST", body: { id: U.id } }); toast("Link enviado para " + U.email, "ok"); } catch (e) { toast(e.message, "err"); } };
  const del = $("#udel", b);
  if (del) del.onclick = async () => {
    if (!(await confirmBox({ title: "Apagar " + U.username + "?", text: "A pessoa perde o acesso ao painel na hora. Os servidores não são afetados.", ok: "Apagar", danger: true }))) return;
    try { await api("/api/admin/users/delete", { method: "POST", body: { id: U.id } }); toast("Conta apagada", "ok"); ADM = null; show("users"); } catch (e) { toast(e.message, "err"); }
  };
}

async function look() {
  const b = frame("Aparência", '<div class="spin"></div>');
  let d;
  try { d = await api("/api/backgrounds"); } catch (e) { b.innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (view !== "look") return;
  b.innerHTML = `
    <div class="note">${ic("info")}<span>Isto muda só o painel no navegador. O app usa as imagens que já vêm dentro dele, sem gastar internet.</span></div>
    <div class="card"><div class="row"><div class="grow nm">Imagens de fundo</div><span class="mu">${d.images.length}/12</span></div>
      <div class="bgl">${d.images.map((u, i) => `<div class="row bgr">${ic("image")}<span class="grow ellip mono">${esc(u.split("/").pop())}</span><button class="ib sm" data-d="${i}" aria-label="Apagar">${ic("trash")}</button></div>`).join("") || '<div class="mu">Nenhuma imagem.</div>'}</div>
      <button class="b full" id="badd" style="margin-top:10px">${ic("upload")}Adicionar imagens</button><input type="file" id="bfile" accept="image/*" multiple hidden></div>
    <div class="card">
      <label class="lab" for="bi">Trocar de imagem a cada (segundos)</label><input id="bi" type="number" min="5" max="600" value="${d.interval}">
      <label class="lab" for="bd">Escurecer o fundo: <span id="bdv">${d.dim}%</span></label><input id="bd" type="range" min="0" max="90" value="${d.dim}">
      <button class="b pr full" id="bsave" style="margin-top:12px">${ic("save")}Salvar</button></div>`;
  $("#bd", b).oninput = e => { $("#bdv", b).textContent = e.target.value + "%"; };
  b.querySelectorAll("[data-d]").forEach(x => { x.onclick = async () => {
    if (!(await confirmBox({ title: "Apagar esta imagem?", text: "Ela sai do painel web e da tela de login do site.", ok: "Apagar", danger: true }))) return;
    try { await api("/api/admin/backgrounds/delete", { method: "POST", body: { image: d.images[x.dataset.d] } }); toast("Imagem apagada", "ok"); look(); } catch (e) { toast(e.message, "err"); }
  }; });
  $("#badd", b).onclick = () => $("#bfile", b).click();
  $("#bfile", b).onchange = async e => {
    const files = [...e.target.files]; e.target.value = "";
    for (const f of files) {
      try { const blob = await shrinkImage(f, 2560, 0.86); await api("/api/admin/backgrounds/upload", { method: "POST", raw: blob, timeout: 120000 }); toast("Imagem adicionada: " + f.name, "ok"); }
      catch (err) { toast(f.name + ": " + err.message, "err"); }
    }
    look();
  };
  $("#bsave", b).onclick = async () => {
    try { await api("/api/admin/appearance", { method: "POST", body: { interval: +$("#bi", b).value, dim: +$("#bd", b).value } }); toast("Aparência salva", "ok"); } catch (e) { toast(e.message, "err"); }
  };
}

async function mail() {
  const b = frame("E-mail", '<div class="spin"></div>');
  let c;
  try { c = await api("/api/admin/smtp"); } catch (e) { b.innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (view !== "mail") return;
  b.innerHTML = `<form class="card" id="mf">
    <label class="lab" for="mh">Servidor SMTP</label><input id="mh" autocapitalize="off" value="${esc(c.host || "")}" placeholder="smtp.gmail.com">
    <label class="lab" for="mp">Porta</label><input id="mp" type="number" value="${esc(String(c.port || 587))}">
    <label class="lab" for="mu">Usuário</label><input id="mu" autocapitalize="off" autocomplete="off" value="${esc(c.user || "")}">
    <label class="lab" for="mw">Senha de app ${c.has_password ? '<span class="mu">(já salva; deixe vazio para manter)</span>' : ""}</label><input id="mw" type="password" autocomplete="new-password">
    <label class="lab" for="mfr">Remetente</label><input id="mfr" autocapitalize="off" value="${esc(c.from || "")}">
    <button class="b pr full" style="margin-top:12px">${ic("save")}Salvar</button></form>
    <button class="b full" id="mt">${ic("send")}Mandar e-mail de teste para mim</button>`;
  $("#mf", b).onsubmit = async e => {
    e.preventDefault();
    try { await api("/api/admin/smtp", { method: "POST", body: { host: $("#mh", b).value.trim(), port: +$("#mp", b).value, user: $("#mu", b).value.trim(), password: $("#mw", b).value, from: $("#mfr", b).value.trim() } }); toast("E-mail configurado", "ok"); mail(); }
    catch (err) { toast(err.message, "err"); }
  };
  $("#mt", b).onclick = async () => {
    const x = $("#mt", b); x.disabled = true;
    try { const r = await api("/api/admin/smtp/test", { method: "POST", body: {}, timeout: 60000 }); toast("E-mail de teste enviado para " + r.to, "ok"); } catch (err) { toast(err.message, "err"); }
    x.disabled = false;
  };
}

async function activity() {
  const b = frame("Atividade", '<div class="spin"></div>');
  let d;
  try { d = await api("/api/admin/activity"); } catch (e) { b.innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (view !== "activity") return;
  b.innerHTML = d.items.length ? `<div class="card" style="padding:2px 0">${d.items.slice(0, 200).map(a => `
    <div class="ev"><div class="grow"><div><b>${esc(a.user)}</b> ${esc(a.action)}${a.server_name ? ` <span class="tag">${esc(a.server_name)}</span>` : ""}</div>
      ${a.detail ? `<div class="mu mono" style="word-break:break-all;font-size:12px">${esc(a.detail)}</div>` : ""}
      <div class="mu" style="font-size:12px">${esc(fmtDate(a.t))}${a.ip ? " · " + esc(a.ip) : ""}</div></div></div>`).join("")}</div>` : '<div class="empty">Nada ainda.</div>';
}
