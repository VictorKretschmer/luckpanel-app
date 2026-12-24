// Economia de internet: quanto o app gastou e o que fica desligado para gastar menos.
import { bytesUsed } from "../lib/api.js";
import { store } from "../lib/store.js";
import { fmtBytes } from "../lib/fmt.js";
import { router, bgStart } from "../app.js";
import { ic } from "../ui/icons.js";
import { $ } from "../ui/dom.js";

const POLL = [["auto", "Automático (30 s no Wi-Fi, 60 s no 4G)"], ["15", "A cada 15 segundos"], ["30", "A cada 30 segundos"], ["60", "A cada 1 minuto"], ["manual", "Só quando eu tocar em atualizar"]];
const TOGGLES = [
  ["con_short", true, "Console curto", "Mostra só as últimas 100 linhas (desligado: 300)"],
  ["icons", false, "Ícones de plugins e fotos de perfil", "Baixa imagens da internet"],
  ["music", false, "Trilha do Minecraft", "Toca pelo YouTube na aba Mais. Gasta bastante internet"],
  ["bg_off", false, "Sem imagens de fundo", "As imagens vêm dentro do app; desligar só economiza bateria"],
];
const ECO = { eco: true, poll: "60", con_short: true, icons: false, music: false };

export function mount(el) {
  const b = bytesUsed();
  el.innerHTML = `
  <div class="top"><button class="ib" id="back" aria-label="Voltar">${ic("arrow-left")}</button><div class="ti"><span>Economia de internet</span></div></div>
  <div class="main">
    <div class="stats">
      <div class="stat">${ic("activity")}<div class="k">Hoje</div><div class="v">${fmtBytes(b.today)}</div></div>
      <div class="stat">${ic("clock")}<div class="k">Este mês</div><div class="v">${fmtBytes(b.month)}</div></div>
    </div>
    <div class="card">
      <label class="tg"><div class="grow"><div class="nm">Economia máxima</div><div class="mu">Atualiza a cada 1 minuto, console curto, sem imagens da internet e sem música</div></div><input type="checkbox" data-k="eco"><i></i></label>
    </div>
    <div class="card">
      <label class="lab" for="poll">Atualizar status dos servidores</label>
      <select id="poll">${POLL.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
      ${TOGGLES.map(([k, , t, s]) => `<label class="tg"><div class="grow"><div>${t}</div><div class="mu">${s}</div></div><input type="checkbox" data-k="${k}"><i></i></label>`).join("")}
    </div>
    <div class="mu foot">O contador soma o que o app recebe e envia ao painel. A atualização do app não entra na conta.</div>
  </div>`;
  $("#back", el).onclick = () => router.back();
  const sync = () => {
    $("#poll", el).value = store.get("poll", "auto");
    el.querySelectorAll("[data-k]").forEach(c => {
      const def = c.dataset.k === "eco" ? false : TOGGLES.find(t => t[0] === c.dataset.k)[1];
      c.checked = store.get(c.dataset.k, def);
    });
  };
  sync();
  $("#poll", el).onchange = e => { store.set("poll", e.target.value); store.set("eco", false); sync(); };
  el.querySelectorAll("[data-k]").forEach(c => {
    c.onchange = () => {
      if (c.dataset.k === "eco") { if (c.checked) Object.entries(ECO).forEach(([k, v]) => store.set(k, v)); else store.set("eco", false); }
      else { store.set(c.dataset.k, c.checked); store.set("eco", false); if (c.dataset.k === "bg_off") bgStart(); }
      sync();
    };
  });
}
export function unmount() {}
