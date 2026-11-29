// overlay.js — 字幕层（画在逻辑缓冲 480×270 上，×4 后为 48px 像素字）。
// 白色中文 + 细黑描边，底部居中；进场像素溶解 + 轻微逐字显现；随节拍微跳。
import { W, H, seg, easeOut, bayer, bufCtx } from './engine/engine.js';
import { beatPhase } from './timing';
import { LY } from './lyrics';

const SIZE = 12;          // 逻辑字号，×4 = 48px
const BASE_Y = H - 30;    // 字幕基线
const REVEAL = 0.45;      // 逐字显现时长(s)
const FADE = 0.16;        // 首尾淡入淡出(s)

let sc = null, sg = null, scW = 0, scH = 0;
function scratch(w, h) {
  if (!sc || scW < w || scH < h) {
    scW = Math.max(w, scW); scH = Math.max(h, scH);
    sc = document.createElement('canvas'); sc.width = scW; sc.height = scH;
    sg = sc.getContext('2d');
  }
  return sg;
}

function glyphMasked(line, rev, alpha, ctx) {
  const m = document.createElement('canvas').getContext('2d');
  m.font = `${SIZE}px fpix`;
  const w = Math.ceil(m.measureText(line).width) + 2;
  const h = SIZE + 4;
  const g = scratch(w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, scW, scH);
  g.font = `${SIZE}px fpix`; g.textBaseline = 'top'; g.fillStyle = '#ffffff';
  g.fillText(line, 1, 2);
  // 取像素 → 阈值化(白/透明) + 左侧往右的像素溶解(按列 bayer 阈值)
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const threshCols = w * rev;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const colOn = x < threshCols || bayer(x, y) < rev;
    if (d[i + 3] > 128 && colOn) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255; }
    else { d[i + 3] = 0; }
  }
  g.putImageData(id, 0, 0);
  // 描边：8 方向黑色(用 alpha 遮罩填黑)
  const black = document.createElement('canvas'); black.width = w; black.height = h;
  const bgc = black.getContext('2d');
  bgc.drawImage(sc, 0, 0, w, h);
  bgc.globalCompositeOperation = 'source-in';
  bgc.fillStyle = '#010206'; bgc.fillRect(0, 0, w, h);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(black, dx, dy);
  }
  ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sc, 0, 0);
  ctx.globalAlpha = 1;
  return w;
}

export function overlay(t) {
  const ctx = bufCtx();
  const line = LY.find((l) => t >= l[0] && t < l[1]);
  if (!line) return;
  const [s, e, str] = line;
  const a = Math.min(seg(t, s, s + FADE), 1 - seg(t, e - FADE, e));
  if (a <= 0) return;
  const rev = easeOut(seg(t, s, s + REVEAL));
  const bob = Math.round((1 - beatPhase(t)) < 0.18 ? -1 : 0);
  const y = BASE_Y + bob;
  const m = document.createElement('canvas').getContext('2d');
  m.font = `${SIZE}px fpix`;
  const w = Math.ceil(m.measureText(str).width) + 2;
  const x = Math.round((W - w) / 2);
  ctx.save();
  ctx.translate(x, y);
  glyphMasked(str, rev, a, ctx);
  ctx.restore();
}
