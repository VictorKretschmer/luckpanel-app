// Ponte com o Android (window.LuckApp). Fora do app (no navegador de teste) usa respostas padrao.
const B = window.LuckApp;
let seq = 0;
const wait = {};
const listeners = {};

if (B) {
  B.onmessage = e => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m.event) { (listeners[m.event] || []).forEach(f => f(m)); return; }
    const w = wait[m.id];
    if (!w) return;
    delete wait[m.id];
    if (m.ok) w.ok(m.value); else w.no(new Error(m.error));
  };
}

export const native = {
  available: !!B,
  call(cmd, args) {
    if (!B) return Promise.reject(new Error("Disponível só no app"));
    return new Promise((ok, no) => {
      const id = ++seq;
      wait[id] = { ok, no };
      B.postMessage(JSON.stringify({ id, cmd, args: args || {} }));
    });
  },
  on(event, fn) { (listeners[event] = listeners[event] || []).push(fn); },
};

export async function network() {
  if (!B) return navigator.onLine === false ? "none" : "wifi";
  try { return await native.call("network"); } catch { return "wifi"; }
}

export function secure(on) { if (B) native.call("secure", { on }).catch(() => {}); }

export function copyText(text) {
  if (B) return native.call("copy", { text });
  return navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("Sem área de transferência"));
}

export function openLink(url) {
  if (B) native.call("open", { url }).catch(() => {});
  else window.open(url, "_blank", "noopener");
}
