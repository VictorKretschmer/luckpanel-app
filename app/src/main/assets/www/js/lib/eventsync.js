// Busca avisos novos no painel (so os que chegaram depois do ultimo guardado) e avisa a aba.
import { api } from "./api.js";
import { store, unreadCount } from "./store.js";

const KEEP = 200;
let listener = null, busy = null;

export function cached() { return store.get("events", []); }
export function lastSeen() { return store.get("ev_seen", 0); }
export function onUnread(fn) { listener = fn; fn(unreadCount(cached(), lastSeen())); }
export function markSeen() {
  const evs = cached();
  if (evs.length) store.set("ev_seen", Math.max(...evs.map(e => e.id)));
  if (listener) listener(0);
}

export function syncEvents() {
  if (busy) return busy;
  busy = (async () => {
    const evs = cached();
    const since = evs.length ? Math.max(...evs.map(e => e.id)) : 0;
    try {
      const d = await api("/api/events?since=" + since + "&limit=" + KEEP);
      let all = evs;
      // o painel reinicia a contagem se for reinstalado: se o ultimo id voltou, recomeça
      if (d.last < since) all = [];
      const ids = new Set(all.map(e => e.id));
      all = all.concat((d.events || []).filter(e => !ids.has(e.id))).slice(-KEEP);
      store.set("events", all);
      if (d.last < since) store.set("ev_seen", 0);
      if (listener) listener(unreadCount(all, lastSeen()));
      return all;
    } finally { busy = null; }
  })();
  return busy;
}
