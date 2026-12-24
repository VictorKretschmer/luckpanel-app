// Botoes de ligar/desligar/reiniciar, iguais em todas as telas.
import { sapi } from "./api.js";
import { toast, confirmBox } from "../ui/dom.js";

const WORD = { start: "Ligando", stop: "Desligando", restart: "Reiniciando", kill: "Forçando parada" };

export function canPower(perms, action) {
  const need = { start: "power.start", stop: "power.stop", kill: "power.stop", restart: "power.restart" }[action];
  return (perms || []).includes(need);
}

export async function doPower(srv, action) {
  if (action === "stop" || action === "restart" || action === "kill") {
    const ok = await confirmBox({
      title: { stop: "Desligar o servidor?", restart: "Reiniciar o servidor?", kill: "Forçar a parada?" }[action],
      text: srv.name + (action === "kill" ? "\nO mundo pode perder o que não foi salvo." : "\nQuem estiver jogando vai sair."),
      ok: { stop: "Desligar", restart: "Reiniciar", kill: "Forçar" }[action], danger: action !== "restart",
    });
    if (!ok) return false;
  }
  try {
    await sapi(srv.id, "/power", { method: "POST", body: { action } });
    toast(WORD[action] + " " + srv.name + "...", "ok");
    return true;
  } catch (e) {
    toast(e.message, "err");
    return !!e.unsure;   // se a acao pode ter acontecido, a tela atualiza o estado
  }
}
