// Sobre o app: versao, verificar atualizacao, codigo no GitHub.
import { native, openLink } from "../lib/native.js";
import { startUpdate } from "../lib/update.js";
import { fmtBytes, esc } from "../lib/fmt.js";
import { router } from "../app.js";
import { ic } from "../ui/icons.js";
import { $ } from "../ui/dom.js";

let el, last = null;

export function mount(root) {
  el = root;
  el.innerHTML = `
  <div class="top"><button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button><div class="ti"><span>Sobre o app</span></div></div>
  <div class="main">
    <div class="card" style="text-align:center">
      <img src="logo.png" alt="" style="width:72px;height:72px;border-radius:18px">
      <svg class="wm" viewBox="-2 -2 590 104" style="height:24px;display:block;margin:10px auto 4px" role="img" aria-label="LuckPanel"><use href="#lpwm"/></svg>
      <div class="mu" id="ver">${native.available ? "Versão ?" : "Versão de teste (navegador)"}</div>
    </div>
    <div class="card">
      <div class="nm">Atualização</div>
      <div class="mu" id="upd" style="margin-top:6px">${native.available ? "" : "Disponível só no app instalado."}</div>
      <div class="btns"><button class="b" id="check"${native.available ? "" : " disabled"}>${ic("search")}Verificar atualização</button><button class="b pr" id="go" hidden>${ic("download")}Atualizar</button></div>
    </div>
    <div class="card menu"><button class="mi" id="gh">${ic("code")}<div class="grow"><div>Código do app no GitHub</div><div class="mu">Público. Sem login no painel, ninguém controla nada.</div></div>${ic("external")}</button></div>
  </div>`;
  $("#back", el).onclick = () => router.back();
  $("#gh", el).onclick = () => openLink("https://github.com/VictorKretschmer/luckpanel-app");
  $("#check", el).onclick = () => check(true);
  $("#go", el).onclick = () => { if (!last) return; $("#go", el).disabled = true; $("#upd", el).textContent = "Baixando a atualização. Quando terminar, o instalador abre sozinho."; startUpdate(last); };
  if (native.available) {
    native.call("info").then(i => { $("#ver", el).textContent = "Versão " + i.version; }).catch(() => {});
    check(false);
  }
}
export function unmount() {}

async function check(force) {
  const u = $("#upd", el);
  u.textContent = "Verificando...";
  try {
    const r = await native.call("checkUpdate", { force });
    if (r.error) { u.textContent = r.error; return; }
    if (r.available) { last = r; u.innerHTML = `<b>Nova versão ${esc(r.tag)}</b> (${fmtBytes(r.size)})` + (r.notes ? `<div style="white-space:pre-wrap;margin-top:6px">${esc(r.notes)}</div>` : ""); $("#go", el).hidden = false; }
    else u.textContent = "O app está na versão mais nova.";
  } catch (e) { u.textContent = e.message; }
}
