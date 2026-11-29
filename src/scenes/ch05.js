// ch05.js — Chorus 2 「极寒」 (117.50–156.00s) · 全片高潮 / 情绪顶点。
//
// 叙事: 寒冬腊月大雪纷飞 → 北风如狮狂吼 → 崖缝冻成冰窖 → 哀号起 → 两段长「哆啰啰」
//       寒号鸟逐帧下沉/变暗 → 结尾黑洞坍缩隐喻。
// 双线: 本段 B 线 PAL.decay(品红红) 全面压过 A 线(青绿), A 线余烬在开场即熄灭。
// 契约: 纯函数 of t；整帧绘制；setCam 每镜一次；禁 random/Date/跨帧可变状态(仅复用离屏 canvas)。
import {
  W, H, TAU, PAL, shots, setCam, mixCol, SPRITES,
  seg, easeIn, easeOut, wob, frac, hash2, noise1, bayer, step, clamp, lerp,
  rect, rectO, disc, ellip, line, px, char, particleField, neonTunnel,
} from '../engine/engine.js';

import { BAR, beatPhase, snapBar, snapBeat } from '../timing';

// 小节线锚点(硬切点): 尽量吸附 snapBar, 歌词行界吸附 snapBeat。
const AB = snapBar(117.5);
const CUT = {
  t1: snapBar(119.7),        // ≈119.746
  t2: snapBeat(121.951),     // ≈121.952 「北风像狮子一样狂吼」
  t3: snapBar(123.3),        // ≈123.276
  t4: snapBar(125.0),        // ≈125.040
  t5: snapBar(126.8),        // ≈126.805
  t6: snapBar(128.6),        // ≈128.570
  t7: snapBar(130.7),        // ≈130.335 「寒号鸟重复着哀号」
  t8: snapBar(132.1),        // ≈132.099
  t9: snapBeat(134.304),     // ≈134.305 长哀号 1 起
  t10: snapBeat(144.892),    // ≈144.893 长哀号 2 起
  t11: snapBar(155.0),       // ≈155.040 坍缩
};
void AB;

// ── 节拍辅助 ─────────────────────────────────────────────────────────
const kick = (t, p = 6) => Math.pow(1 - beatPhase(t), p);                 // 拍内脉冲
const barHit = (t) => Math.max(0, 1 - Math.abs(t - snapBar(t)) / 0.17);   // 小节脉冲
const beatHit = (t) => Math.max(0, 1 - Math.abs(t - snapBeat(t)) / 0.08); // 拍脉冲
// 周期性抖动爆发(用于长哀号里的「一阵一阵」)
const recycle = (t, period, w = 0.12) => { const c = Math.round(t / period) * period; return Math.exp(-(((t - c) / w) ** 2)); };

// ── 背景 / 天气 ──────────────────────────────────────────────────────
function coldSky(g, t, depth = 0.65) {
  const bands = 26;
  const cold = mixCol(PAL.bg2, PAL.blue, 0.4);
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, (H / bands) * i, W, H / bands + 1, mixCol(PAL.bg0, cold, Math.pow(u, 1.5) * depth), 1);
  }
}

// 驱动式暴雪(斜向漂移, 比 C1 更密更快)。
function blizzard(g, t, o = {}) {
  const { n = 130, color = PAL.snow, color2 = PAL.blue, alpha = 1, speed = 1, seed = 0, slant = 0.3 } = o;
  const sd = seed * 7 + 1;
  for (let i = 0; i < n; i++) {
    const sp = 0.4 + hash2(i, 3 + sd);
    const yy = frac(hash2(i, 1 + sd) + t * 0.44 * sp * speed) * H;
    const xx = frac(hash2(i, 2 + sd) + t * 0.32 * sp * speed + yy * slant) * W;
    const big = hash2(i, 4 + sd) > 0.82;
    const len = big ? 4 + Math.round(sp * 7) : 1;
    const a = alpha * (0.3 + 0.7 * hash2(i, 5 + sd));
    const c = hash2(i, 6 + sd) > 0.5 ? color : color2;
    rect(g, xx, yy, len, big ? 2 : 1, c, a);
    if (big) rect(g, xx, yy, 1, 5, color, a * 0.5);
  }
}

// 风痕(近水平疾风)。
function windStreaks(g, t, o = {}) {
  const { n = 40, color = PAL.snow, alpha = 0.5, speed = 1 } = o;
  for (let i = 0; i < n; i++) {
    const y = Math.floor(hash2(i, 11) * H);
    const len = 8 + hash2(i, 12) * 42;
    const x = ((hash2(i, 13) * W + t * (170 + hash2(i, 14) * 360) * speed) % (W + len)) - len;
    const a = alpha * (0.25 + 0.75 * hash2(i, 15));
    rect(g, x, y, len, 1, color, a);
    rect(g, x + len * 0.4, y - 1, Math.max(1, len * 0.3), 1, PAL.white, a * 0.35);
  }
}

// 冰晶碎屑(line 硬边)。
function iceShards(g, t, o = {}) {
  const { n = 22, seed = 0, alpha = 1 } = o;
  for (let i = 0; i < n; i++) {
    const cx = hash2(i, seed) * W, y = hash2(i, seed + 1) * H;
    const len = 5 + hash2(i, seed + 2) * 15;
    const ang = (hash2(i, seed + 3) - 0.5) * 1.6 + wob(t, 0.25, 0.1, i);
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    const c = hash2(i, seed + 4) > 0.5 ? PAL.snow : PAL.cyan;
    line(g, cx, y, cx + dx, y + dy, c, alpha * (0.3 + 0.5 * hash2(i, seed + 5)));
    px(g, Math.round(cx), Math.round(y), PAL.white, alpha * 0.7);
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

// 地面雪堆。
function ground(g, t, seed = 0, a = 0.24) {
  for (let x = 0; x < W; x++) { const yy = H - Math.round(6 + noise1(x * 0.05 + t * 0.7, seed) * 11); rect(g, x, yy, 1, H - yy, PAL.snow, a); }
}

// 前景大雪(画在角色之后, 制造纵深)。
function foreSnow(g, t, n, seed, speed) {
  for (let i = 0; i < n; i++) {
    const sp = 0.6 + hash2(i, seed);
    const yy = frac(hash2(i, seed + 1) + t * 0.5 * sp * speed) * H;
    const xx = frac(hash2(i, seed + 2) + t * 0.4 * sp * speed + yy * 0.32) * W;
    const s = hash2(i, seed + 3) > 0.6 ? 3 : 2;
    rect(g, xx, yy, s, s, PAL.snow, 0.35 + 0.4 * hash2(i, seed + 4));
    rect(g, xx, yy, 1, s + 2, PAL.white, 0.25);
  }
}

// ── 崖缝 / 冰窖(裂开成洞窟) ─────────────────────────────────────────
function frozenCrack(g, t, cx, open, alpha, frost) {
  const top = 66, bot = 252;
  for (let y = top; y < bot; y++) {
    const w = Math.max(2, 3 + open * 4);
    const wb = Math.round(Math.sin(y * 0.09 + t * 1.2) * 1.4 * open);
    const x = cx + wb;
    rect(g, x - w / 2, y, w, 1, PAL.ink, alpha * 0.8);
    px(g, x - w / 2 - 1, y, PAL.snow, alpha * frost * 0.9);
    px(g, x + w / 2, y, PAL.snow, alpha * frost * 0.9);
  }
}

// 洞窟内景(远景渐变 + 内壁冰晶)。
function caveInterior(g, t, o = {}) {
  const { depth = 0.8 } = o;
  const bands = 18;
  const cold = mixCol(PAL.bg2, PAL.blue, 0.45);
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, (H / bands) * i, W, H / bands + 1, mixCol(PAL.bg0, cold, Math.pow(1 - u, 1.3) * depth), 1);
  }
  for (let i = 0; i < 10; i++) {
    const x = Math.round(W / 2 + (hash2(i, 301) * 2 - 1) * W * 0.26);
    const y = Math.round(H * 0.2 + hash2(i, 302) * H * 0.6);
    line(g, x, y, x + Math.round((hash2(i, 303) * 2 - 1) * 6), y + 6 + hash2(i, 304) * 6, PAL.cyan, 0.18 * depth + 0.05);
  }
}

// 洞窟岩石边框(前景): 左右岩壁 + 顶部冰檐 + 冰锥, 中部为洞口。
function caveRock(g, t, o = {}) {
  const { open = 1, alpha = 1, seed = 10, glowK = 0 } = o;
  const cx = W / 2, half = W * 0.30 + 26 * (1 - open);
  const rock = mixCol(PAL.bg2, PAL.ash, 0.25), rockD = mixCol(PAL.bg1, PAL.ash, 0.12);
  for (let y = 0; y < H; y += 3) {
    const lx = Math.round(cx - half - noise1(y * 0.05 + t * 0.6, seed) * 30);
    const rx = Math.round(cx + half + noise1(y * 0.05 + t * 0.6, seed + 9) * 30);
    const rc = mixCol(rockD, rock, noise1(y * 0.13 + t * 0.4, seed + 4));
    rect(g, 0, y, Math.max(0, lx), 3, rc, alpha);
    rect(g, rx, y, Math.max(0, W - rx), 3, rc, alpha);
    px(g, lx, y, PAL.snow, alpha * 0.5); px(g, lx - 1, y, PAL.snow, alpha * 0.2);
    px(g, rx, y, PAL.snow, alpha * 0.5); px(g, rx + 1, y, PAL.snow, alpha * 0.2);
  }
  for (let x = 0; x < W; x += 3) { const hy = Math.round(6 + noise1(x * 0.04 + t * 0.7, seed + 11) * 20); rect(g, x, 0, 3, hy, mixCol(PAL.bg2, PAL.blue, 0.35), alpha); }
  for (let i = 0; i < 20; i++) {
    const x = Math.round(hash2(i, seed) * W);
    const hy = 6 + noise1(x * 0.04 + t * 0.7, seed + 11) * 20;
    const len = 6 + hash2(i, seed + 1) * (16 + glowK * 16);
    const c = mixCol(PAL.cyan, PAL.snow, hash2(i, seed + 2));
    line(g, x, hy, x + Math.round(wob(t, 0.5, 1.2, i)), hy + len, c, alpha * 0.6);
    px(g, x, hy + len, PAL.white, alpha * 0.7);
  }
}

// ── 狮形狂风(像素积木拼出的狮头 + 咆哮冲击波) ───────────────────────
function drawLion(g, t, o = {}) {
  const { cx = W * 0.5, cy = H * 0.42, open = 0.6, alpha = 1, scale = 1 } = o;
  const R = 30 * scale;
  for (let r = 6; r >= 1; r--) disc(g, cx, cy, R * 0.9 + r * 2.5, PAL.decay, alpha * 0.03);
  const M = 28;
  for (let i = 0; i < M; i++) {
    const a0 = (i / M) * TAU;
    const rad = R * (1 + 0.16 * Math.sin(t * 3.2 + a0 * 3)) + noise1(i * 0.5 + t * 2.0, 7) * 6 * scale;
    const bx = Math.round(cx + Math.cos(a0) * rad), by = Math.round(cy + Math.sin(a0) * rad * 0.8);
    const s = Math.max(3, Math.round((4 + hash2(i, 2) * 5) * scale));
    const c = mixCol(PAL.decay, PAL.orange, hash2(i, 3));
    const fl = 0.5 + 0.5 * Math.abs(Math.sin(t * 5.5 + i));
    rectO(g, bx - (s >> 1), by - (s >> 1), s, s, c, alpha * (0.45 + 0.45 * fl), 1);
    if (hash2(i, 7) > 0.75) rect(g, bx, by, 2, 2, PAL.white, alpha * fl * 0.6);
  }
  ellip(g, cx, cy, R * 0.78, R * 0.66, mixCol(PAL.bg2, PAL.decay, 0.4), alpha * 0.92);
  const ex = R * 0.32, ey = -R * 0.16;
  rect(g, Math.round(cx - ex - 3), Math.round(cy + ey - 2), 6, 4, PAL.amber, alpha);
  rect(g, Math.round(cx + ex - 3), Math.round(cy + ey - 2), 6, 4, PAL.amber, alpha);
  px(g, Math.round(cx - ex), Math.round(cy + ey), PAL.white, alpha);
  px(g, Math.round(cx + ex), Math.round(cy + ey), PAL.white, alpha);
  const mw = R * 0.5, mh = 1.5 + open * R * 0.62;
  ellip(g, cx, cy + R * 0.34, mw * 0.7, Math.max(1, Math.round(mh)), PAL.ink, alpha * 0.95);
  for (let k = -2; k <= 2; k++) { const tx = Math.round(cx + k * (mw / 2.6)); line(g, tx, cy + R * 0.34 - mh, tx, cy + R * 0.34 - mh + 3, PAL.white, alpha * 0.75); }
  for (let w = 0; w < 3; w++) {
    const u = frac(t * 0.9 + w / 3);
    const rr = R * (1.05 + u * 1.7);
    const a = alpha * (1 - u) * 0.35;
    for (let an = 0; an < TAU; an += 0.14) px(g, cx + Math.cos(an) * rr, cy + R * 0.34 + Math.sin(an) * rr * 0.7, PAL.mag, a);
  }
}

// ── 寒号鸟: 渐进去饱和/变暗(离屏合成, 复用 canvas) ────────────────
let bScr = null, bCtx = null;
function frostBird(g, x, y, t, o = {}) {
  const { scale = 0.6, alpha = 1, frame = null, fps = 8, desat = 0.6, dark = 0, tint = PAL.decay, tintAmt = 0.25, flip = false, glow = 0 } = o;
  const fi = frame != null ? frame : Math.floor(t * fps) % 4;
  const im = SPRITES[`squirrel_lazy_f${fi}`] || SPRITES.squirrel_lazy_f0;
  if (!im) return;
  const w = im.width, h = im.height;
  if (!bScr || bScr.width !== w || bScr.height !== h) { bScr = globalThis.document.createElement('canvas'); bScr.width = w; bScr.height = h; bCtx = bScr.getContext('2d'); }
  bCtx.setTransform(1, 0, 0, 1, 0, 0);
  bCtx.globalAlpha = 1; bCtx.globalCompositeOperation = 'source-over';
  bCtx.clearRect(0, 0, w, h);
  bCtx.drawImage(im, 0, 0);
  if (desat > 0) { bCtx.globalCompositeOperation = 'saturation'; bCtx.globalAlpha = desat; bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, w, h); }
  bCtx.globalCompositeOperation = 'destination-in'; bCtx.globalAlpha = 1; bCtx.drawImage(im, 0, 0);
  if (dark > 0) { bCtx.globalCompositeOperation = 'source-atop'; bCtx.globalAlpha = dark; bCtx.fillStyle = PAL.ink; bCtx.fillRect(0, 0, w, h); }
  if (tintAmt > 0) { bCtx.globalCompositeOperation = 'source-atop'; bCtx.globalAlpha = tintAmt; bCtx.fillStyle = tint; bCtx.fillRect(0, 0, w, h); }
  bCtx.globalAlpha = 1; bCtx.globalCompositeOperation = 'source-over';
  if (glow > 0) for (let r = 18; r >= 4; r -= 4) disc(g, x, y + 2, r, PAL.decay, glow * 0.04);
  const dw = w * scale, dh = h * scale;
  g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = true;
  g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
  g.drawImage(bScr, -dw / 2, -dh / 2, dw, dh);
  g.restore();
}

// 物质向黑洞内落(螺旋)。
function inFall(g, t, o = {}) {
  const { n = 66, cx = W / 2, cy = H * 0.46, r0 = 130, color = PAL.decay, color2 = PAL.mag, seed = 0 } = o;
  for (let i = 0; i < n; i++) {
    const life = 1.1 + hash2(i, seed + 3) * 0.8;
    const u = frac(t / life + hash2(i, seed));
    const rr = r0 * (1 - u) + 3;
    const an = hash2(i, seed + 1) * TAU + u * 2.0;
    const x = cx + Math.cos(an) * rr, y = cy + Math.sin(an) * rr * 0.86;
    const a = (0.3 + 0.6 * hash2(i, seed + 2)) * Math.min(1, u * 6) * Math.min(1, (1 - u) * 4);
    rect(g, x, y, hash2(i, seed + 4) > 0.6 ? 2 : 1, 1, hash2(i, seed + 5) > 0.5 ? color : color2, a);
  }
}

// ═══════════════════════════════ SHOTS ═══════════════════════════════

// 117.50–119.746 · 「寒冬腊月，大雪纷飞」: 暴雪扑面, 崖缝被雪埋, 猛烈推镜。
function shotBlizzardOnset(g, t, lt) {
  coldSky(g, t, 0.7);
  for (let k = 0; k < 7; k++) { const u = frac(k / 7 + t * 0.22); const s = 0.25 + u * 1.3; rectO(g, Math.round(W / 2 - W * s / 2), Math.round(H / 2 - H * s / 2), Math.round(W * s), Math.round(H * s), k % 2 ? PAL.blue : PAL.mag, 0.16 * (1 - u), 1); }
  blizzard(g, t, { n: 120, alpha: 0.85, speed: 1.0, seed: 1, slant: 0.3 });
  windStreaks(g, t, { n: 36, alpha: 0.35, speed: 1.2 });
  frozenCrack(g, t, 118, 0.5 + easeOut(seg(lt, 0, 1.8)) * 0.5, 1, easeOut(seg(lt, 0.2, 1.6)));
  const ember = 1 - seg(lt, 0, 1.6);
  if (ember > 0.02) for (let r = 6; r >= 1; r--) disc(g, 118, 150, r, PAL.build, 0.05 * ember);
  particleField(g, t, { n: 60, mode: 'drift', color: PAL.snow, color2: PAL.build, spread: W * 0.55, size: 1, seed: 2 });
  foreSnow(g, t, 24, 1, 1.25);
  const shake = barHit(t);
  setCam({ zoom: 1.34 - 0.28 * easeOut(seg(lt, 0, 1.0)) + 0.02 * shake, cx: 246 + Math.round(wob(t, 0.5, 7)), cy: H * 0.5 });
}

// 119.746–121.952 · 暴雪升级: 每小节雪爆, 结霜逼近。
function shotSnowSurge(g, t, lt, dur) {
  coldSky(g, t, 0.8);
  blizzard(g, t, { n: 150, alpha: 1, speed: 1.3, seed: 3, slant: 0.34 });
  const burst = barHit(t);
  if (burst > 0.02) particleField(g, t, { n: Math.round(60 * burst), mode: 'burst', color: PAL.snow, color2: PAL.mag, spread: 90, cx: W / 2, cy: H * 0.4, size: 1, seed: 4, life: 0.8 });
  windStreaks(g, t, { n: 44, alpha: 0.45, speed: 1.6 });
  frozenCrack(g, t, 118, 1, 1, easeOut(seg(lt, 0, 1.4)));
  iceShards(g, t, { n: 20, seed: 5, alpha: 0.7 });
  frostEdges(g, t, easeOut(seg(lt, 0, 1.2)));
  ground(g, t, 3, 0.22);
  foreSnow(g, t, 26, 3, 1.4);
  setCam({ zoom: 1.08 + 0.06 * easeOut(seg(lt, 0, dur)) + 0.03 * burst, cx: 200 - Math.round(20 * easeOut(seg(lt, 0, dur))), cy: H * 0.5 });
}

// 121.952–123.276 · 「北风像狮子一样狂吼」I: 隧道狂风 + 狮头成形, 猛烈甩入。
function shotRoarI(g, t, lt, dur) {
  neonTunnel(g, t, { color: PAL.mag, color2: PAL.blue, speed: 0.6, n: 11 });
  blizzard(g, t, { n: 110, alpha: 0.8, speed: 1.5, seed: 6, slant: 0.4 });
  const open = 0.3 + 0.7 * easeOut(seg(lt, 0, dur * 0.7));
  drawLion(g, t, { cx: W * 0.4, cy: H * 0.42, open: open, alpha: 1, scale: 0.62 });
  windStreaks(g, t, { n: 40, alpha: 0.5, speed: 1.9 });
  particleField(g, t, { n: 70, mode: 'burst', color: PAL.snow, color2: PAL.mag, spread: 70, cx: W * 0.5, cy: H * 0.44, size: 1, seed: 7, life: 0.9 });
  const s = beatHit(t);
  setCam({ zoom: 1.5 - 0.34 * easeOut(seg(lt, 0, 0.6)) + 0.04 * s, cx: lerp(W * 0.7, W * 0.42, easeOut(seg(lt, 0, 0.8))) + Math.round(wob(t, 0.5, 8)), cy: H * 0.44 });
}

// 123.276–125.040 · 狂吼 II: 狮口大张 + 咆哮冲击波, 强力推近。
function shotRoarII(g, t, lt) {
  neonTunnel(g, t, { color: PAL.blue, color2: PAL.mag, speed: 0.85, n: 12 });
  blizzard(g, t, { n: 130, alpha: 0.9, speed: 1.7, seed: 8, slant: 0.42 });
  const open = 0.5 + 0.5 * Math.max(kick(t, 4), easeOut(seg(lt, 0, 0.5)));
  drawLion(g, t, { cx: W * 0.5, cy: H * 0.42, open: open, alpha: 1, scale: 0.72 });
  windStreaks(g, t, { n: 46, alpha: 0.55, speed: 2.1 });
  particleField(g, t, { n: 80, mode: 'burst', color: PAL.mag, color2: PAL.snow, spread: 80, cx: W * 0.5, cy: H * 0.44, size: 1, seed: 9, life: 1.0 });
  foreSnow(g, t, 22, 9, 1.6);
  const s = beatHit(t);
  setCam({ zoom: 1.12 + 0.22 * easeOut(seg(lt, 0, 0.8)) + 0.04 * s, cx: W * 0.5 + Math.round(wob(t, 0.6, 6)), cy: H * 0.43 });
}

// 125.040–126.805 · 崖缝冻成冰窖: 洞窟张开(拉远揭示)。
function shotIceCaveForm(g, t, lt) {
  coldSky(g, t, 0.5);
  const open = easeOut(seg(lt, 0.1, 1.4));
  caveInterior(g, t, { depth: 0.85 * open });
  blizzard(g, t, { n: 90, alpha: 0.55 * open, speed: 1.0, seed: 11, slant: 0.3 });
  char(g, 'squirrel', W / 2, H * 0.54, t, { mode: 'lazy', scale: 0.42, alpha: 0.85 * open });
  iceShards(g, t, { n: 16, seed: 12, alpha: 0.6 * open });
  caveRock(g, t, { open: open, alpha: 1, seed: 10, glowK: kick(t, 5) });
  setCam({ zoom: 1.24 - 0.22 * easeOut(seg(lt, 0, 1.2)), cx: W / 2, cy: H * 0.5 });
}

// 126.805–128.570 · 冰窖深处: 冰锥生长 + 寒号鸟微暗发抖。
function shotIceCaveDeep(g, t, lt, dur) {
  coldSky(g, t, 0.45);
  caveInterior(g, t, { depth: 0.9 });
  blizzard(g, t, { n: 70, alpha: 0.4, speed: 0.9, seed: 13, slant: 0.26 });
  const K = kick(t, 5);
  const jq = step(t, 12);
  const jx = Math.round((hash2(jq, 2) * 2 - 1) * (1 + 2 * K));
  ground(g, t, 14, 0.25);
  frostBird(g, W / 2 + jx, H * 0.54, t, { scale: 0.5, alpha: 0.95, dark: 0.1, tintAmt: 0.28, desat: 0.6, fps: 8 });
  iceShards(g, t, { n: 22, seed: 14, alpha: 0.7 });
  caveRock(g, t, { open: 1, alpha: 1, seed: 10, glowK: K });
  for (let r = 24; r >= 8; r -= 8) disc(g, W / 2, H * 0.5, r, PAL.decay, 0.03 + 0.04 * K);
  setCam({ zoom: 1.06 + 0.05 * easeOut(seg(lt, 0, dur)), cx: W / 2, cy: H * 0.52 });
}

// 128.570–130.335 · 最冷顶峰: 洞中巨狮狂吼 + 暴雪, 双线对撞(青绿余烬彻底熄灭)。
function shotRoarPeak(g, t, lt, dur) {
  coldSky(g, t, 0.55);
  caveInterior(g, t, { depth: 0.7 });
  blizzard(g, t, { n: 120, alpha: 0.8, speed: 1.6, seed: 15, slant: 0.42 });
  const open = 0.6 + 0.4 * Math.max(kick(t, 4), barHit(t));
  drawLion(g, t, { cx: W * 0.5, cy: H * 0.40, open: open, alpha: 0.9, scale: 0.95 });
  frostBird(g, W / 2, H * 0.58, t, { scale: 0.44, alpha: 0.9, dark: 0.16, tintAmt: 0.32, desat: 0.65, fps: 8 });
  iceShards(g, t, { n: 24, seed: 16, alpha: 0.8 });
  windStreaks(g, t, { n: 40, alpha: 0.5, speed: 2.0 });
  particleField(g, t, { n: 70, mode: 'burst', color: PAL.mag, color2: PAL.snow, spread: 90, cx: W / 2, cy: H * 0.44, size: 1, seed: 17, life: 0.9 });
  ground(g, t, 15, 0.24);
  caveRock(g, t, { open: 1, alpha: 1, seed: 10, glowK: barHit(t) });
  foreSnow(g, t, 22, 17, 1.7);
  const s = beatHit(t);
  setCam({ zoom: 1.14 + 0.10 * easeOut(seg(lt, 0, dur)) + 0.04 * s, cx: W / 2 + Math.round(wob(t, 0.7, 5)), cy: H * 0.46 });
}

// 130.335–132.099 · 「寒号鸟重复着哀号」: 特写, 变暗开始。
function shotLamentBegin(g, t, lt, dur) {
  const bh = barHit(t);
  coldSky(g, t, 0.7);
  blizzard(g, t, { n: 120, alpha: 0.85, speed: 1.05, seed: 20, slant: 0.3 });
  windStreaks(g, t, { n: 32, alpha: 0.35, speed: 1.2 });
  iceShards(g, t, { n: 18, seed: 21, alpha: 0.8 });
  ground(g, t, 22, 0.22);
  const jq = step(t, 12);
  const jx = Math.round((hash2(jq, 1) * 2 - 1) * (1 + 2 * bh));
  frostBird(g, W / 2 + jx, H * 0.5 + 2, t, { scale: 0.66, alpha: 1, dark: clamp(0.06 + 0.05 * seg(lt, 0, dur), 0, 0.4), tintAmt: 0.25, desat: 0.55, fps: 8 });
  foreSnow(g, t, 20, 3, 1.1);
  setCam({ zoom: 1.05 + 0.06 * easeOut(seg(lt, 0, dur)), cx: W / 2, cy: H * 0.5 });
}

// 132.099–134.305 · 发抖: 强烈抖动 + 逐帧下沉/变暗。
function shotShiver(g, t, lt, dur) {
  const K = kick(t, 5), bh = barHit(t);
  coldSky(g, t, 0.72);
  blizzard(g, t, { n: 130, alpha: 0.9, speed: 1.1, seed: 30, slant: 0.3 });
  const burst = recycle(t, 0.882, 0.1);
  if (burst > 0.02) particleField(g, t, { n: Math.round(44 * burst), mode: 'burst', color: PAL.snow, color2: PAL.cyan, spread: 60, cx: W / 2, cy: H * 0.44, size: 1, seed: 31, life: 0.6 });
  windStreaks(g, t, { n: 36, alpha: 0.4, speed: 1.35 });
  ground(g, t, 32, 0.24);
  const jq = step(t, 16);
  const amp = 2 + 5 * Math.max(burst, beatHit(t));
  const jx = Math.round((hash2(jq, 3) * 2 - 1) * amp), jy = Math.round((hash2(jq, 5) * 2 - 1) * amp);
  const P = lt / (dur || 1);
  const sink = easeIn(P) * 10;
  const dark = clamp(0.08 + 0.16 * P, 0, 0.5);
  for (let r = 18; r >= 6; r -= 6) disc(g, W / 2, H * 0.5 + sink, r, PAL.decay, 0.04 + 0.05 * K);
  frostBird(g, W / 2 + jx, H * 0.5 + sink + jy, t, { scale: 0.7, alpha: 1 - 0.2 * P, dark: dark, tintAmt: 0.2 + 0.2 * P, desat: 0.55 + 0.2 * P, fps: 8 });
  foreSnow(g, t, 22, 5, 1.2);
  setCam({ zoom: 1.08 + 0.06 * easeOut(P) + 0.02 * bh, cx: W / 2 + Math.round(wob(t, 0.3, 2)), cy: H * 0.5 + sink * 0.3 });
}

// 134.305–144.893 · 长哀号 1 (~10.6s): 一阵一阵发抖, 逐帧下沉/变暗。
function shotWail1(g, t, lt, dur) {
  const K = kick(t, 5), bh = barHit(t);
  const P = lt / (dur || 1);
  const q = step(lt, 7);
  coldSky(g, t, 0.72);
  for (let b = 0; b < 6; b++) { const yy = Math.round(H * (0.15 + b * 0.14) + noise1(b * 3.1 + t * 0.5, 43) * 10); rect(g, 0, yy, W, 1, PAL.snow, 0.04 + 0.05 * P); }
  blizzard(g, t, { n: 150, alpha: 0.95, speed: 1.3, seed: 40, slant: 0.3 });
  windStreaks(g, t, { n: 40, alpha: 0.4, speed: 1.5 });
  const burst = recycle(t, BAR, 0.14);
  if (burst > 0.02) particleField(g, t, { n: Math.round(50 * burst), mode: 'burst', color: PAL.snow, color2: PAL.mag, spread: 70, cx: W / 2, cy: H * 0.42, size: 1, seed: 41, life: 0.7 });
  ground(g, t, 41, 0.22);
  const jq = step(t, 16);
  const amp = 1.5 + 4.5 * Math.max(burst, beatHit(t) * 0.6);
  const jx = Math.round((hash2(jq, 3) * 2 - 1) * amp);
  const jy = Math.round((hash2(jq, 5) * 2 - 1) * amp);
  const sink = easeIn(P) * 14;
  const dark = clamp(q * 0.085, 0, 0.72);
  const scale = 0.78 - 0.18 * P;
  const alpha = 1 - 0.45 * P;
  for (let r = 22; r >= 6; r -= 6) disc(g, W / 2, H * 0.5 + sink, r, PAL.decay, 0.035 + 0.05 * K);
  frostBird(g, W / 2 + jx, H * 0.5 + sink + jy, t, { scale: scale, alpha: alpha, dark: dark, tintAmt: 0.2 + 0.35 * P, desat: 0.5 + 0.35 * P, fps: 8 });
  foreSnow(g, t, 30, 4, 1.35);
  frostEdges(g, t, 0.2 + 0.45 * P);
  setCam({ zoom: 1.03 + 0.10 * easeOut(P) + 0.02 * bh, cx: W / 2 + Math.round(wob(t, 0.25, 2)), cy: H * 0.5 + sink * 0.3 });
}

// 144.893–155.040 · 长哀号 2 (~10.1s): 更深/更暗, 黑洞成形, 寒号鸟被吸入/溶解。
function shotWail2(g, t, lt, dur) {
  const bh = barHit(t);
  const P = lt / (dur || 1);
  const q = step(lt, 7);
  coldSky(g, t, 0.55);
  rect(g, 0, 0, W, H, PAL.ink, 0.15 + 0.35 * P);
  blizzard(g, t, { n: 130, alpha: 0.85, speed: 1.05, seed: 60, slant: 0.28 });
  windStreaks(g, t, { n: 36, alpha: 0.34, speed: 1.3 });
  const coreR = 6 + 34 * easeIn(P);
  const holeR = 10 + 46 * easeOut(P);
  inFall(g, t, { n: 70, cx: W / 2, cy: H * 0.46, r0: 110, seed: 61 });
  for (let rr = holeR; rr > coreR * 0.8; rr -= 5) {
    const a = 0.06 + 0.10 * (1 - (rr - coreR) / (holeR - coreR + 1));
    for (let an = 0; an < TAU; an += 0.16) px(g, W / 2 + Math.cos(an) * rr, H * 0.46 + Math.sin(an) * rr * 0.86, mixCol(PAL.mag, PAL.decay, hash2(Math.round(rr), 1)), a);
  }
  disc(g, W / 2, H * 0.46, coreR, PAL.ink, 0.9);
  for (let r = Math.round(coreR) + 4; r >= Math.round(coreR); r--) disc(g, W / 2, H * 0.46, r, PAL.decay, 0.06);
  const burst = recycle(t, BAR, 0.14);
  const sink = easeIn(P) * 20;
  const scale = 0.7 - 0.34 * P;
  const dark = clamp(0.25 + q * 0.09, 0, 0.9);
  const alpha = Math.max(0, 1 - 0.75 * P);
  const jq = step(t, 14);
  const jx = Math.round((hash2(jq, 7) * 2 - 1) * (1 + 2 * burst));
  frostBird(g, W / 2 + jx, H * 0.5 + sink, t, { scale: scale, alpha: alpha, dark: dark, tintAmt: 0.3 + 0.4 * P, desat: 0.6 + 0.35 * P, fps: 8 });
  foreSnow(g, t, 26, 7, 1.15);
  frostEdges(g, t, 0.3 + 0.4 * P);
  setCam({ zoom: 1.14 - 0.12 * P + 0.02 * bh, cx: W / 2, cy: H * 0.5 + sink * 0.4 });
}

// 155.040–156.00 · 坍缩: 黑洞吸入收束, 品红余辉淡出, 缓慢拉远。
function shotCollapse(g, t, lt, dur) {
  const P = seg(lt, 0, dur || 0.96);
  coldSky(g, t, 0.4);
  rect(g, 0, 0, W, H, PAL.ink, 0.3 + 0.5 * P);
  blizzard(g, t, { n: 90, alpha: 0.6, speed: 0.9, seed: 80, slant: 0.25 });
  inFall(g, t, { n: 60, cx: W / 2, cy: H * 0.48, r0: 150, seed: 81 });
  const rr = lerp(60, 2, easeIn(P));
  for (let an = 0; an < TAU; an += 0.12) px(g, W / 2 + Math.cos(an) * rr, H * 0.48 + Math.sin(an) * rr * 0.86, mixCol(PAL.decay, PAL.white, 1 - P), 0.5 * (1 - P) + 0.2);
  disc(g, W / 2, H * 0.48, 4 + 30 * P, PAL.ink, 0.7 + 0.3 * P);
  disc(g, W / 2, H * 0.48, 3 + 10 * (1 - P), PAL.decay, 0.25 * (1 - P));
  setCam({ zoom: 1.12 - 0.10 * easeOut(P), cx: W / 2, cy: H * 0.5 });
}

export const CH05 = [
  [117.5, shotBlizzardOnset, { trans: 'cut' }],
  [CUT.t1, shotSnowSurge, { trans: 'dissolve', d: 0.4 }],
  [CUT.t2, shotRoarI, { trans: 'cut' }],
  [CUT.t3, shotRoarII, { trans: 'wipe', d: 0.35 }],
  [CUT.t4, shotIceCaveForm, { trans: 'ripple', d: 0.4 }],
  [CUT.t5, shotIceCaveDeep, { trans: 'cut' }],
  [CUT.t6, shotRoarPeak, { trans: 'blocks', d: 0.4 }],
  [CUT.t7, shotLamentBegin, { trans: 'cut' }],
  [CUT.t8, shotShiver, { trans: 'dissolve', d: 0.4 }],
  [CUT.t9, shotWail1, { trans: 'cut' }],
  [CUT.t10, shotWail2, { trans: 'cut' }],
  [CUT.t11, shotCollapse, { trans: 'dissolve', d: 0.5 }],
];
shots(CH05);
