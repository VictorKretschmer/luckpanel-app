// Esta parte chega numa proxima versao do app (atualizacao automatica).
import { ic } from "../ui/icons.js";
export function mount(el) {
  el.innerHTML = '<div class="top"><div class="ti"><span>Avisos</span></div></div><div class="main"><div class="empty">' + ic("bell") + "<div>Os avisos chegam na próxima versão do app.</div></div></div>";
}
export function unmount() {}
