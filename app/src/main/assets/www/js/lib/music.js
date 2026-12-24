// Mini player da trilha do Minecraft (YouTube sem cookies). So existe se a musica estiver ligada.
import { TRACKS } from "./tracks.js";

let frame = null;
function shuffled() {
  const a = TRACKS.map(t => t[0]);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, 50);
}
function cmd(func, args) {
  if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: args || [] }), "*");
}
export const music = {
  /** Cria o player dentro de `box` (o YouTube so e chamado aqui). */
  mount(box) {
    const ids = shuffled();
    const src = "https://www.youtube-nocookie.com/embed/" + ids[0] + "?enablejsapi=1&autoplay=1&loop=1&playsinline=1&rel=0&playlist=" + ids.slice(1).join(",");
    box.innerHTML = '<iframe allow="autoplay; encrypted-media" title="Trilha do Minecraft" referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    frame = box.firstChild;
    frame.src = src;
  },
  unmount() { frame = null; },
  play: () => cmd("playVideo"), pause: () => cmd("pauseVideo"),
  next: () => cmd("nextVideo"), prev: () => cmd("previousVideo"),
};
