// Esta parte chega numa proxima versao do app (atualizacao automatica).
import { router } from "../app.js";
import { ic } from "../ui/icons.js";
export function mount(el) {
  el.innerHTML = '<div class="top"><button class="ib" id="back" aria-label="Voltar">' + ic("arrow-left") + '</button><div class="ti"><span></span></div></div><div class="main"><div class="empty">' + ic("sparkles") + "<div>Esta parte chega na próxima versão do app.</div></div></div>";
  el.querySelector("#back").onclick = () => router.back();
}
export function unmount() {}
