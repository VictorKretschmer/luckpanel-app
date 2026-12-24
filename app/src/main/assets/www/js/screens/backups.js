// Esta parte chega numa proxima versao do app (atualizacao automatica).
import { ic } from "../ui/icons.js";
export function mount(el) {
  el.innerHTML = '<div class="empty">' + ic("sparkles") + "<div>Esta parte chega na próxima versão do app.<br>Ela vai aparecer sozinha quando você atualizar.</div></div>";
}
export function unmount() {}
