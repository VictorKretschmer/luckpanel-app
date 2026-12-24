import { test } from "node:test";
import assert from "node:assert/strict";
import { unreadCount } from "../../app/src/main/assets/www/js/lib/store.js";
import { eventText } from "../../app/src/main/assets/www/js/lib/events.js";

test("unreadCount conta so os avisos depois do ultimo visto", () => {
  const evs = [{ id: 3 }, { id: 4 }, { id: 7 }];
  assert.equal(unreadCount(evs, 4), 1);
  assert.equal(unreadCount(evs, 0), 3);
  assert.equal(unreadCount([], 9), 0);
});

test("eventText em portugues por tipo", () => {
  assert.equal(eventText({ kind: "crash_restart", server: "Survival Luck", text: "Caiu (codigo 1) e foi religado sozinho" }), "Survival Luck caiu e foi religado sozinho");
  assert.equal(eventText({ kind: "crash_restart", server: "Survival Luck", text: "Caiu varias vezes seguidas e ficou desligado" }), "Survival Luck caiu várias vezes seguidas e ficou desligado");
  assert.equal(eventText({ kind: "backup_ok", server: "GdCraft", text: "Backup criado" }), "Backup do GdCraft criado");
  assert.equal(eventText({ kind: "login_burst", text: "x", geo: "Berlin, Alemanha" }), "5 senhas erradas seguidas de Berlin, Alemanha");
  assert.equal(eventText({ kind: "disk_high", text: "O disco da VPS esta 93% cheio" }), "O disco da VPS está 93% cheio");
});
