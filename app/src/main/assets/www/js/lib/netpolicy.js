// Regras de economia de internet.
export const BIG = 1048576; // 1 MB

/** No 4G, pedir confirmacao antes de baixar mais de 1 MB. */
export function confirmNeeded(size, network) { return network === "cellular" && size > BIG; }

/** De quanto em quanto tempo atualizar a lista (ms). null = so quando tocar em atualizar. */
export function pollMs(setting, network) {
  if (setting === "manual" || network === "none") return null;
  const n = Number(setting);
  if (n > 0) return n * 1000;
  return network === "cellular" ? 60000 : 30000;
}
