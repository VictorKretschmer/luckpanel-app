// Inicializacao: Java, arquivo .jar, comando de inicio, comando de parar e variaveis.
import { sapi } from "../lib/api.js";
import { esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast } from "../ui/dom.js";

let el, ctx, alive = false, st = null;

export function mount(root, c) {
  el = root; ctx = c; alive = true;
  el.innerHTML = '<div class="main" id="stm"><div class="spin"></div></div>';
  load();
}
export function unmount() { alive = false; }

async function load() {
  try { st = await sapi(ctx.srv.id, "/startup"); } catch (e) { if (alive) $("#stm", el).innerHTML = `<div class="note warn">${ic("alert")}<span>${esc(e.message)}</span></div>`; return; }
  if (!alive) return;
  const d = st, m = (d.image || "").match(/^ghcr\.io\/pterodactyl\/yolks:java_(\d+)$/), isMc = d.kind === "minecraft";
  const javaSel = m && d.java_versions.includes(m[1]) ? m[1] : "custom";
  const dis = d.can_edit ? "" : " disabled";
  $("#stm", el).innerHTML = `
    ${d.running ? `<div class="note">${ic("info")}<span>Depois de salvar, reinicie o servidor para aplicar.</span></div>` : ""}
    <div class="card">
      <label class="lab" for="sjava">Java</label>
      <select id="sjava"${d.can_image ? "" : " disabled"}>${d.java_versions.map(v => `<option value="${v}">Java ${v}${d.needed_java == v ? " (recomendado)" : ""}</option>`).join("")}<option value="custom">Outra imagem Docker (avançado)</option></select>
      <div class="mu" style="margin-top:6px;font-size:12.5px">${d.needed_java ? "Para a versão atual do servidor, o recomendado é Java " + d.needed_java + "." : ""}${d.can_image ? "" : " Só o admin troca o Java."}</div>
      <div id="simgbox"${javaSel === "custom" ? "" : " hidden"}><label class="lab" for="simg">Imagem Docker</label><input id="simg" autocapitalize="off" spellcheck="false"${d.can_image ? "" : " disabled"}></div>
      ${isMc ? `<label class="lab" for="sjar">Arquivo do servidor (.jar)</label><select id="sjar"${dis}>${[...new Set([d.jar, ...d.jars])].map(j => `<option>${esc(j)}</option>`).join("")}</select>` : ""}
      <label class="lab" for="sstart">Comando de início</label>
      <textarea id="sstart" rows="4" class="mono" autocapitalize="off" spellcheck="false"${dis}></textarea>
      ${isMc && d.can_edit ? `<button class="linkbtn" id="sdef" type="button" style="margin:4px 0 0;padding:6px 0">Voltar ao comando padrão</button>` : ""}
      <label class="lab" for="sstop">Comando para parar</label>
      <input id="sstop" class="mono" autocapitalize="off" spellcheck="false"${dis}>
      <label class="lab" for="senv">Variáveis (uma por linha, NOME=valor)</label>
      <textarea id="senv" rows="4" class="mono" autocapitalize="off" spellcheck="false"${dis}></textarea>
    </div>
    ${d.can_edit ? `<button class="b pr full" id="ssave">${ic("save")}Salvar</button>` : ""}`;
  $("#sjava", el).value = javaSel;
  $("#simg", el).value = d.image;
  if (isMc) $("#sjar", el).value = d.jar;
  $("#sstart", el).value = d.startup;
  $("#sstop", el).value = d.stop;
  $("#senv", el).value = Object.entries(d.env).filter(([k]) => k !== "SERVER_JARFILE").map(([k, v]) => k + "=" + v).join("\n");
  $("#sjava", el).onchange = e => {
    const v = e.target.value;
    $("#simgbox", el).hidden = v !== "custom";
    if (v !== "custom") $("#simg", el).value = d.java_image.replace("%s", v);
  };
  const def = $("#sdef", el);
  if (def) def.onclick = () => { $("#sstart", el).value = d.default_startup; };
  const save = $("#ssave", el);
  if (save) save.onclick = doSave;
}

async function doSave() {
  const env = {};
  for (const line of $("#senv", el).value.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    const i = t.indexOf("=");
    if (i < 1) { toast("Linha inválida nas variáveis: " + t, "err"); return; }
    env[t.slice(0, i).trim()] = t.slice(i + 1);
  }
  const body = { image: $("#simg", el).value.trim(), startup: $("#sstart", el).value.trim(), stop: $("#sstop", el).value.trim(), env };
  if (st.kind === "minecraft") body.jar = $("#sjar", el).value;
  try { const r = await sapi(ctx.srv.id, "/startup/save", { method: "POST", body }); toast(r.restart_needed ? "Salvo! Reinicie o servidor para aplicar." : "Salvo!", "ok"); load(); }
  catch (e) { toast(e.message, "err"); }
}
