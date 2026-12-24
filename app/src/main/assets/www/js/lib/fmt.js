const nf1 = n => n.toFixed(1).replace(".", ",");

export function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + " B";
  if (n < 1048576) return nf1(n / 1024) + " KB";
  if (n < 1073741824) return nf1(n / 1048576) + " MB";
  return nf1(n / 1073741824) + " GB";
}

export function fmtUptime(ms) {
  if (!(ms > 0)) return "-";
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return d + "d " + (h % 24) + "h";
  if (h > 0) return h + "h " + (m % 60) + "min";
  return Math.max(1, m) + " min";
}

/** ts em segundos. */
export function fmtAgo(ts) {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return "agora";
  if (s < 3600) return "há " + Math.floor(s / 60) + " min";
  if (s < 86400) return "há " + Math.floor(s / 3600) + " h";
  return "há " + Math.floor(s / 86400) + " d";
}

export function fmtDate(ts) {
  const d = new Date(ts * 1000), p = n => String(n).padStart(2, "0");
  return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// --- arquivos
const BIN = /\.(jar|zip|gz|tgz|tar|bz2|xz|7z|rar|png|jpe?g|gif|webp|ico|dat|dat_old|mca|mcr|nbt|db|sqlite|so|exe|dll|class|lock|ogg|mp3|wav)$/i;
const ARCH = /\.(zip|tar|tar\.gz|tgz|tar\.bz2|tar\.xz)$/i;
export const isBinary = name => BIN.test(name);
export const isArchive = name => ARCH.test(name);
export const joinPath = (dir, name) => (dir === "/" ? "" : dir.replace(/\/+$/, "")) + "/" + name;
export function parentPath(p) {
  const i = p.replace(/\/+$/, "").lastIndexOf("/");
  return i <= 0 ? "/" : p.slice(0, i);
}
