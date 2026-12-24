// Arquivos do servidor: lista, editor, enviar, baixar, renomear, compactar, extrair, apagar.
import { sapi, addBytes } from "../lib/api.js";
import { native, network } from "../lib/native.js";
import { confirmNeeded } from "../lib/netpolicy.js";
import { fmtBytes, fmtDate, esc, isBinary, isArchive, joinPath, parentPath } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, sheet, toast, confirmBox, promptBox, pushBack } from "../ui/dom.js";

let el, ctx, cur = "/", entries = [], alive = false, editor = null;
const can = p => (ctx.srv.perms || []).includes(p);
const enc = encodeURIComponent;

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = `
    <div class="crumbs" id="crumbs"></div>
    <div class="main" id="flist"><div class="spin"></div></div>
    <div id="ups"></div>
    <button class="fab" id="fab" aria-label="Novo" hidden>${ic("plus")}</button>
    <input type="file" id="finput" multiple hidden>`;
  $("#fab", el).onclick = addMenu;
  $("#finput", el).onchange = e => { upload([...e.target.files]); e.target.value = ""; };
  load(cur);
}

export function onStatus() { if (alive) $("#fab", el).hidden = !can("files.write"); }

export function unmount() { alive = false; if (editor) editor.close(); }

export function back() {
  if (editor) { editor.tryClose(); return true; }
  if (cur !== "/") { load(parentPath(cur)); return true; }
  return false;
}

async function load(p) {
  $("#fab", el).hidden = !can("files.write");
  try {
    const d = await ctx_api("/files/list?path=" + enc(p));
    if (!alive) return;
    cur = d.path; entries = d.entries;
    render();
  } catch (e) { if (alive) { toast(e.message, "err"); if (!entries.length) $("#flist", el).innerHTML = `<div class="empty">${ic("unplug")}<div>${esc(e.message)}</div></div>`; } }
}

function ctx_api(path, o) { return sapi(ctx.srv.id, path, o); }

function fileIcon(e) {
  if (e.dir) return ic("folder", "fi-dir");
  if (isArchive(e.name)) return ic("file-archive", "fi-arch");
  if (/\.jar$/i.test(e.name)) return ic("coffee", "fi-jar");
  if (/\.(png|jpe?g|gif|webp|ico)$/i.test(e.name)) return ic("image", "fi-img");
  if (/\.(ya?ml|json|properties|toml|conf|cfg|ini|env)$/i.test(e.name)) return ic("file-cog", "fi-cfg");
  return ic("file", "fi-file");
}

function render() {
  const parts = cur.split("/").filter(Boolean);
  let acc = "", h = `<button data-p="/">${ic("home")}</button>`;
  for (const p of parts) { acc += "/" + p; h += `<span>/</span><button data-p="${esc(acc)}">${esc(p)}</button>`; }
  const cr = $("#crumbs", el);
  cr.innerHTML = h;
  cr.scrollLeft = cr.scrollWidth;
  cr.querySelectorAll("[data-p]").forEach(b => { b.onclick = () => load(b.dataset.p); });
  const list = $("#flist", el);
  if (!entries.length) { list.innerHTML = `<div class="empty">${ic("folder")}<div>Pasta vazia</div></div>`; return; }
  list.innerHTML = '<div class="card flist">' + entries.map((e, i) => `
    <div class="fl" data-i="${i}">${fileIcon(e)}
      <div class="grow"><div class="ellip">${esc(e.name)}</div><div class="mu">${e.dir ? "Pasta" : fmtBytes(e.size)}${e.mtime ? " · " + esc(fmtDate(e.mtime)) : ""}</div></div>
      <button class="ib sm" data-m="${i}" aria-label="Opções">${ic("more")}</button></div>`).join("") + "</div>";
  list.querySelectorAll(".fl").forEach(row => {
    const e = entries[+row.dataset.i];
    let t = null, long = false;
    row.onpointerdown = () => { long = false; t = setTimeout(() => { long = true; menu(e); }, 550); };
    row.onpointerup = row.onpointerleave = row.onpointercancel = () => clearTimeout(t);
    row.onclick = ev => {
      if (long) return;
      if (ev.target.closest("[data-m]")) { menu(e); return; }
      open(e);
    };
  });
}

async function open(e) {
  const p = joinPath(cur, e.name);
  if (e.dir) return load(p);
  if (isBinary(e.name)) return menu(e);
  if (e.size > 4 * 1048576) { toast("Arquivo grande demais para editar aqui. Use Baixar.", "err"); return; }
  if (confirmNeeded(e.size, await network()) &&
      !(await confirmBox({ title: "Abrir arquivo grande?", text: e.name + " tem " + fmtBytes(e.size) + ".\nVocê está no 4G e isso gasta internet.", ok: "Abrir" }))) return;
  openEditor(p);
}

function menu(e) {
  const p = joinPath(cur, e.name), items = [];
  const w = can("files.write");
  if (!e.dir && !isBinary(e.name)) items.push({ icon: "pencil", label: w ? "Editar" : "Ver", onClick: () => open(e) });
  if (e.dir) items.push({ icon: "folder", label: "Abrir", onClick: () => load(p) });
  if (w) {
    items.push({ icon: "rename", label: "Renomear", onClick: () => rename(e) });
    items.push({ icon: "copy", label: "Duplicar", onClick: () => act("/files/copy", { path: p }, "Duplicado") });
    items.push({ icon: "file-archive", label: "Compactar", onClick: () => compress(e) });
    if (isArchive(e.name)) items.push({ icon: "package-open", label: "Extrair aqui", onClick: () => act("/files/extract", { path: p }, "Extraído", "Extraindo...") });
  }
  if (!e.dir && can("files.read")) items.push({ icon: "download", label: "Baixar no celular", onClick: () => download(e) });
  if (can("files.delete")) items.push({ icon: "trash", label: "Apagar", danger: true, onClick: () => del(e) });
  sheet({ title: e.name, items });
}

async function act(path, body, okMsg, waitMsg) {
  try {
    if (waitMsg) toast(waitMsg);
    await ctx_api(path, { method: "POST", body, timeout: 120000 });
    toast(okMsg, "ok");
    load(cur);
  } catch (x) { toast(x.message, "err"); }
}

async function rename(e) {
  const n = await promptBox({ title: "Renomear", value: e.name, ok: "Renomear" });
  if (!n || n === e.name) return;
  act("/files/rename", { from: joinPath(cur, e.name), to: joinPath(cur, n) }, "Renomeado");
}

async function compress(e) {
  try {
    toast("Compactando... (pastas grandes demoram)");
    const r = await ctx_api("/files/compress", { method: "POST", body: { dir: cur, names: [e.name] }, timeout: 300000 });
    toast("Criado " + r.file, "ok");
    load(cur);
  } catch (x) { toast(x.message, "err"); }
}

async function del(e) {
  if (!(await confirmBox({ title: "Apagar " + (e.dir ? "a pasta" : "o arquivo") + "?", text: e.name + (e.dir ? "\nTudo que estiver dentro também será apagado." : "") + "\nNão dá para desfazer.", ok: "Apagar", danger: true }))) return;
  act("/files/delete", { paths: [joinPath(cur, e.name)] }, "Apagado");
}

async function download(e) {
  if (confirmNeeded(e.size, await network()) &&
      !(await confirmBox({ title: "Baixar pelo 4G?", text: e.name + " tem " + fmtBytes(e.size) + ".", ok: "Baixar" }))) return;
  const url = location.origin + "/api/s/" + enc(ctx.srv.id) + "/files/download?path=" + enc(joinPath(cur, e.name));
  if (native.available) {
    try { await native.call("download", { url, name: e.name }); toast("Baixando para a pasta Downloads...", "ok"); }
    catch (x) { toast(x.message, "err"); }
  } else {
    const a = document.createElement("a"); a.href = url; a.download = e.name; a.click();
  }
}

function addMenu() {
  sheet({ title: "Adicionar em " + (cur === "/" ? "início" : cur), items: [
    { icon: "folder-plus", label: "Nova pasta", onClick: async () => { const n = await promptBox({ title: "Nova pasta", ok: "Criar" }); if (n) act("/files/mkdir", { path: joinPath(cur, n) }, "Pasta criada"); } },
    { icon: "file-plus", label: "Novo arquivo", onClick: async () => {
      const n = await promptBox({ title: "Novo arquivo", ok: "Criar" });
      if (!n) return;
      try { await ctx_api("/files/newfile", { method: "POST", body: { path: joinPath(cur, n) } }); await load(cur); openEditor(joinPath(cur, n)); }
      catch (x) { toast(x.message, "err"); }
    } },
    { icon: "upload", label: "Enviar do celular", onClick: () => $("#finput", el).click() },
  ] });
}

function upOne(file, dir) {
  return new Promise(resolve => {
    const box = $("#ups", el);
    const line = document.createElement("div");
    line.className = "note"; line.innerHTML = ic("upload") + "<span></span>";
    const txt = t => { line.lastChild.textContent = t; };
    txt(file.name + " — 0%"); box.appendChild(line);
    const x = new XMLHttpRequest();
    x.open("POST", "/api/s/" + enc(ctx.srv.id) + "/files/upload?dir=" + enc(dir) + "&name=" + enc(file.name));
    x.setRequestHeader("X-LP", "1");
    x.upload.onprogress = ev => { if (ev.lengthComputable) txt(file.name + " — " + Math.round(ev.loaded / ev.total * 100) + "%"); };
    x.onload = () => {
      addBytes(file.size);
      if (x.status < 300) { txt(file.name + ": enviado"); setTimeout(() => line.remove(), 2500); }
      else { let m = "Erro " + x.status; try { m = JSON.parse(x.responseText).error || m; } catch { /* */ } line.className = "note warn"; txt(file.name + ": " + m); setTimeout(() => line.remove(), 6000); }
      resolve();
    };
    x.onerror = () => { line.className = "note warn"; txt(file.name + ": falha de rede"); setTimeout(() => line.remove(), 6000); resolve(); };
    x.send(file);
  });
}

async function upload(files) {
  if (!files.length) return;
  const total = files.reduce((a, f) => a + f.size, 0);
  if (confirmNeeded(total, await network()) &&
      !(await confirmBox({ title: "Enviar pelo 4G?", text: files.length + " arquivo(s), " + fmtBytes(total) + ".", ok: "Enviar" }))) return;
  const dir = cur;
  for (const f of files) await upOne(f, dir);
  if (alive && cur === dir) load(cur);
}

// --- editor de texto em tela cheia
async function openEditor(p) {
  let d;
  try { d = await ctx_api("/files/read?path=" + enc(p)); } catch (x) { toast(x.message, "err"); return; }
  const w = can("files.write");
  const wrap = document.createElement("div");
  wrap.className = "editor";
  wrap.innerHTML = `
    <div class="top"><button class="ib" data-a="close" aria-label="Fechar">${ic("x")}</button>
      <div class="ti"><span>${esc(p.split("/").pop())}</span><small class="mu" data-a="dirty"></small></div>
      ${w ? `<button class="ib g" data-a="save" aria-label="Salvar">${ic("save")}</button>` : ""}</div>
    <textarea spellcheck="false" autocapitalize="off" autocomplete="off"${w ? "" : " readonly"}></textarea>`;
  document.getElementById("layer").appendChild(wrap);
  const ta = wrap.querySelector("textarea");
  let orig = d.content;
  ta.value = orig;
  const dirty = wrap.querySelector('[data-a="dirty"]');
  ta.oninput = () => { dirty.textContent = ta.value !== orig ? "não salvo" : ""; };
  const unBack = pushBack(() => tryClose());
  function close() { unBack(); wrap.remove(); editor = null; }
  async function tryClose() {
    if (ta.value !== orig && !(await confirmBox({ title: "Sair sem salvar?", text: "Você tem alterações não salvas.", ok: "Sair sem salvar", danger: true }))) {
      // continua aberto: recoloca o voltar
      editor = null; reopenBack(); return;
    }
    close();
    if (alive) load(cur);
  }
  function reopenBack() { editor = { close, tryClose }; }
  async function save() {
    try {
      const txt = ta.value;
      await ctx_api("/files/write?path=" + enc(p), { method: "POST", raw: new Blob([txt]), headers: { "Content-Type": "application/octet-stream" } });
      orig = txt; dirty.textContent = ""; toast("Salvo", "ok");
    } catch (x) { toast(x.message, "err"); }
  }
  wrap.querySelector('[data-a="close"]').onclick = () => tryClose();
  const sv = wrap.querySelector('[data-a="save"]');
  if (sv) sv.onclick = save;
  editor = { close, tryClose };
}
