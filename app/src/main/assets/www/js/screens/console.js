// Console ao vivo: so as ultimas 100 linhas, fecha quando o app vai para o fundo.
import { sapi, addBytes } from "../lib/api.js";
import { store } from "../lib/store.js";
import { ConsoleBuffer } from "../lib/console-buffer.js";
import { mcToHtml, } from "../lib/mc.js";
import { esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast, promptBox, confirmBox } from "../ui/dom.js";

const DEFAULT_CHIPS = ["list", "tps", "save-all", "say "];
const lines = () => (store.get("con_short", true) ? 100 : 300);
let el, ctx, es = null, buf, alive = false, retry = null;

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  buf = new ConsoleBuffer(lines());
  const can = (ctx.srv.perms || []).includes("command");
  el.innerHTML = `
    <div class="chips" id="chips"></div>
    <div class="livetag" id="live"><i></i><span>Conectando...</span></div>
    <div class="con" id="con"></div>
    <form class="cmd" id="cmdf"${can ? "" : " hidden"}>
      <input id="cmd" placeholder="Digite um comando" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send">
      <button class="b pr" type="submit" aria-label="Enviar">${ic("send")}</button>
    </form>`;
  chips();
  $("#cmdf", el).onsubmit = e => { e.preventDefault(); send($("#cmd", el).value); };
  open();
  document.addEventListener("visibilitychange", onVis);
}

/** Chamado pela tela do servidor quando chega o status (com as permissoes da conta). */
export function onStatus() {
  if (!alive) return;
  const can = (ctx.srv.perms || []).includes("command");
  $("#cmdf", el).hidden = !can;
  chips();
}

export function unmount() {
  alive = false; close(); clearTimeout(retry);
  document.removeEventListener("visibilitychange", onVis);
}

function onVis() { if (document.hidden) close(); else open(); }

function live(on, text) {
  const l = $("#live", el);
  if (!l) return;
  l.className = "livetag" + (on ? " on" : "");
  l.lastElementChild.textContent = text;
}

function open() {
  if (!alive || es || document.hidden) return;
  const tail = buf.lines.length ? 1 : lines();
  es = new EventSource("/api/s/" + encodeURIComponent(ctx.srv.id) + "/console?tail=" + tail);
  es.addEventListener("hello", e => { addBytes(e.data.length); const h = JSON.parse(e.data); buf.reset(h.boot); live(true, "Ao vivo"); });
  es.onmessage = e => {
    addBytes(e.data.length + 12);
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (buf.push(m)) paintSoon();
  };
  es.onerror = () => {
    live(false, "Sem conexão. Tentando de novo...");
    close();
    clearTimeout(retry);
    retry = setTimeout(open, 5000);
  };
}

function close() { if (es) { es.close(); es = null; } }

let pending = false;
function paintSoon() { if (!pending) { pending = true; requestAnimationFrame(paint); } }
function paint() {
  pending = false;
  const con = $("#con", el);
  if (!con) return;
  const bottom = con.scrollTop + con.clientHeight >= con.scrollHeight - 40;
  con.innerHTML = buf.lines.map(x => "<div>" + (mcToHtml(x.l) || "&nbsp;") + "</div>").join("");
  if (bottom) con.scrollTop = con.scrollHeight;
}

async function send(cmd) {
  cmd = cmd.trim();
  if (!cmd) return;
  try {
    await sapi(ctx.srv.id, "/command", { method: "POST", body: { command: cmd } });
    $("#cmd", el).value = "";
  } catch (e) { toast(e.message, "err"); }
}

function chips() {
  const list = store.get("chips", DEFAULT_CHIPS);
  const box = $("#chips", el);
  const can = (ctx.srv.perms || []).includes("command");
  box.hidden = !can;
  if (!can) return;
  box.innerHTML = list.map((c, i) => `<button class="chip" data-i="${i}">${esc(c.trim())}</button>`).join("") +
    `<button class="chip add" id="addchip" aria-label="Novo atalho">${ic("plus")}Atalho</button>`;
  box.querySelectorAll("[data-i]").forEach(b => {
    const c = list[+b.dataset.i];
    let t = null, long = false;
    b.onpointerdown = () => { long = false; t = setTimeout(async () => {
      long = true;
      if (await confirmBox({ title: "Apagar atalho?", text: c, ok: "Apagar", danger: true })) {
        list.splice(+b.dataset.i, 1); store.set("chips", list); chips();
      }
    }, 600); };
    b.onpointerup = b.onpointerleave = () => clearTimeout(t);
    b.onclick = () => {
      if (long) return;
      if (c.endsWith(" ")) { const inp = $("#cmd", el); inp.value = c; inp.focus(); }
      else send(c);
    };
  });
  $("#addchip", el).onclick = async () => {
    const v = await promptBox({ title: "Novo atalho", label: "Comando (termine com espaço para completar antes de enviar)", ok: "Salvar" });
    if (v && v.trim()) { list.push(v.replace(/^\//, "")); store.set("chips", list); chips(); }
  };
}
