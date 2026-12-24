// Guarda so as ultimas linhas do console, sem repetir (cada linha tem um numero "s").
export class ConsoleBuffer {
  constructor(max = 100) { this.max = max; this.lines = []; this.last = 0; this.boot = null; }

  /** O painel manda um "boot" novo quando reinicia: ai os numeros recomecam. */
  reset(boot) {
    if (boot !== this.boot) { this.boot = boot; this.lines = []; this.last = 0; }
  }

  /** Quantas linhas pedir ao (re)abrir: sempre o historico todo; push() descarta as repetidas. */
  tail() { return this.max; }

  push(m) {
    if (!m || typeof m.s !== "number" || m.s <= this.last) return false;
    this.last = m.s;
    this.lines.push(m);
    if (this.lines.length > this.max) this.lines.splice(0, this.lines.length - this.max);
    return true;
  }
}
