// Recursos do servidor (so admin): nome, endereco, memoria, disco, CPU, portas e apagar o servidor.
import { sapi, api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { esc } from "../lib/fmt.js";
import { router } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, toast, openSheet } from "../ui/dom.js";

let el, ctx, alive = false;
const S = (p, o) => sapi(ctx.srv.id, p, o);

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = '<div class="main" id="rs"><div class="spin"></div></div>';
  load();
}
export function unmount() { alive = false; }

async function load() {
  let d;
  try { d = await S("/settings"); } catch (e) { if (alive) $("#rs", el).innerHTML = `<div class="note warn">${ic("alert")}<span>${esc(e.message)}</span></div>`; return; }
  if (!alive) return;
  const a = d.is_admin ? "" : " disabled", e = d.can_edit ? "" : " disabled";
  $("#rs", el).innerHTML = `
    ${d.running ? `<div class="note">${ic("info")}<span>Memória, CPU e portas valem depois de reiniciar o servidor.</span></div>` : ""}
    <div class="card">
      <label class="lab" for="rn">Nome</label><input id="rn" value="${esc(d.name)}"${e}>
      <label class="lab" for="ra">Endereço mostrado aos jogadores</label><input id="ra" autocapitalize="off" value="${esc(d.address || "")}"${a}>
      <div class="row" style="gap:10px"><div class="grow"><label class="lab" for="rm">Memória (MB)</label><input id="rm" type="number" min="128" step="256" value="${d.memory}"${a}></div>
        <div class="grow"><label class="lab" for="rc">CPU (%)</label><input id="rc" type="number" min="0" step="50" value="${d.cpu}"${a}></div></div>
      <div class="mu" style="font-size:12px;margin-top:4px">A memória é só o limite: o servidor usa o que precisar até ele. CPU 0 = sem limite; 100 = 1 núcleo.</div>
      <label class="lab" for="rd">Disco (MB, 0 = sem limite)</label><input id="rd" type="number" min="0" step="1024" value="${d.disk}"${a}>
      <label class="lab" for="rp">Portas (separadas por vírgula)</label><input id="rp" inputmode="numeric" value="${esc(d.ports.join(", "))}"${a}>
      <label class="row chk"><input type="checkbox" id="rcr"${d.crash_restart ? " checked" : ""}${e}><span>Religar sozinho se cair</span></label>
      <div class="mu mono" style="font-size:11.5px;margin-top:10px;word-break:break-all">Pasta: ${esc(d.root)}</div>
    </div>
    ${d.can_edit ? `<button class="b pr full" id="rsave">${ic("save")}Salvar</button>` : ""}
    ${d.is_admin ? `<div class="card danger" style="margin-top:14px"><div class="nm">Apagar servidor</div><div class="mu" style="margin:4px 0 10px">Apaga o servidor e todos os arquivos. Não tem volta.</div>
      <button class="b r full" id="rdel">${ic("trash")}Apagar este servidor</button></div>` : ""}`;
  const sv = $("#rsave", el);
  if (sv) sv.onclick = async () => {
    try {
      const cur = await S("/settings");
      const r = await S("/settings/save", { method: "POST", body: Object.assign(cur, { name: $("#rn", el).value, address: $("#ra", el).value, memory: +$("#rm", el).value, disk: +$("#rd", el).value, ports: $("#rp", el).value, cpu: +$("#rc", el).value, crash_restart: $("#rcr", el).checked }) });
      toast(r.restart_needed ? "Salvo! Reinicie para aplicar memória/portas." : "Salvo!", "ok");
      store.del("overview");
      load();
    } catch (err) { toast(err.message, "err"); }
  };
  const del = $("#rdel", el);
  if (del) del.onclick = () => askDelete(d.name);
}

function askDelete(name) {
  const s = openSheet("Apagar " + name + "?", `
    <div class="mu">Isso apaga o servidor e <b>todos os arquivos</b>. Não tem volta.<br>Para confirmar, digite o nome do servidor: <b>${esc(name)}</b></div>
    <input id="dn" autocomplete="off" autocapitalize="off" style="margin-top:10px">
    <label class="row chk"><input type="checkbox" id="db"><span>Apagar também os backups</span></label>
    <div class="btns"><button class="b" id="dc">Cancelar</button><button class="b r" id="dok" disabled>Apagar para sempre</button></div>`);
  const inp = $("#dn", s.el), ok = $("#dok", s.el);
  inp.oninput = () => { ok.disabled = inp.value.trim() !== name; };
  $("#dc", s.el).onclick = () => s.close();
  ok.onclick = async () => {
    ok.disabled = true;
    try { await S("/delete", { method: "POST", body: { confirm: inp.value.trim(), backups: $("#db", s.el).checked } }); s.close(); toast("Servidor apagado", "ok"); store.del("overview"); router.reset("home", { tab: "servers" }); }
    catch (err) { ok.disabled = false; toast(err.message, "err"); }
  };
}
