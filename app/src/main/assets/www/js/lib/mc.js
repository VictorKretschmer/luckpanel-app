// Cores do console: codigos do Minecraft (§a) e cores ANSI viram <span class="c-X">.
import { esc } from "./fmt.js";

const ANSI = { 30: "0", 31: "c", 32: "a", 33: "e", 34: "9", 35: "d", 36: "b", 37: "7",
  90: "8", 91: "c", 92: "a", 93: "e", 94: "9", 95: "d", 96: "b", 97: "f" };
const MC = "0123456789abcdef";

export function mcToHtml(line) {
  line = String(line || "").replace(/\r/g, "")
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-9;?]*[ABCDEFGHJKSTfhlnsu]/g, "")
    .replace(/\u00a7([0-9a-fk-or])/gi, (m, c) => {
      c = c.toLowerCase();
      if (MC.includes(c)) return "\x1b[mc" + c + "m";
      return c === "l" ? "\x1b[1m" : c === "r" ? "\x1b[0m" : "";
    });
  let out = "", cls = null, bold = false, last = 0, m;
  const re = /\x1b\[(mc[0-9a-f]|[0-9;]*)([A-Za-z])/g;
  const put = t => {
    if (!t) return;
    const c = [cls ? "c-" + cls : "", bold ? "bo" : ""].filter(Boolean).join(" ");
    out += c ? '<span class="' + c + '">' + esc(t) + "</span>" : esc(t);
  };
  while ((m = re.exec(line))) {
    put(line.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] !== "m") continue;
    if (m[1].startsWith("mc")) { cls = m[1][2]; continue; }
    const codes = (m[1] || "0").split(";").map(Number);
    for (let i = 0; i < codes.length; i++) {
      const k = codes[i];
      if (k === 0) { cls = null; bold = false; }
      else if (k === 1) bold = true;
      else if (k === 22) bold = false;
      else if (k === 39) cls = null;
      else if (ANSI[k]) cls = ANSI[k];
      else if (k === 38) i += codes[i + 1] === 2 ? 4 : 2;
    }
  }
  put(line.slice(last));
  return out.replace(/\x1b/g, "");
}
