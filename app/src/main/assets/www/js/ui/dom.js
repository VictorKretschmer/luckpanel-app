// Pecas de tela reaproveitadas: avisos (toast), folha de opcoes, caixas de confirmacao.
import { ic } from "./icons.js";
import { esc } from "../lib/fmt.js";

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// Pilha do botao voltar: camadas abertas fecham primeiro.
const backStack = [];
export function pushBack(fn) { backStack.push(fn); return () => { const i = backStack.indexOf(fn); if (i >= 0) backStack.splice(i, 1); }; }
export function popBack() { const fn = backStack.pop(); if (fn) { fn(); return true; } return false; }

export function toast(msg, type) {
  const t = document.createElement("div");
  t.className = "toast" + (type ? " " + type : "");
  t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), type === "err" ? 4500 : 2600);
}

function layer(html, onClose) {
  const wrap = document.createElement("div");
  wrap.innerHTML = '<div class="dim"></div>' + html;
  $("#layer").appendChild(wrap);
  let closed = false;
  const unBack = pushBack(() => close());
  function close(v) {
    if (closed) return;
    closed = true; unBack(); wrap.remove();
    if (onClose) onClose(v);
  }
  $(".dim", wrap).onclick = () => close();
  return { el: wrap, close };
}

/** sheet({title, items:[{icon,label,danger,onClick}]}) */
export function sheet({ title, items }) {
  const html = '<div class="sheet"><div class="h"></div>' + (title ? '<div class="st">' + esc(title) + "</div>" : "") +
    items.map((it, i) => '<button class="it' + (it.danger ? " danger" : "") + '" data-i="' + i + '">' + ic(it.icon || "chevron") + "<span>" + esc(it.label) + "</span></button>").join("") + "</div>";
  const L = layer(html);
  L.el.querySelectorAll(".it").forEach(b => { b.onclick = () => { L.close(); const it = items[+b.dataset.i]; if (it.onClick) it.onClick(); }; });
  return L.close;
}

/** openSheet(title, html) -> {el, close}: folha de baixo com conteudo livre. */
export function openSheet(title, html, onClose) {
  const L = layer('<div class="sheet"><div class="h"></div>' + (title ? '<div class="st">' + esc(title) + "</div>" : "") + html + "</div>", onClose);
  return L;
}

/** confirmBox({title, text, ok, danger, check}) -> Promise<bool>; com `check`, resolve {checked} ou false. */
export function confirmBox({ title, text, ok, danger, check, checked }) {
  return new Promise(res => {
    const L = layer('<div class="box"><h3>' + esc(title) + "</h3>" + (text ? "<p>" + esc(text) + "</p>" : "") +
      (check ? '<label class="row chk"><input type="checkbox"' + (checked ? " checked" : "") + "><span>" + esc(check) + "</span></label>" : "") +
      '<div class="btns"><button class="b" data-a="0">Cancelar</button><button class="b ' + (danger ? "r" : "pr") + '" data-a="1">' + esc(ok || "Confirmar") + "</button></div></div>", v => res(check ? (v ? { checked: v.checked } : false) : !!v));
    const cb = L.el.querySelector(".chk input");
    L.el.querySelectorAll("[data-a]").forEach(b => { b.onclick = () => L.close(b.dataset.a === "1" ? (cb ? { checked: cb.checked } : true) : false); });
  });
}

/** promptBox({title, label, value, ok, type}) -> Promise<string|null> */
export function promptBox({ title, label, value, ok, type }) {
  return new Promise(res => {
    const L = layer('<div class="box"><h3>' + esc(title) + "</h3>" + (label ? '<label class="lab">' + esc(label) + "</label>" : "") +
      '<input type="' + (type || "text") + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<div class="btns"><button class="b" data-a="0">Cancelar</button><button class="b pr" data-a="1">' + esc(ok || "OK") + "</button></div></div>", v => res(v === undefined ? null : v));
    const inp = $("input", L.el);
    inp.value = value || "";
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
    inp.onkeydown = e => { if (e.key === "Enter") L.close(inp.value); };
    L.el.querySelectorAll("[data-a]").forEach(b => { b.onclick = () => L.close(b.dataset.a === "1" ? inp.value : undefined); });
  });
}

export function loading(el) { el.innerHTML = '<div class="spin"></div>'; }
