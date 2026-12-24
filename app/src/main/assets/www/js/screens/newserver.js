// Criar servidor (so admin): tipo, versao, memoria, disco e porta.
import { api } from "../lib/api.js";
import { store } from "../lib/store.js";
import { esc } from "../lib/fmt.js";
import { router } from "../app.js";
import { ic } from "../ui/icons.js";
import { $, toast } from "../ui/dom.js";

const TYPES = [["paper", "Paper", "aceita plugins"], ["purpur", "Purpur", "aceita plugins, mais opções"], ["fabric", "Fabric", "mods"], ["vanilla", "Vanilla", "oficial"], ["custom", "Outro", "imagem Docker própria"]];
let el, type = "paper";

export function mount(root) {
  el = root; type = "paper";
  el.innerHTML = `
  <div class="top"><button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button><div class="ti"><span>Novo servidor</span></div></div>
  <div class="main">
    <div class="card">
      <label class="lab" for="nn">Nome</label><input id="nn" autocomplete="off" placeholder="Ex.: Survival 2">
      <div class="lab">Tipo</div>
      <div class="types" id="nt">${TYPES.map(([v, n, d]) => `<button type="button" data-t="${v}"><b>${n}</b><span class="mu">${d}</span></button>`).join("")}</div>
      <div id="nmc"><label class="lab" for="nv">Versão do Minecraft</label><select id="nv"><option>carregando...</option></select></div>
      <div id="ncu" hidden>
        <label class="lab" for="ni">Imagem Docker</label><input id="ni" autocapitalize="off" spellcheck="false" placeholder="ghcr.io/pterodactyl/yolks:java_21">
        <label class="lab" for="ns">Comando de início</label><textarea id="ns" rows="3" class="mono" autocapitalize="off" spellcheck="false"></textarea>
        <label class="lab" for="nst">Comando para parar</label><input id="nst" class="mono" autocapitalize="off" value="stop">
        <label class="row chk"><input type="checkbox" id="nim" checked><span>É um servidor de Minecraft</span></label>
      </div>
      <div class="row" style="gap:10px"><div class="grow"><label class="lab" for="nm">Memória (MB)</label><input id="nm" type="number" min="128" step="256" value="4096"></div>
        <div class="grow"><label class="lab" for="nd">Disco (MB)</label><input id="nd" type="number" min="0" step="1024" value="10240"></div></div>
      <label class="lab" for="np">Porta</label><input id="np" inputmode="numeric">
      <div class="mu" id="nph" style="font-size:12px;margin-top:4px"></div>
    </div>
    <button class="b pr full" id="ngo">${ic("plus")}Criar servidor</button>
  </div>`;
  $("#back", el).onclick = () => router.back();
  $("#nt", el).onclick = e => { const b = e.target.closest("[data-t]"); if (b) setType(b.dataset.t); };
  $("#ngo", el).onclick = create;
  api("/api/new_info").then(d => {
    $("#np", el).value = d.port;
    $("#nph", el).textContent = "Portas já usadas: " + (d.used_ports.join(", ") || "nenhuma") + ". As portas 25565 a 25575 já estão liberadas na Oracle; outras podem precisar ser liberadas lá.";
  }).catch(e => toast(e.message, "err"));
  setType("paper");
}
export function unmount() {}

async function setType(t) {
  type = t;
  el.querySelectorAll("#nt [data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  $("#nmc", el).hidden = t === "custom";
  $("#ncu", el).hidden = t !== "custom";
  if (t === "custom") return;
  const sel = $("#nv", el);
  sel.innerHTML = "<option>carregando...</option>";
  try { const d = await api("/api/versions?kind=" + t); if (type === t) sel.innerHTML = d.versions.map(v => `<option>${esc(v)}</option>`).join(""); }
  catch (e) { sel.innerHTML = "<option>erro ao carregar</option>"; toast(e.message, "err"); }
}

async function create() {
  const body = { name: $("#nn", el).value.trim(), type, version: $("#nv", el).value, memory: +$("#nm", el).value, disk: +$("#nd", el).value, ports: [$("#np", el).value] };
  if (type === "custom") Object.assign(body, { image: $("#ni", el).value.trim(), startup: $("#ns", el).value.trim(), stop: $("#nst", el).value.trim(), is_minecraft: $("#nim", el).checked });
  if (!body.name) { toast("Dê um nome para o servidor", "err"); return; }
  const b = $("#ngo", el);
  b.disabled = true;
  try {
    const r = await api("/api/servers/create", { method: "POST", body, timeout: 60000 });
    toast("Criando o servidor... acompanhe no console.", "ok");
    store.del("overview");
    router.replace("server", { id: r.id, name: body.name });
  } catch (e) {
    toast(e.message, "err");
    if (e.unsure) { store.del("overview"); router.reset("home", { tab: "servers" }); return; }   // confere na lista antes de criar de novo
    b.disabled = false;
  }
}
