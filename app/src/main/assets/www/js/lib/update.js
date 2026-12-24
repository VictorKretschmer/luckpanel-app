// Aviso de versao nova do app (so dentro do app; no navegador de teste nao faz nada).
import { native, network } from "./native.js";
import { fmtBytes, esc } from "./fmt.js";
import { confirmBox, toast } from "../ui/dom.js";
import { ic } from "../ui/icons.js";

let shown = false;

export async function startUpdate(r) {
  if ((await network()) === "cellular" &&
      !(await confirmBox({ title: "Atualizar pelo 4G?", text: "A versão " + r.tag + " tem " + fmtBytes(r.size) + ".", ok: "Baixar" }))) return;
  try { await native.call("startUpdate"); toast("Baixando a atualização...", "ok"); }
  catch (e) { toast(e.message, "err"); }
}

export async function updateBanner() {
  if (!native.available || shown) return;
  let r;
  try { r = await native.call("checkUpdate", { force: false }); } catch { return; }
  if (!r || !r.available) return;
  shown = true;
  const b = document.createElement("div");
  b.className = "upbar";
  b.innerHTML = `${ic("download")}<div class="grow"><b>Nova versão ${esc(r.tag)}</b><div class="mu">${fmtBytes(r.size)}${r.notes ? " · " + esc(r.notes.split("\n")[0]) : ""}</div></div>
    <button class="b pr" data-a="go">Atualizar</button><button class="ib sm" data-a="x" aria-label="Agora não">${ic("x")}</button>`;
  document.body.appendChild(b);
  b.querySelector('[data-a="x"]').onclick = () => b.remove();
  b.querySelector('[data-a="go"]').onclick = () => { b.remove(); startUpdate(r); };
}

native.on("update", m => { if (m.msg) toast(m.msg, m.state === "error" ? "err" : undefined); });
