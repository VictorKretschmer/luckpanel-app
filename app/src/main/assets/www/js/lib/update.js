// Aviso de versao nova do app (so dentro do app; no navegador de teste nao faz nada).
import { native, network } from "./native.js";
import { fmtBytes, esc } from "./fmt.js";
import { confirmBox, toast } from "../ui/dom.js";
import { ic } from "../ui/icons.js";

let shown = false, busy = false, waiting = null;

/** Baixa e instala a versao r. Nao baixa duas vezes; na primeira vez explica a permissao do Android. */
export async function startUpdate(r, askedData) {
  if (busy) { toast("A atualização já está baixando...", "ok"); return; }
  if (!askedData && (await network()) === "cellular" &&
      !(await confirmBox({ title: "Atualizar pelo 4G?", text: "A versão " + r.tag + " tem " + fmtBytes(r.size) + ".", ok: "Baixar" }))) return;
  let can = true;
  try { can = await native.call("canInstall"); } catch { /* versao antiga do app: segue */ }
  if (!can) { askPermission(r); return; }
  busy = true;
  try { await native.call("startUpdate"); }
  catch (e) { busy = false; toast(e.message, "err"); }
}

async function askPermission(r) {
  const ok = await confirmBox({
    title: "Permitir atualizações",
    text: "Só na primeira vez: o Android vai abrir uma tela para o LuckPanel poder instalar as próprias atualizações.\n\nLigue a chave \"Permitir desta fonte\" e volte para o app. A atualização continua sozinha.",
    ok: "Abrir configuração",
  });
  if (!ok) { banner(r); return; }
  waiting = r;
  try { await native.call("installSettings"); } catch (e) { waiting = null; toast(e.message, "err"); }
}

// Voltou da tela do Android: se permitiu, continua a atualizacao; se nao, mostra o aviso de novo.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !waiting) return;
  const r = waiting;
  waiting = null;
  let can = false;
  try { can = await native.call("canInstall"); } catch { /* sem ponte */ }
  if (can) startUpdate(r, true);
  else { toast("Sem essa permissão o app não consegue se atualizar.", "err"); banner(r); }
});

function banner(r) {
  document.querySelectorAll(".upbar").forEach(x => x.remove());
  const b = document.createElement("div");
  b.className = "upbar";
  b.innerHTML = `${ic("download")}<div class="grow"><b>Nova versão ${esc(r.tag)}</b><div class="mu">${fmtBytes(r.size)}${r.notes ? " · " + esc(r.notes.split("\n")[0]) : ""}</div></div>
    <button class="b pr" data-a="go">Atualizar</button><button class="ib sm" data-a="x" aria-label="Agora não">${ic("x")}</button>`;
  document.body.appendChild(b);
  b.querySelector('[data-a="x"]').onclick = () => b.remove();
  b.querySelector('[data-a="go"]').onclick = () => { b.remove(); startUpdate(r); };
}

export async function updateBanner() {
  if (!native.available || shown) return;
  let r;
  try { r = await native.call("checkUpdate", { force: false }); } catch { return; }
  if (!r || !r.available) return;
  shown = true;
  banner(r);
}

native.on("update", m => {
  if (m.state === "error" || m.state === "installing") busy = false;
  if (m.state === "permission") { busy = false; return; }
  if (m.msg) toast(m.msg, m.state === "error" ? "err" : "ok");
});
