// Plugins: instalados (liga/desliga/apaga), busca no Modrinth e Hangar, instalar por link ou arquivo.
import { sapi, addBytes } from "../lib/api.js";
import { store } from "../lib/store.js";
import { network } from "../lib/native.js";
import { confirmNeeded } from "../lib/netpolicy.js";
import { fmtBytes, esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox } from "../ui/dom.js";

let el, ctx, alive = false;
const enc = encodeURIComponent;
const S = (p, o) => sapi(ctx.srv.id, p, o);
const fmtNum = n => Number(n || 0).toLocaleString("pt-BR", { notation: "compact" });
const initials = t => esc(String(t || "?").replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?");

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = `<div class="main">
    <div class="card">
      <div class="row"><div class="grow nm">Instalados</div><span class="mu" id="pmc"></span><button class="ib sm" id="pref" aria-label="Atualizar">${ic("refresh")}</button></div>
      <div id="plist"><div class="spin"></div></div>
    </div>
    <div class="card">
      <div class="nm">Procurar plugin</div>
      <form id="psf" class="psf">
        <div class="seg" id="psrc"><button type="button" data-s="modrinth" class="on">Modrinth</button><button type="button" data-s="hangar">Hangar</button></div>
        <div class="row"><input id="pq" type="search" placeholder="Nome do plugin" autocomplete="off" autocapitalize="off" enterkeyhint="search"><button class="b pr" style="flex:none;width:52px;padding:0" aria-label="Buscar">${ic("search")}</button></div>
        <label class="row chk"><input type="checkbox" id="pcompat" checked><span>Só compatíveis com a versão do servidor</span></label>
      </form>
      <div id="pres"></div>
    </div>
    <div class="card">
      <div class="nm">Instalar por link ou arquivo</div>
      <div class="row" style="margin-top:8px"><input id="purl" placeholder="Link direto do .jar" autocomplete="off" autocapitalize="off" inputmode="url"><button class="b" id="purlb" style="flex:none">${ic("download")}</button></div>
      <button class="b full" id="pup" style="margin-top:8px">${ic("upload")}Enviar .jar do celular</button>
      <input type="file" id="pfile" accept=".jar" multiple hidden>
      <div id="pups"></div>
    </div></div>`;
  let src = "modrinth";
  $("#psrc", el).onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; src = b.dataset.s; el.querySelectorAll("#psrc button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#psf", el).onsubmit = e => { e.preventDefault(); search(src); };
  $("#pref", el).onclick = load;
  $("#purlb", el).onclick = byUrl;
  $("#pup", el).onclick = () => $("#pfile", el).click();
  $("#pfile", el).onchange = e => { upload([...e.target.files]); e.target.value = ""; };
  load();
}
export function unmount() { alive = false; }

async function load() {
  let d;
  try { d = await S("/plugins"); } catch (e) { if (alive) $("#plist", el).innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (!alive) return;
  $("#pmc", el).textContent = d.mc ? "Minecraft " + d.mc : "";
  const list = $("#plist", el);
  if (!d.plugins.length) { list.innerHTML = '<div class="mu" style="margin-top:8px">Nenhum plugin instalado.</div>'; return; }
  list.innerHTML = d.plugins.map((p, i) => `
    <div class="prow"><label class="tg sw"><input type="checkbox" data-t="${i}"${p.enabled ? " checked" : ""}><i></i></label>
      <div class="grow"><div class="ellip">${esc(p.name)}</div><div class="mu">${fmtBytes(p.size)}${p.enabled ? "" : " · desligado"}</div></div>
      <button class="ib sm" data-d="${i}" aria-label="Apagar">${ic("trash")}</button></div>`).join("");
  list.querySelectorAll("[data-t]").forEach(cb => { cb.onchange = async () => {
    try { await S("/plugins/toggle", { method: "POST", body: { file: d.plugins[cb.dataset.t].file } }); toast("Feito. Reinicie o servidor para aplicar.", "ok"); }
    catch (e) { toast(e.message, "err"); }
    load();
  }; });
  list.querySelectorAll("[data-d]").forEach(b => { b.onclick = async () => {
    const p = d.plugins[b.dataset.d];
    if (!(await confirmBox({ title: "Apagar o plugin " + p.name + "?", text: "A pasta de configuração dele continua em plugins/. Reinicie o servidor depois.", ok: "Apagar", danger: true }))) return;
    try { await S("/plugins/delete", { method: "POST", body: { file: p.file } }); toast("Plugin apagado", "ok"); load(); } catch (e) { toast(e.message, "err"); }
  }; });
}

async function search(src) {
  const box = $("#pres", el), q = $("#pq", el).value.trim();
  box.innerHTML = '<div class="spin"></div>';
  let d;
  try { d = await S("/plugins/search?source=" + src + "&q=" + enc(q) + "&compat=" + ($("#pcompat", el).checked ? "1" : "0")); }
  catch (e) { box.innerHTML = `<div class="mu">${esc(e.message)}</div>`; return; }
  if (!alive) return;
  if (!d.hits.length) { box.innerHTML = '<div class="mu" style="margin-top:8px">Nada encontrado. Tente outro nome ou desmarque "só compatíveis".</div>'; return; }
  const icons = store.get("icons", false);
  box.innerHTML = d.hits.map((h, i) => `
    <div class="pres">${icons && h.icon ? `<img src="${esc(h.icon)}" alt="" loading="lazy">` : `<div class="pini">${initials(h.title)}</div>`}
      <div class="grow"><div class="nm">${esc(h.title)}</div><div class="mu">por ${esc(h.author || "?")} · ${fmtNum(h.downloads)} downloads</div>
        <div class="pdesc">${esc(h.desc || "")}</div>
        <button class="b pr" data-i="${i}">${ic("download")}Instalar</button></div></div>`).join("");
  box.querySelectorAll("[data-i]").forEach(b => { b.onclick = () => install(d.hits[b.dataset.i], b); });
}

async function install(h, btn, force) {
  btn.disabled = true; btn.textContent = "Instalando...";
  try {
    const r = await S("/plugins/install", { method: "POST", body: { source: h.source, id: h.id, force: !!force }, timeout: 120000 });
    toast("Instalado: " + r.file + ". Reinicie o servidor para ativar.", "ok");
    btn.innerHTML = ic("check") + "Instalado";
    load();
  } catch (e) {
    btn.disabled = false; btn.innerHTML = ic("download") + "Instalar";
    if (e.data && e.data.incompatible) {
      if (await confirmBox({ title: "Versão não confirmada", text: e.message + "\n\nInstalar mesmo assim a versão mais recente? Pode funcionar, mas pode dar erro.", ok: "Instalar mesmo assim" })) install(h, btn, true);
    } else toast(e.message, "err");
  }
}

async function byUrl() {
  const url = $("#purl", el).value.trim();
  if (!url) return;
  const b = $("#purlb", el);
  b.disabled = true;
  try { const r = await S("/plugins/install_url", { method: "POST", body: { url }, timeout: 120000 }); toast("Instalado: " + r.file + ". Reinicie para ativar.", "ok"); $("#purl", el).value = ""; load(); }
  catch (e) { toast(e.message, "err"); }
  b.disabled = false;
}

async function upload(files) {
  if (!files.length) return;
  const total = files.reduce((a, f) => a + f.size, 0);
  if (confirmNeeded(total, await network()) && !(await confirmBox({ title: "Enviar pelo 4G?", text: files.length + " arquivo(s), " + fmtBytes(total) + ".", ok: "Enviar" }))) return;
  for (const f of files) {
    const line = document.createElement("div");
    line.className = "note"; line.textContent = f.name + " — enviando...";
    $("#pups", el).appendChild(line);
    await new Promise(res => {
      const x = new XMLHttpRequest();
      x.open("POST", "/api/s/" + enc(ctx.srv.id) + "/files/upload?dir=" + enc("/plugins") + "&name=" + enc(f.name));
      x.setRequestHeader("X-LP", "1");
      x.upload.onprogress = ev => { if (ev.lengthComputable) line.textContent = f.name + " — " + Math.round(ev.loaded / ev.total * 100) + "%"; };
      x.onload = () => { addBytes(f.size); line.textContent = f.name + (x.status < 300 ? ": enviado. Reinicie para ativar." : ": erro " + x.status); if (x.status >= 300) line.className = "note warn"; setTimeout(() => line.remove(), 5000); res(); };
      x.onerror = () => { line.className = "note warn"; line.textContent = f.name + ": falha de rede"; setTimeout(() => line.remove(), 6000); res(); };
      x.send(f);
    });
  }
  if (alive) load();
}
