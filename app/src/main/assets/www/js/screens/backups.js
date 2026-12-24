// Backups: criar, restaurar (com confirmacao), baixar e apagar.
import { sapi } from "../lib/api.js";
import { native, network } from "../lib/native.js";
import { confirmNeeded } from "../lib/netpolicy.js";
import { fmtBytes, fmtDate, esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox, promptBox } from "../ui/dom.js";

let el, ctx, alive = false;
const S = (p, o) => sapi(ctx.srv.id, p, o);

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = `<div class="main">
    <div class="note">${ic("info")}<span id="bkinfo">O servidor continua ligado durante o backup.</span></div>
    <button class="b pr full" id="bknew" hidden>${ic("plus")}Criar backup agora</button>
    <div class="card" style="margin-top:10px"><div class="row"><div class="grow nm">Backups</div><button class="ib sm" id="bkref" aria-label="Atualizar">${ic("refresh")}</button></div><div id="bklist"><div class="spin"></div></div></div>
  </div>`;
  $("#bkref", el).onclick = load;
  $("#bknew", el).onclick = create;
  load();
}
export function unmount() { alive = false; }

async function load() {
  let d;
  try { d = await S("/backups"); } catch (e) { if (alive) $("#bklist", el).innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (!alive) return;
  $("#bknew", el).hidden = !d.can.create;
  $("#bkinfo", el).textContent = "Espaço livre no disco: " + fmtBytes(d.free) + ". O servidor continua ligado durante o backup." + (d.auto_hours ? " Backup automático a cada " + d.auto_hours + " h." : "");
  const list = $("#bklist", el);
  if (!d.backups.length) { list.innerHTML = '<div class="mu" style="margin-top:8px">Nenhum backup ainda.</div>'; return; }
  list.innerHTML = d.backups.map((b, i) => `
    <div class="bkrow">
      <div class="row">${ic("archive")}<div class="grow"><div class="ellip">${esc(b.name)}</div>
        <div class="mu">${esc(fmtDate(b.created))} · ${fmtBytes(b.size)}${b.auto ? " · automático" : ""}${b.imported ? " · painel antigo" : ""}</div></div></div>
      <div class="btns">
        <button class="b" data-dl="${i}">${ic("download")}Baixar</button>
        ${d.can.restore ? `<button class="b y" data-rs="${i}">${ic("restart")}Restaurar</button>` : ""}
        ${d.can.delete ? `<button class="b r" data-rm="${i}" aria-label="Apagar" style="flex:none;width:48px;padding:0">${ic("trash")}</button>` : ""}
      </div></div>`).join("");
  list.querySelectorAll("[data-dl]").forEach(b => { b.onclick = () => download(d.backups[b.dataset.dl]); });
  list.querySelectorAll("[data-rs]").forEach(b => { b.onclick = () => restore(d.backups[b.dataset.rs]); });
  list.querySelectorAll("[data-rm]").forEach(b => { b.onclick = async () => {
    const bk = d.backups[b.dataset.rm];
    if (!(await confirmBox({ title: "Apagar o backup?", text: bk.name + "\nNão tem volta.", ok: "Apagar", danger: true }))) return;
    try { await S("/backups/delete", { method: "POST", body: { id: bk.id } }); toast("Backup apagado", "ok"); load(); } catch (e) { toast(e.message, "err"); }
  }; });
}

async function create() {
  const n = await promptBox({ title: "Criar backup", label: "Nome (opcional)", ok: "Criar backup" });
  if (n === null) return;
  try { await S("/backups/create", { method: "POST", body: { name: n } }); toast("Backup começou. Ele aparece na lista quando terminar.", "ok"); setTimeout(() => alive && load(), 2500); }
  catch (e) { toast(e.message, "err"); if (e.unsure) setTimeout(() => alive && load(), 2500); }
}

async function restore(bk) {
  const r = await confirmBox({ title: "Restaurar este backup?", text: bk.name + "\nO servidor vai ser desligado e os arquivos voltam a ser como eram em " + fmtDate(bk.created) + ".\nDica: crie um backup de agora antes, por segurança.", ok: "Restaurar", danger: true, check: "Apagar os arquivos atuais antes (recomendado)", checked: true });
  if (!r) return;
  try { await S("/backups/restore", { method: "POST", body: { id: bk.id, truncate: r.checked } }); toast("Restaurando... acompanhe no Console.", "ok"); ctx.goTab("console"); }
  catch (e) { toast(e.message, "err"); }
}

async function download(bk) {
  if (confirmNeeded(bk.size, await network()) && !(await confirmBox({ title: "Baixar pelo 4G?", text: bk.name + " tem " + fmtBytes(bk.size) + ".", ok: "Baixar" }))) return;
  const url = location.origin + "/api/s/" + encodeURIComponent(ctx.srv.id) + "/backups/download?id=" + encodeURIComponent(bk.id);
  if (native.available) {
    try { await native.call("download", { url, name: bk.name.replace(/[^\w.-]+/g, "_") + ".tar.gz" }); toast("Baixando para a pasta Downloads...", "ok"); } catch (e) { toast(e.message, "err"); }
  } else location.href = url;
}
