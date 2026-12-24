// Texto em portugues para cada aviso que o painel registra.
const NICE = s => String(s || "").replace(/\besta\b/g, "está").replace(/\bvarias\b/g, "várias").replace(/\bautomatico\b/g, "automático");

export const EV_ICON = {
  crash_restart: "alert", power: "power", backup_ok: "archive", backup_fail: "archive",
  login: "login", login_burst: "key", ip_blocked: "ban", disk_high: "hdd",
};
export const EV_BAD = new Set(["crash_restart", "backup_fail", "login_burst", "disk_high"]);

export function eventText(e) {
  const s = e.server || "Servidor";
  switch (e.kind) {
    case "crash_restart":
      return /varias|várias/i.test(e.text || "") ? s + " caiu várias vezes seguidas e ficou desligado" : s + " caiu e foi religado sozinho";
    case "backup_ok": return "Backup do " + s + " criado";
    case "backup_fail": return "Backup do " + s + " falhou";
    case "power": return s + ": " + NICE(e.text);
    case "login_burst": return "5 senhas erradas seguidas" + (e.geo ? " de " + e.geo : "");
    case "ip_blocked": return "IP bloqueado" + (e.geo ? " (" + e.geo + ")" : "");
    case "login": return NICE(e.text) + (e.geo ? " (" + e.geo + ")" : "");
    default: return NICE(e.text);
  }
}
