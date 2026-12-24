import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const mem = {};
globalThis.localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; },
};

const { api, setAuthLost, bytesUsed, _setSleep } = await import("../../app/src/main/assets/www/js/lib/api.js");
_setSleep(() => Promise.resolve());

function respond(status, body) {
  const text = JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null }, text: async () => text };
}

let calls;
beforeEach(() => { calls = []; for (const k in mem) delete mem[k]; });

test("GET retried once after network error", async () => {
  let n = 0;
  globalThis.fetch = async (url, o) => { calls.push(o); if (++n === 1) throw new TypeError("rede"); return respond(200, { a: 1 }); };
  assert.deepEqual(await api("/api/overview"), { a: 1 });
  assert.equal(calls.length, 2);
});

test("POST is not retried on network error", async () => {
  globalThis.fetch = async (url, o) => { calls.push(o); throw new TypeError("rede"); };
  await assert.rejects(api("/api/s/x/power", { method: "POST", body: { action: "stop" } }));
  assert.equal(calls.length, 1);
});

test("401 calls onAuthLost once", async () => {
  let lost = 0;
  setAuthLost(() => lost++);
  globalThis.fetch = async () => respond(401, { error: "login" });
  await assert.rejects(api("/api/overview"), e => e.status === 401);
  await assert.rejects(api("/api/me"), e => e.status === 401);
  assert.equal(lost, 1);
});

test("sends X-LP: 1 on POST", async () => {
  globalThis.fetch = async (url, o) => { calls.push(o); return respond(200, { ok: true }); };
  await api("/api/s/x/command", { method: "POST", body: { command: "list" } });
  assert.equal(calls[0].headers["X-LP"], "1");
  assert.equal(calls[0].body, JSON.stringify({ command: "list" }));
});

test("counts response bytes into bytesUsed().today", async () => {
  globalThis.fetch = async () => respond(200, { texto: "x".repeat(100) });
  const before = bytesUsed().today;
  await api("/api/overview");
  assert.ok(bytesUsed().today - before >= 100);
});

test("error message from the panel is kept", async () => {
  globalThis.fetch = async () => respond(409, { error: "Espere a tarefa terminar" });
  await assert.rejects(api("/api/x", { method: "POST" }), e => e.status === 409 && e.message === "Espere a tarefa terminar");
});

test("erro do painel traz os dados junto (ex.: plugin incompativel)", async () => {
  globalThis.fetch = async () => respond(409, { error: "Sem versao para 1.21", incompatible: true });
  await assert.rejects(api("/api/s/x/plugins/install", { method: "POST", body: {} }), e => e.status === 409 && e.data && e.data.incompatible === true);
});

test("acao (POST) que perde a conexao avisa que o painel pode ter feito a acao", async () => {
  globalThis.fetch = async () => { throw new TypeError("rede"); };
  await assert.rejects(api("/api/s/x/power", { method: "POST", body: { action: "restart" } }),
    e => e.status === 0 && e.unsure === true && /pode ter feito/.test(e.message));
});

// resposta cujo corpo chega devagar e para de chegar se o pedido for cancelado
function slowBody(o, ms, body) {
  return { ok: true, status: 200, headers: { get: () => null }, text: () => new Promise((res, rej) => {
    const t = setTimeout(() => res(JSON.stringify(body)), ms);
    if (o.signal) o.signal.addEventListener("abort", () => { clearTimeout(t); rej(new Error("abortado")); });
  }) };
}

test("arquivo grande em internet lenta: o tempo limite vale so ate a resposta comecar", async () => {
  globalThis.fetch = async (url, o) => { calls.push(o); return slowBody(o, 80, { a: 1 }); };
  assert.deepEqual(await api("/api/s/x/files/read?path=log", { timeout: 30 }), { a: 1 });
  assert.equal(calls.length, 1);
});

test("leitura que cai no meio do download nao e baixada de novo sozinha", async () => {
  globalThis.fetch = async (url, o) => { calls.push(o); return { ok: true, status: 200, headers: { get: () => null }, text: async () => { throw new TypeError("caiu"); } }; };
  await assert.rejects(api("/api/s/x/files/read?path=log"));
  assert.equal(calls.length, 1);
});
