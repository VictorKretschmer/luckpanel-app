// Guarda coisas pequenas no celular (lista de servidores, preferencias).
const P = "lp_";
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(P + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(P + key, JSON.stringify(value)); } catch { /* sem espaco: ignora */ }
  },
  del(key) { try { localStorage.removeItem(P + key); } catch { /* ignora */ } },
};

/** Quantos avisos chegaram depois do ultimo que a pessoa viu. */
export function unreadCount(events, lastSeenId) {
  return (events || []).filter(e => e.id > (lastSeenId || 0)).length;
}
