// Versao do Minecraft: tipo (Purpur, Paper, Fabric, Vanilla) e versao.
import { sapi } from "../lib/api.js";
import { esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast, confirmBox } from "../ui/dom.js";

const KINDS = [["purpur", "Purpur", "aceita plugins, mais opções"], ["paper", "Paper", "aceita plugins, muito usado"], ["fabric", "Fabric", "mods, NÃO aceita plugins"], ["vanilla", "Vanilla", "oficial, sem plugins nem mods"]];
let el, ctx, alive = false;

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = `<div class="main">
    <div class="card"><div class="mu">Versão atual</div><div class="nm" id="vcur">...</div></div>
    <div class="card">
      <label class="lab" for="vkind">Tipo de servidor</label>
      <select id="vkind">${KINDS.map(([v, n, d]) => `<option value="${v}">${n} (${d})</option>`).join("")}</select>
      <label class="lab" for="vver">Versão</label>
      <select id="vver"><option>carregando...</option></select>
      <label class="row chk"><input type="checkbox" id="vstart" checked><span>Ligar o servidor depois de instalar</span></label>
      <div class="note warn" style="margin-top:12px">${ic("alert")}<span>O servidor vai ser desligado para a troca. Faça um backup antes.</span></div>
      <button class="b pr full" id="vgo">${ic("download")}Instalar</button>
    </div></div>`;
  $("#vkind", el).onchange = load;
  $("#vgo", el).onclick = install;
  load();
}
export function unmount() { alive = false; }

async function load() {
  const sel = $("#vver", el);
  sel.innerHTML = "<option>carregando...</option>";
  try {
    const d = await sapi(ctx.srv.id, "/software?kind=" + encodeURIComponent($("#vkind", el).value));
    if (!alive) return;
    $("#vcur", el).textContent = d.current ? d.current.type + " " + d.current.version : (d.last_version || "desconhecida");
    sel.innerHTML = d.versions.map(v => `<option>${esc(v)}</option>`).join("");
  } catch (e) { sel.innerHTML = "<option>erro ao carregar</option>"; toast(e.message, "err"); }
}

async function install() {
  const kind = $("#vkind", el).value, ver = $("#vver", el).value, name = KINDS.find(k => k[0] === kind)[1];
  const noPlugins = kind === "fabric" || kind === "vanilla";
  if (!(await confirmBox({ title: "Instalar " + name + " " + ver + "?", text: "O servidor vai ser desligado para a troca. Já fez backup?" + (noPlugins ? "\n\nAtenção: " + name + " não roda plugins. Os plugins atuais vão parar de funcionar." : ""), ok: "Instalar", danger: noPlugins }))) return;
  try { await sapi(ctx.srv.id, "/software/install", { method: "POST", body: { kind, version: ver, start: $("#vstart", el).checked } }); toast("Instalação começou. Acompanhe no Console.", "ok"); ctx.goTab("console"); }
  catch (e) { toast(e.message, "err"); }
}
