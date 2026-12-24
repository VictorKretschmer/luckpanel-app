// Comeco do app: escolhe a tela, cuida do botao voltar e do fundo.
import { api, setAuthLost } from "./lib/api.js";
import { store } from "./lib/store.js";
import { popBack, toast } from "./ui/dom.js";
import { updateBanner } from "./lib/update.js";

const SCREENS = {
  login: () => import("./screens/login.js"),
  home: () => import("./screens/home.js"),
  economy: () => import("./screens/economy.js"),
  about: () => import("./screens/about.js"),
  account: () => import("./screens/account.js"),
  admin: () => import("./screens/admin.js"),
  server: () => import("./screens/server.js"),
  newServer: () => import("./screens/newserver.js"),
};

const root = document.getElementById("app");
const stack = [];          // [{name, params}]
let current = null;        // {name, mod}
let navId = 0;

async function show(name, params) {
  const id = ++navId;
  const mod = await SCREENS[name]();
  if (id !== navId) return;
  if (current && current.mod.unmount) current.mod.unmount();
  root.innerHTML = "";
  current = { name, mod };
  mod.mount(root, params || {});
}

export const router = {
  go(name, params) { stack.push({ name, params }); return show(name, params); },
  replace(name, params) { stack.pop(); return router.go(name, params); },
  reset(name, params) { stack.length = 0; return router.go(name, params); },
  back() {
    if (popBack()) return true;
    if (current && current.mod.back && current.mod.back()) return true;
    if (stack.length <= 1) return false;
    stack.pop();
    const t = stack[stack.length - 1];
    show(t.name, t.params);
    return true;
  },
  get current() { return current ? current.name : null; },
};
window.lpBack = () => router.back();

export let me = null;
export function setMe(u) { me = u; }

// fundo: uma imagem por vez, trocando a cada 2 minutos (as imagens vem dentro do app)
const BG_COUNT = 7;
function bgStart() {
  const img = document.getElementById("bgimg");
  if (store.get("bg_off", false)) { img.removeAttribute("src"); img.className = ""; return; }
  let n = Math.floor(Math.random() * BG_COUNT) + 1;
  const set = () => { img.className = ""; img.onload = () => { img.className = "on"; }; img.src = "bg/" + n + ".jpg"; };
  set();
  setInterval(() => { if (!document.hidden) { n = n % BG_COUNT + 1; set(); } }, 120000);
}
export { bgStart };

setAuthLost(() => {
  const was = me;
  me = null;
  store.del("me");
  if (router.current && router.current !== "login") {
    if (was) toast("Sua sessão acabou. Entre de novo.", "err");
    router.reset("login");
  }
});

async function start() {
  bgStart();
  const cached = store.get("me", null);
  if (cached) { me = cached; router.reset("home"); }
  try {
    const r = await api("/api/me");
    me = r.user || r;
    store.set("me", me);
    if (!cached) router.reset("home");
    updateBanner();
  } catch (e) {
    if (e.status === 401) { store.del("me"); if (router.current !== "login") router.reset("login"); }
    else if (!cached) router.reset("login");
  }
}
start();
