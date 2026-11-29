// ch03.js — Chorus 1 「寒风」 (75.50–101.50s) · 第一段节奏高点的交叉蒙太奇。
//
// 结构: 冬天降临 → 寒风(隧道/波纹/锯齿波) → 暖窝喜鹊 vs 冻僵寒号鸟 逐小节硬切 →
//       「哆啰啰」副歌节拍脉冲(暖窝 / 冻结交替换镜) → 收束。
// 双线: 暖窝=A线 PAL.build(青绿) ; 冻僵=B线 PAL.decay/PAL.mag(品红) 。
// 契约: 纯函数 of t；整帧绘制；setCam 每镜一次；禁 random/Date/跨帧状态。
import {
  W, H, TAU, PAL, shots, setCam, mixCol, SPRITES,
  seg, easeOut, pulse, wob, frac, hash2, noise1, bayer, on2s,
  rect, rectO, disc, line, px, char, particleField, neonTunnel,
} from '../engine/engine.js';

import { BAR, beatPhase, snapBar } from '../timing';

// 小节线锚点: 75.629 为 75.5 最近的 bar，B(k) 取第 k 条小节线(42=75.629)。
const AB = snapBar(75.5);
const B = (k) => AB + (k - 42) * BAR;

// 拍内脉冲(1=拍点，迅速衰减) 与 小节脉冲。
const kick = (t, p = 6) => Math.pow(1 - beatPhase(t), p);
const barHit = (t) => Math.max(0, 1 - Math.abs(t - snapBar(t)) / 0.17);
const segId = (t) => Math.round((t - AB) / BAR);

// ───────────────────────── 冷色底 / 风 / 雪 / 波 ─────────────────────────
function coldSky(g, t, depth = 0.6) {
  const bands = 26;
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, (H / bands) * i, W, H / bands + 1, mixCol(PAL.bg0, mixCol(PAL.bg2, PAL.blue, 0.35), Math.pow(u, 1.5) * depth), 1);
  }
}

// 冷色竖条(风感) + 横向雪痕。
function coldBars(g, t, hk, n = 6) {
  for (let i = 0; i < n; i++) {
    const x = (hash2(i, 3) * W + t * (18 + hash2(i, 4) * 34)) % W;
    rect(g, x, 0, 1, H * 0.8, i % 2 ? PAL.mag : PAL.blue, 0.045 + 0.04 * hk);
  }
}
function windStreaks(g, t, o = {}) {
  const { n = 40, color = PAL.snow, alpha = 0.5, speed = 1 } = o;
  for (let i = 0; i < n; i++) {
    const y = Math.floor(hash2(i, 11) * H);
    const len = 6 + hash2(i, 12) * 26;
    const x = ((hash2(i, 13) * W + t * (120 + hash2(i, 14) * 260) * speed) % (W + len)) - len;
    rect(g, x, y, len, 1, color, alpha * (0.3 + 0.7 * hash2(i, 15)));
  }
}
// 驱动式暴雪: 斜向漂移 + 拍点爆散(particleField burst)。
function snow(g, t, o = {}) {
  const { n = 130, color = PAL.snow, color2 = PAL.blue, alpha = 1, speed = 1, seed = 0, burst = 0 } = o;
  for (let i = 0; i < n; i++) {
    const sp = 0.5 + hash2(i, 3);
    const yy = frac(hash2(i, 1) + t * 0.30 * sp * speed) * H;
    const xx = frac(hash2(i, 2) + t * 0.16 * sp * speed + yy * 0.25) * W;
    const big = hash2(i, 4) > 0.8;
    const len = big ? 3 + Math.round(sp * 5) : 1;                       // 疾风雪痕
    const a = alpha * (0.35 + 0.65 * hash2(i, 5));
    rect(g, xx, yy, len, big ? 2 : 1, hash2(i, 6) > 0.5 ? color : color2, a);
    if (big) rect(g, xx, yy, 1, 4, color, a * 0.5);
  }
  if (burst > 0) particleField(g, t, { n: Math.round(48 * burst), mode: 'burst', color: PAL.snow, color2: PAL.cyan, spread: 80, cx: W / 2, cy: H * 0.42, size: 1, seed: seed + 9, life: 0.8 });
}
// 锯齿波形(高频噪声, 2px 纵向量化 = 像素感)。
function jaggedWave(g, t, o = {}) {
  const { y = H * 0.6, amp = 24, color = PAL.cyan, alpha = 0.8, seed = 0, speed = 1, thick = 1 } = o;
  for (let x = 0; x < W; x++) {
    const n1 = noise1(x * 0.11 + t * 6 * speed, seed) - 0.5;
    const n2 = noise1(x * 0.33 + t * 9 * speed, seed + 3) - 0.5;
    const yy = Math.round((y + n1 * amp * 2 + n2 * amp) / 2) * 2;
    rect(g, x, yy - 2, 1, thick + 3, color, alpha * 0.16);
    rect(g, x, yy, 1, thick, color, alpha);
    rect(g, x, yy, 1, 1, PAL.white, alpha * 0.7);
  }
}
// 边角结霜(有序抖动)。
function frostEdges(g, t, p) {
  if (p <= 0) return;
  for (let d = 0; d < 8; d++) {
    const a = p * (1 - d / 8);
    for (let x = 0; x < W; x++) {
      if (bayer(x, d) < a * 0.9) px(g, x, d, PAL.snow);
      if (bayer(x, H - 1 - d) < a * 0.7) px(g, x, H - 1 - d, PAL.snow);
    }
  }
}

// ───────────────────────── 角色: 暖窝 / 冻僵 ─────────────────────────
// 暖窝面板(A线): 青绿辉光 + 暖橙内壁 + 喜鹊张嘴。
function warmPanel(g, t, o = {}) {
  const { x = W / 2 - 75, y = H * 0.40 - 52, w = 150, h = 104, k = 0, magpie = true, seed = 0, fps = 8 } = o;
  for (let r = 6; r >= 1; r--) rectO(g, x - r, y - r, w + 2 * r, h + 2 * r, PAL.build, 0.05 * r * (0.6 + k), 1);
  for (let i = 0; i < 8; i++) rect(g, x, y + (i * h) / 8, w, h / 8 + 1, mixCol(PAL.bg2, PAL.amber, 0.12 + 0.05 * i + k * 0.06), 0.92);
  rectO(g, x, y, w, h, PAL.warm, 0.9, 1);
  for (let i = 0; i < 9; i++) { const yy = y + 7 + i * ((h - 14) / 9); line(g, x + 4, yy, x + w - 4, yy + Math.round(hash2(i + seed, 8) * 3 - 1.5), PAL.amber, 0.28); }
  if (magpie) {
    for (let r = 5; r >= 1; r--) disc(g, x + w * 0.5, y + h * 0.56, 12 + r, PAL.build, 0.035);
    char(g, 'magpie', Math.round(x + w * 0.52), Math.round(y + h * 0.56 + wob(t, 1.2, 1.4)), t, { mode: 'talk', scale: Math.min(0.62, w / 240), fps });
  }
  if (k > 0.15) rectO(g, x - 2, y - 2, w + 4, h + 4, PAL.build, k * 0.5, 1);
}

// 冻僵寒号鸟(B线): 品红剪影描边 + 去饱和冷染 + 抖动偏移。
let cScr = null, cSg = null, sScr = null, sSg = null;
const sqImg = (t, fps = 8) => SPRITES[`squirrel_lazy_f${Math.floor(t * fps) % 4}`] || SPRITES.squirrel_lazy_f0;
function silhouette(im) {
  if (!sScr || sScr.width !== im.width) { sScr = document.createElement('canvas'); sScr.width = im.width; sScr.height = im.height; sSg = sScr.getContext('2d'); }
  sSg.setTransform(1, 0, 0, 1, 0, 0); sSg.globalCompositeOperation = 'source-over'; sSg.globalAlpha = 1;
  sSg.clearRect(0, 0, im.width, im.height);
  sSg.drawImage(im, 0, 0);
  sSg.globalCompositeOperation = 'source-in'; sSg.fillStyle = PAL.mag; sSg.fillRect(0, 0, im.width, im.height);
  sSg.globalCompositeOperation = 'source-over';
  return sScr;
}
function charCold(g, x, y, t, o = {}) {
  const { scale = 0.55, alpha = 1, flip = false, tint = PAL.mag, tintAmt = 0.35, fps = 8, frame = null } = o;
  const im = frame != null ? SPRITES[`squirrel_lazy_f${frame}`] || sqImg(t, fps) : sqImg(t, fps);
  if (!im) return;
  const w = im.width, h = im.height;
  if (!cScr) { cScr = document.createElement('canvas'); cScr.width = w; cScr.height = h; cSg = cScr.getContext('2d'); }
  cSg.setTransform(1, 0, 0, 1, 0, 0); cSg.globalCompositeOperation = 'source-over'; cSg.globalAlpha = 1;
  cSg.clearRect(0, 0, w, h);
  cSg.drawImage(im, 0, 0);
  cSg.globalCompositeOperation = 'saturation'; cSg.fillStyle = '#7f7f7f'; cSg.fillRect(0, 0, w, h);       // 去饱和
  cSg.globalCompositeOperation = 'destination-in'; cSg.drawImage(im, 0, 0);                                 // 收回 alpha 遮罩
  cSg.globalCompositeOperation = 'source-atop'; cSg.globalAlpha = 0.45; cSg.fillStyle = PAL.blue; cSg.fillRect(0, 0, w, h);
  cSg.globalAlpha = tintAmt; cSg.fillStyle = tint; cSg.fillRect(0, 0, w, h);                                // 品红冷染
  cSg.globalAlpha = 1; cSg.globalCompositeOperation = 'source-over';
  const dw = w * scale, dh = h * scale;
  g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = true;
  g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
  g.drawImage(cScr, -dw / 2, -dh / 2, dw, dh);
  g.restore();
}
function freezeBird(g, t, o = {}) {
  const { cx = W / 2, cy = H * 0.5, scale = 0.58, k = 0 } = o;
  const hk = barHit(t);
  const q = on2s(t, 20);
  const amp = 1.2 + k * 2.2;
  const jx = Math.round((hash2(q, 7) * 2 - 1) * amp);
  const jy = Math.round((hash2(q, 9) * 2 - 1) * amp);
  const im = sqImg(t, 8);
  const dw = 84 * scale, dh = 84 * scale;
  for (let r = 22; r >= 4; r -= 4) disc(g, cx, cy + 2, r, PAL.mag, 0.035 + 0.05 * hk);                       // 品红辉光
  if (im) {                                                                                                 // 品红剪影描边
    const sil = silhouette(im);
    g.save(); g.imageSmoothingEnabled = true; g.translate(Math.round(cx + jx), Math.round(cy + jy));
    g.globalAlpha = 0.55 + 0.4 * hk;
    for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(sil, -dw / 2 + ox, -dh / 2 + oy, dw, dh);
    g.globalAlpha = 1; g.restore();
  }
  charCold(g, cx + jx, cy + jy, t, { scale, tint: PAL.mag, tintAmt: 0.35 + 0.2 * hk, fps: 8 });
  if (k > 0.1) for (let i = 0; i < 8; i++) { const an = hash2(i + q, 1) * TAU; px(g, cx + Math.cos(an) * dw * 0.55, cy + Math.sin(an) * dh * 0.55, PAL.mag, k); }
}

// 地面雪堆。
function ground(g, t, seed = 0, a = 0.22) {
  for (let x = 0; x < W; x++) { const yy = H - Math.round(5 + noise1(x * 0.05 + t * 0.7, seed) * 9); rect(g, x, yy, 1, H - yy, PAL.snow, a); }
}

// ═══════════════════════════════ SHOTS ═══════════════════════════════

// 75.50–77.394 · 「冬天说到就到」: 隧道涌入寒风 + 结霜逼近。
function shotWinterArrives(g, t, lt) {
  neonTunnel(g, t, { color: PAL.blue, color2: PAL.cyan, speed: 0.24, n: 10 });
  coldBars(g, t, 0, 8);
  particleField(g, t, { n: 70, mode: 'drift', color: PAL.snow, color2: PAL.blue, spread: W * 0.55, size: 1, seed: 1 });
  snow(g, t, { n: 90, alpha: 0.7, seed: 1, speed: 0.6 });
  windStreaks(g, t, { n: 30, color: PAL.snow, alpha: 0.35, speed: 0.7 });
  jaggedWave(g, t, { y: H * 0.70, amp: 10 + 6 * barHit(t), color: PAL.cyan, alpha: 0.45, seed: 2 });
  frostEdges(g, t, easeOut(seg(lt, 0, 1.6)));
  setCam({ zoom: 1.05 + 0.05 * easeOut(seg(lt, 0, 1.8)), cx: W / 2, cy: H / 2 });
}

// 77.394–79.158 · 「寒风呼呼地刮着」: 快摇镜头 + 强烈雪痕。
function shotWindSurge(g, t, lt) {
  neonTunnel(g, t, { color: PAL.cyan, color2: PAL.blue, speed: 0.5, n: 11 });
  coldBars(g, t, barHit(t), 7);
  windStreaks(g, t, { n: 50, color: PAL.snow, alpha: 0.5, speed: 1.4 });
  snow(g, t, { n: 110, alpha: 0.8, seed: 2, speed: 1.3, burst: barHit(t) * 0.7 });
  jaggedWave(g, t, { y: H * 0.60, amp: 18 + 10 * barHit(t), color: PAL.cyan, alpha: 0.7, seed: 5 });
  const p = easeOut(seg(lt, 0, 0.5));
  setCam({ zoom: 1.16 - 0.12 * p, cx: W / 2 + Math.round((1 - p) * 40), cy: H / 2 });
}

// 79.158–82.688 · 「喜鹊住在温暖的窝里，寒号鸟冻得直打哆嗦」: 冷场左右并置。
function shotNestVsFreeze(g, t) {
  const hk = kick(t, 5), bh = barHit(t);
  coldSky(g, t, 0.7);
  coldBars(g, t, hk, 6);
  snow(g, t, { n: 120, alpha: 0.8, seed: 4, burst: hk * 0.6 });
  warmPanel(g, t, { x: Math.round(W * 0.15), y: Math.round(H * 0.30), w: 132, h: 92, k: hk, magpie: true, seed: 1 });
  for (let y = 0; y < H; y++) { const d = Math.round(wob(y * 0.1 + t, 1, 3)); if (bayer(W * 0.5 + d, y) < 0.5) px(g, W * 0.5 + d, y, PAL.dim2, 0.4); }
  freezeBird(g, t, { cx: Math.round(W * 0.75), cy: Math.round(H * 0.52), scale: 0.5, k: hk });
  setCam({ zoom: 1.05 + 0.04 * bh, cx: W / 2, cy: H * 0.48 });
}

// 82.688–86.217 · 寒号鸟特写: 暴雪 + 品红隧道 + 上升锯齿波。
function shotFreezeCloseup(g, t) {
  const hk = kick(t, 5);
  neonTunnel(g, t, { color: PAL.blue, color2: PAL.mag, speed: 0.42, n: 12 });
  snow(g, t, { n: 220, alpha: 1, seed: 8, speed: 1.6, burst: hk });
  windStreaks(g, t, { n: 40, color: PAL.snow, alpha: 0.45, speed: 1.6 });
  jaggedWave(g, t, { y: H * 0.30, amp: 22 + 12 * hk, color: PAL.mag, alpha: 0.5, seed: 3 });
  freezeBird(g, t, { cx: W / 2, cy: H * 0.52, scale: 0.66, k: hk });
  ground(g, t, 8, 0.22);
  setCam({ zoom: 1.08 + 0.06 * hk, cx: W / 2 + Math.round((hash2(0, 3) * 2 - 1) * 6), cy: H / 2 });
}

// 「哆啰啰」暖窝小节: 青绿暖窝脉冲 + 飞过喜鹊。
function shotWarmChorus(g, t) {
  const K = segId(t), hk = kick(t, 5), bh = barHit(t);
  coldSky(g, t, 0.45);
  snow(g, t, { n: 50, alpha: 0.4, seed: K });
  warmPanel(g, t, { x: Math.round(W / 2 - 75), y: Math.round(H * 0.40 - 52), w: 150, h: 104, k: hk, magpie: true, seed: K });
  for (let r = 4; r <= 8; r += 2) rectO(g, Math.round(W / 2 - 75 - r), Math.round(H * 0.40 - 52 - r), 150 + 2 * r, 104 + 2 * r, PAL.build, hk * 0.06, 1);
  if (K % 2 === 0) char(g, 'magpie', Math.round(W * 0.5 + Math.sin(t * 0.6 + K) * W * 0.35), Math.round(H * 0.22 + wob(t, 0.9, 6)), t, { mode: 'fly', scale: 0.34, flip: true, fps: 10 });
  setCam({ zoom: 1.02 + 0.03 * bh, cx: W / 2, cy: H * 0.47 });
}

// 「哆啰啰」冻僵小节: 雪爆 + 波形脉冲 + 品红描边提亮。
function shotFreezeChorus(g, t) {
  const K = segId(t), hk = kick(t, 5);
  coldSky(g, t, 0.75);
  coldBars(g, t, hk, 6);
  particleField(g, t, { n: 70, mode: 'drift', color: PAL.snow, color2: PAL.mag, spread: W * 0.55, size: 1, seed: K });
  windStreaks(g, t, { n: 34, color: PAL.snow, alpha: 0.4, speed: 1.2 });
  jaggedWave(g, t, { y: H * 0.34, amp: 20 + 10 * hk, color: PAL.cyan, alpha: 0.35, seed: K * 3 });
  snow(g, t, { n: 200, alpha: 1, seed: K, speed: 1.1, burst: hk });
  freezeBird(g, t, { cx: W / 2 + Math.round((hash2(K, 7) * 2 - 1) * 10), cy: H * 0.48, scale: 0.64, k: hk });
  ground(g, t, K, 0.25);
  setCam({ zoom: 1.05 + 0.06 * hk, cx: W / 2 + Math.round((hash2(K, 5) * 2 - 1) * 8), cy: H / 2 });
}

// 100.335–101.50 · 收束: 风渐缓、波形趋于平直、冷光坍缩。
function shotWindCollapse(g, t, lt, dur) {
  neonTunnel(g, t, { color: PAL.blue, color2: PAL.mag, speed: 0.35, n: 10 });
  snow(g, t, { n: 150, alpha: 0.9, seed: 9, speed: 0.8, burst: 0.4 });
  windStreaks(g, t, { n: 30, color: PAL.snow, alpha: 0.3, speed: 0.8 });
  const flat = easeOut(seg(lt, 0, dur || 1.2));
  jaggedWave(g, t, { y: H * 0.66, amp: 16 * (1 - flat) + 2, color: mixCol(PAL.cyan, PAL.dim, flat), alpha: 0.7 * (1 - flat * 0.6), seed: 7 });
  const c = pulse(lt, 0.8, 0.25);
  disc(g, W / 2, H / 2, 20 + 30 * c, mixCol(PAL.blue, PAL.bg0, 0.4), 0.15 * c);
  setCam({ zoom: 1.05 - 0.04 * flat, cx: W / 2, cy: H / 2 });
}

export const CH03 = [
  [75.5, shotWinterArrives, { trans: 'cut' }],
  [B(43), shotWindSurge, { trans: 'ripple', d: 0.4 }],
  [B(44), shotNestVsFreeze, { trans: 'blocks', d: 0.4 }],
  [B(46), shotFreezeCloseup, { trans: 'cut' }],
  [B(48), shotWarmChorus, { trans: 'ripple', d: 0.35 }],
  [B(49), shotFreezeChorus, { trans: 'cut' }],
  [B(50), shotWarmChorus, { trans: 'ripple', d: 0.35 }],
  [B(51), shotFreezeChorus, { trans: 'cut' }],
  [B(52), shotWarmChorus, { trans: 'blocks', d: 0.35 }],
  [B(53), shotFreezeChorus, { trans: 'cut' }],
  [B(54), shotWarmChorus, { trans: 'ripple', d: 0.35 }],
  [B(55), shotFreezeChorus, { trans: 'cut' }],
  [B(56), shotWindCollapse, { trans: 'dissolve', d: 0.5 }],
];
shots(CH03);
