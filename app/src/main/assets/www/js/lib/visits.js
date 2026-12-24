// Contas do grafico de Acessos (iguais as do painel do PC).
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export const people = r => (r.site || 0) + (r.panel || 0);
export const nInt = n => Number(n || 0).toLocaleString("pt-BR");

export function vLabel(k, g, long) {
  if (g === "year") return k;
  const p = k.split("-").map(Number);
  if (g === "month") return long ? MES_L[p[1] - 1] + " de " + p[0] : MES[p[1] - 1] + " " + String(p[0]).slice(2);
  const dd = String(p[2]).padStart(2, "0") + "/" + String(p[1]).padStart(2, "0");
  if (!long) return dd;
  return SEM[new Date(p[0], p[1] - 1, p[2]).getDay()] + ", " + dd + "/" + p[0];
}

/** Passo das linhas de grade e topo do eixo, com numeros redondos. */
export function niceScale(max) {
  max = Math.max(1, max);
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag);
  return { step, top: Math.ceil(max / step) * step };
}
