// Avisos: o que aconteceu enquanto o app estava fechado (servidor caiu, backups, senhas erradas...).
import { cached, lastSeen, markSeen, syncEvents } from "../lib/eventsync.js";
import { eventText, EV_ICON, EV_BAD } from "../lib/events.js";
import { esc } from "../lib/fmt.js";
import { ic } from "../ui/icons.js";
import { $, toast } from "../ui/dom.js";

let el, alive = false, seenAtOpen = 0;

export function mount(root) {
  el = root; alive = true;
  seenAtOpen = lastSeen();
  el.innerHTML = `<div class="top"><div class="ti"><span>Avisos</span></div>
    <button class="ib" id="aref" aria-label="Atualizar">${ic("refresh")}</button></div>
    <div class="main" id="alist"></div>`;
  $("#aref", el).onclick = () => refresh(true);
  render(cached());
  refresh(false);
}
export function unmount() { alive = false; markSeen(); }

async function refresh(manual) {
  const b = $("#aref", el);
  b.disabled = true;
  try { const all = await syncEvents(); if (alive) render(all); }
  catch (e) { if (manual || !cached().length) toast(e.message, "err"); }
  finally { b.disabled = false; if (alive) markSeen(); }
}

function dayLabel(ts) {
  const d = new Date(ts * 1000), now = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (same(d, now)) return "Hoje";
  if (same(d, y)) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
}

function render(evs) {
  const list = $("#alist", el);
  if (!list) return;
  if (!evs.length) { list.innerHTML = `<div class="empty">${ic("bell")}<div>Nenhum aviso ainda.<br>Aqui aparece quando um servidor cair, um backup terminar ou alguém errar a senha muitas vezes.</div></div>`; return; }
  let h = "", day = "";
  for (const e of evs.slice().reverse()) {
    const dl = dayLabel(e.ts);
    if (dl !== day) { if (day) h += "</div>"; day = dl; h += `<div class="mu dayh">${esc(dl)}</div><div class="card evs">`; }
    const t = new Date(e.ts * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    h += `<div class="ev${e.id > seenAtOpen ? " new" : ""}${EV_BAD.has(e.kind) ? " bad" : ""}">${ic(EV_ICON[e.kind] || "info")}
      <div class="grow">${esc(eventText(e))}${e.ip ? `<div class="mu mono">${esc(e.ip)}</div>` : ""}</div><span class="mu">${t}</span></div>`;
  }
  list.innerHTML = h + "</div>";
}
