import { api, authRestored } from "../lib/api.js";
import { store } from "../lib/store.js";
import { secure, openLink } from "../lib/native.js";
import { router, setMe } from "../app.js";
import { $ } from "../ui/dom.js";

export function mount(el) {
  secure(true);
  el.innerHTML = `
  <form class="login" autocomplete="on">
    <img src="logo.png" alt="">
    <svg class="bigwm" viewBox="-2 -2 590 104" role="img" aria-label="LuckPanel"><use href="#lpwm"/></svg>
    <div class="sub">Controle dos servidores do LuckCraft</div>
    <label class="lab" for="u">Usuário ou e-mail</label>
    <input id="u" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required>
    <label class="lab" for="p">Senha</label>
    <input id="p" name="password" type="password" autocomplete="current-password" required>
    <div class="err" id="err"></div>
    <button class="b pr full" id="go" type="submit">Entrar</button>
    <button class="linkbtn" type="button" id="forgot">Esqueci minha senha</button>
  </form>`;
  const form = $("form", el);
  $("#u", el).value = store.get("last_user", "");
  form.onsubmit = async e => {
    e.preventDefault();
    const username = $("#u", el).value.trim(), password = $("#p", el).value;
    if (!username || !password) return;
    const btn = $("#go", el), err = $("#err", el);
    btn.disabled = true; btn.textContent = "Entrando..."; err.textContent = "";
    try {
      await api("/api/login", { method: "POST", body: { username, password, app: true } });
      authRestored();
      store.set("last_user", username);
      const r = await api("/api/me");
      const u = r.user || r;
      setMe(u); store.set("me", u);
      router.reset("home", { tab: "servers" });
      import("../lib/update.js").then(m => m.updateBanner());
    } catch (x) {
      err.textContent = x.message;
      btn.disabled = false; btn.textContent = "Entrar";
    }
  };
  $("#forgot", el).onclick = () => openLink("https://painel.luckcraft.qd.je/");
}

export function unmount() { secure(false); }
