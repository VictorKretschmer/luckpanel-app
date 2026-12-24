// Conversa com o painel. Mesma origem (o app abre https://painel.luckcraft.qd.je/app/),
// entao o cookie de sessao vai junto sozinho.
const TIMEOUT = 20000;       // ate a resposta comecar a chegar
const BODY_TIMEOUT = 180000; // para o corpo terminar de chegar (arquivos grandes em internet lenta)
let onAuthLost = null;
let authLostFired = false;
let sleep = ms => new Promise(r => setTimeout(r, ms));

export function _setSleep(fn) { sleep = fn; }

export function setAuthLost(fn) { onAuthLost = fn; authLostFired = false; }

/** Chamar depois de um login bem-sucedido, para o proximo 401 avisar de novo. */
export function authRestored() { authLostFired = false; }

// --- contador de internet gasta (aproximado: o que o painel manda)
const BYTES_KEY = "lp_bytes";
function today() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function readBytes() {
  let s;
  try { s = JSON.parse(localStorage.getItem(BYTES_KEY)) || {}; } catch { s = {}; }
  const d = today(), m = d.slice(0, d.lastIndexOf("-"));
  if (s.d !== d) { s.d = d; s.today = 0; }
  if (s.m !== m) { s.m = m; s.month = 0; }
  return s;
}
export function addBytes(n) {
  if (!(n > 0)) return;
  const s = readBytes();
  s.today += n; s.month += n;
  localStorage.setItem(BYTES_KEY, JSON.stringify(s));
}
export function bytesUsed() { const s = readBytes(); return { today: s.today || 0, month: s.month || 0 }; }

function fail(message, status) { const e = new Error(message); e.status = status; return e; }

async function once(path, method, headers, body, timeout) {
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let t = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const res = await fetch(path, { method, headers, body, credentials: "same-origin", signal: ctl ? ctl.signal : undefined });
    // a resposta comecou: o limite curto vale so ate aqui; o corpo tem um limite longo
    if (t) { clearTimeout(t); t = setTimeout(() => ctl.abort(), Math.max(timeout, BODY_TIMEOUT)); }
    let text;
    try { text = await res.text(); }
    catch (e) { e.afterHeaders = true; throw e; }
    const len = Number(res.headers.get("content-length")) || text.length;
    addBytes(len + (body && typeof body === "string" ? body.length : 0));
    return { res, text };
  } finally {
    if (t) clearTimeout(t);
  }
}

/**
 * api(path, {method, body, raw, headers, timeout, retry})
 * - GET tenta de novo uma vez depois de 1,5 s se a rede falhar. POST nunca repete
 *   (evita ligar o servidor duas vezes).
 * - Erro: lanca Error com .status (0 = sem conexao) e a mensagem do painel.
 */
export async function api(path, o = {}) {
  const method = o.method || "GET";
  const headers = Object.assign({}, o.headers || {});
  let body;
  if (method !== "GET") headers["X-LP"] = "1";
  if (o.raw !== undefined) body = o.raw;
  else if (o.body !== undefined) { body = JSON.stringify(o.body); headers["Content-Type"] = "application/json"; }
  else if (method !== "GET") { body = "{}"; headers["Content-Type"] = "application/json"; }

  const retry = o.retry !== undefined ? o.retry : method === "GET";
  let r;
  for (let attempt = 0; ; attempt++) {
    try {
      r = await once(path, method, headers, body, o.timeout || TIMEOUT);
      break;
    } catch (e) {
      if (retry && attempt === 0 && !e.afterHeaders) { await sleep(1500); continue; }
      if (method === "GET") throw fail(e.afterHeaders ? "A conexão caiu no meio do download. Tente de novo." : "Sem conexão com o painel", 0);
      const u = fail("A conexão caiu antes da resposta. O painel pode ter feito a ação: confira antes de tentar de novo.", 0);
      u.unsure = true;
      throw u;
    }
  }
  let data;
  try { data = r.text ? JSON.parse(r.text) : null; } catch { data = r.text; }
  if (r.res.status === 401) {
    if (!authLostFired && onAuthLost) { authLostFired = true; onAuthLost(); }
    throw fail((data && data.error) || "Faça login de novo", 401);
  }
  if (!r.res.ok) { const e = fail((data && data.error) || "Erro " + r.res.status, r.res.status); if (data && typeof data === "object") e.data = data; throw e; }
  return data;
}

/** Atalho para as rotas de um servidor: sapi(id, "/status"). */
export function sapi(sid, path, o) { return api("/api/s/" + encodeURIComponent(sid) + path, o); }
