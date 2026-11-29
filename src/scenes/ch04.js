// ch04.js — Verse 3 「劝告」(101.50–117.50s) · 对比蒙太奇(缓慢 / 反差)。
// 冷夜之后的清晨：风停、天转晴、太阳暖暖像春天(暖 amber/warm，A线 PAL.build)。
// 喜鹊飞到崖缝前苦劝「趁天晴，快做窝！」；寒号鸟伸伸懒腰「得过且过」(暗 + PAL.decay 微渗)。
// 契约：纯函数 of t；整帧绘制(含背景)；每镜 setCam 一次；禁 random/Date/跨帧状态。
// 切点吸附小节线(snapBar)；首镜严格 101.50 与 ch03 收束镜首尾相接；末镜止于 117.50。
import {
  W, H, PAL, shots, setCam, mixCol,
  clamp, seg, ease, easeOut, easeIn, wob, frac, hash2, noise1, noise2, bayer, lerp,
  rect, rectO, disc, line, px, char,
  voidSpace, neonGrid, cityPanorama, particleField, blockMatrix,
} from '../engine/engine.js';

import { beatPhase, snapBar } from '../timing';

// ── 小节线切点(全部吸附 bar) ──
const T0 = 101.5;            // 章节起点(与 ch03 收束镜相接)
const T1 = snapBar(103.9);   // 103.864
const T2 = snapBar(107.4);   // 107.393
const T3 = snapBar(109.2);   // 109.158
const T4 = snapBar(112.7);   // 112.687
const T5 = snapBar(116.2);   // 116.217
const TEND = 117.5;          // 章节终点(与 ch05 相接)

const HB = (t) => 1 - beatPhase(t); // 拍内脉冲(1→0)

// ───────────────────────── help: 暖晖天空 / 光 / 崖缝 ─────────────────────────
// 清晨天空：顶部冷靛 → 地平线暖金，warmth 控制暖度(0=冷夜残留, 1=暖春)。
function morningSky(g, warmth) {
  const bands = 30;
  const cold = mixCol(PAL.bg0, PAL.bg2, 0.55);
  const warmc = mixCol(PAL.amber, PAL.warm, 0.35);
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, (H / bands) * i, W, H / bands + 1, mixCol(cold, warmc, Math.pow(u, 2.4) * warmth), 1);
  }
}
function glowDisc(g, x, y, r, col, a) {
  for (let i = 4; i >= 1; i--) disc(g, x, y, r * 0.5 * i, col, a * (0.16 - i * 0.02));
}
function sunDisc(g, x, y, r, t, col) {
  const k = 0.5 + 0.5 * Math.sin(t * 0.5);
  for (let i = 5; i >= 1; i--) disc(g, x, y, r * 0.5 * i, col, 0.07 * (0.7 + 0.3 * k));
  disc(g, x, y, r, mixCol(col, PAL.white, 0.3), 0.95);
  disc(g, x, y, Math.max(1, r - 2), mixCol(PAL.warm, PAL.white, 0.25), 0.95);
}
// 暖色透视网格(不重绘背景，叠于现有画面之上)。
function warmGrid(g, t, o = {}) {
  const { color = PAL.amber, horizon = 0.66, speed = 16, alpha = 0.5 } = o;
  const hy = H * horizon;
  for (let k = -10; k <= 10; k++) line(g, W / 2 + k * 10, hy, W / 2 + k * 70, H, color, alpha * 0.4);
  for (let j = 0; j < 12; j++) { const u = frac(j / 12 + t * speed / 400); const y = hy + (H - hy) * (u * u); rect(g, 0, y, W, 1, color, alpha * (0.15 + 0.6 * u)); }
  rect(g, 0, hy - 1, W, 1, PAL.white, alpha * 0.3);
}
// 像素树(春意，呼应 ch02)。
function tree(g, x, baseY, s, t, col) {
  rect(g, x - 2 * s, baseY - 15 * s, 4 * s, 15 * s, mixCol(col, '#0a1a12', 0.55), 1);
  const cy = baseY - 19 * s;
  glowDisc(g, x, cy, 14 * s, col, 0.5);
  disc(g, x, cy, 9 * s, col, 0.92);
  disc(g, x - 6 * s, cy + 3 * s, 6 * s, col, 0.85);
  disc(g, x + 6 * s, cy + 3 * s, 6 * s, col, 0.85);
  disc(g, x, cy - 4 * s, 6 * s, mixCol(col, PAL.white, 0.25), 0.8);
}
// 崖体块(噪声顶缘 + 暖边光)。
function cliffBlock(g, x, y, w, h, t, rim) {
  for (let i = 0; i < w; i++) {
    const top = Math.round(y + noise1(i * 0.09, 7) * 14);
    rect(g, x + i, top, 1, y + h - top, mixCol(PAL.bg0, '#0a0f1c', 0.7), 1);
    px(g, x + i, top, rim, (0.35 + 0.25 * Math.sin(i * 0.25 + t * 1.1)));
  }
}
// 崖缝：上下唇噪声起伏 + 边缘光(与 ch02 crack 呼应)。
function crevice(g, x, y, w, h, t, glow) {
  for (let i = 0; i < w; i++) {
    const top = Math.round(y + noise2(i * 0.18, 0, 3) * 6);
    const bot = Math.round(y + h - noise2(i * 0.2, 5, 4) * 7);
    if (bot <= top) continue;
    rect(g, x + i, top, 1, bot - top, '#06080f', 1);
    rect(g, x + i, top + 3, 1, Math.max(0, bot - top - 6), '#03050b', 1);
    const a = (0.18 + 0.32 * noise2(i * 0.3, 9, 2)) * (0.7 + 0.3 * Math.sin(t * 1.3 + i * 0.28));
    px(g, x + i, top - 1, glow, a);
    px(g, x + i, top, glow, a * 0.6);
  }
}
// 像素对话框(不写字幕；声波条随节拍跳动)。
function bubble(g, x, y, w, h, tail, col, a, t) {
  rect(g, x, y, w, h, PAL.ink, 0.82 * a);
  rectO(g, x, y, w, h, col, a, 1);
  rect(g, x + 1, y + 1, w - 2, 1, mixCol(col, PAL.white, 0.5), a * 0.7);
  const bars = Math.max(4, Math.floor((w - 16) / 10));
  for (let i = 0; i < bars; i++) {
    const hh = 3 + Math.abs(Math.sin(t * 6 + i * 0.7)) * 7;
    rect(g, x + 8 + i * 10, y + h / 2 - hh / 2, 3, hh, mixCol(col, PAL.white, 0.45), a * 0.9);
  }
  for (let k = 0; k < 5; k++) {
    if (tail === 'left') rect(g, x - k, y + h - 12 + k * 2, 1, 2, col, a);
    else rect(g, x + w + k, y + h - 12 + k * 2, 1, 2, col, a);
  }
}
function rim(g, cx, cy, r, col, a) { for (let i = 0; i < 3; i++) disc(g, cx, cy, r + i * 3, col, a * (0.16 - i * 0.04)); }
// 顶部/底部品红抖动渗入(B线 decay 微渗，呼应「得过且过」)。
function decayEdges(g, p, a = 0.5) {
  if (p <= 0) return;
  for (let d = 0; d < 8; d++) {
    const aa = p * (1 - d / 8) * a;
    for (let x = 0; x < W; x++) {
      if (bayer(x, d) < aa) px(g, x, d, PAL.decay);
      if (bayer(x, H - 1 - d) < aa * 0.8) px(g, x, H - 1 - d, PAL.decay);
    }
  }
}

// ═══════════════════════════════ SHOTS ═══════════════════════════════

// 101.50–103.864 · 「第二天清早风停了」冷夜退去：寒风雪痕渐止，暖光自地平线渗入。
function shotClear(g, t, lt, dur) {
  const p = easeOut(seg(lt, 0, dur || 2.36));
  morningSky(g, 0.28 + 0.5 * p);
  // 残余寒风痕(渐止)
  const fade = 1 - easeOut(seg(lt, 0, 1.5));
  for (let i = 0; i < 24; i++) {
    const y = Math.floor(hash2(i, 11) * H);
    const len = 6 + hash2(i, 12) * 20;
    const x = ((hash2(i, 13) * W + t * (70 + hash2(i, 14) * 150)) % (W + len)) - len;
    rect(g, x, y, len, 1, PAL.snow, 0.26 * fade * (0.4 + 0.6 * hash2(i, 15)));
  }
  // 落定尘埃/残雪
  particleField(g, t, { n: 36, mode: 'drift', color: PAL.snow, color2: PAL.warm, spread: W * 0.5, size: 1, seed: 1 });
  // 低垂暖阳自崖后升起
  const hb = HB(t);
  const sy = H * 0.54 - 5 * p;
  sunDisc(g, W * 0.72, sy, 8 + 4 * p, t, PAL.amber);
  rect(g, 0, sy + 10, W, 1, PAL.warm, 0.25 * p);
  // 暖光地平带
  for (let r = 3; r >= 1; r--) rect(g, 0, H * 0.72 - r, W, r, PAL.warm, 0.04 * p);
  rect(g, 0, H * 0.74, W, H * 0.26, mixCol(PAL.bg1, PAL.amber, 0.12), 0.4 * p + 0.05 * hb * p);
  setCam({ zoom: 1.04 + 0.05 * p, cx: W * 0.56, cy: H * 0.52 });
  void TEND;
}

// 103.864–107.393 · 「太阳暖暖像春天」暖阳广角：暖网格 + 暖色山谷全景 + 春树。
function shotWarmSun(g, t, lt, dur) {
  neonGrid(g, t, { color: PAL.amber, horizon: 0.60, speed: 16, alpha: 0.55 });
  rect(g, 0, 0, W, H * 0.60, mixCol(PAL.bg1, PAL.amber, 0.22), 0.55); // 暖霞
  g.globalAlpha = 0.6;
  cityPanorama(g, t, { par: 0.5, palette: [mixCol(PAL.vio, PAL.amber, 0.5), PAL.amber, PAL.orange], seed: 4, base: 0.60 });
  g.globalAlpha = 1;
  const hb = HB(t);
  sunDisc(g, W * 0.30, H * 0.30, 12 + hb, t, PAL.amber);
  particleField(g, t, { n: 80, mode: 'drift', color: PAL.warm, color2: PAL.amber, spread: W * 0.55, size: 1, seed: 2 });
  tree(g, W * 0.72, H * 0.72, 0.7, t, mixCol(PAL.lime, PAL.build, 0.4));
  tree(g, W * 0.84, H * 0.74, 0.5, t, PAL.build);
  setCam({ zoom: 1.03 + 0.05 * easeOut(seg(lt, 0, dur || 3.5)), cx: W * 0.44, cy: H * 0.46 });
}

// 107.393–109.158 · 「喜鹊来到崖缝前」喜鹊右→左飞向崖缝(上方崖体 + 暖网格)。
function shotMagpieArrives(g, t, lt, dur) {
  morningSky(g, 0.85);
  warmGrid(g, t, { color: PAL.amber, horizon: 0.70, speed: 14, alpha: 0.4 });
  cliffBlock(g, 0, 46, 200, 140, t, mixCol(PAL.amber, PAL.warm, 0.4));
  crevice(g, 22, 96, 130, 58, t, PAL.build);
  particleField(g, t, { n: 44, mode: 'drift', color: PAL.warm, color2: PAL.build, spread: W * 0.5, size: 1, seed: 3 });
  const p = ease(seg(lt, 0, (dur || 1.765) * 0.85));
  const mx = Math.round(lerp(W + 30, 104, p));
  const my = Math.round(96 + wob(t, 1.6, 5));
  rim(g, mx, my, 18, PAL.build, 0.3 + 0.2 * HB(t));
  char(g, 'magpie', mx, my, t, { mode: 'fly', scale: 0.5, flip: false, smooth: false, fps: 10 });
  setCam({ zoom: 1.03 + 0.04 * p, cx: lerp(W * 0.62, W * 0.34, p), cy: H * 0.5 });
}

// 109.158–112.687 · 「喜鹊崖缝前劝他」喜鹊正脸朝右苦劝 + 像素对话框 + A线青绿方块电火花。
function shotMagpieUrge(g, t, lt, dur) {
  blockMatrix(g, t, { n: 22, color: PAL.build, seed: 6 });
  rect(g, 0, 0, W, H, mixCol(PAL.bg0, PAL.amber, 0.16), 0.45); // 暖底
  crevice(g, -12, 120, W + 24, 58, t, PAL.build);
  const speak = easeOut(seg(lt, 0.2, 0.7));
  const hb = HB(t);
  glowDisc(g, W * 0.34, 132, 44, PAL.build, 0.34 * speak + 0.1 * hb * speak);
  rim(g, W * 0.34, 132, 24, PAL.build, (0.4 + 0.3 * hb) * speak);
  char(g, 'magpie', W * 0.34, 130 + wob(t, 2.2, 2), t, { mode: 'talk', scale: 0.66, flip: true, smooth: false });
  bubble(g, W * 0.50, 42, 168, 40, 'left', PAL.build, 0.9 * speak, t);
  particleField(g, t, { n: 34, mode: 'drift', color: PAL.build, color2: PAL.warm, spread: W * 0.45, size: 1, seed: 5 });
  setCam({ zoom: 1.05, cx: W * 0.44, cy: H * 0.5 });
  void dur; void TEND;
}

// 112.687–116.217 · 「寒号鸟伸伸懒腰答道」暖光下沉、寒号鸟懒躺伸腰 + 边缘品红渗入。
function shotSquirrelReplies(g, t, lt, dur) {
  voidSpace(g, t, { density: 0.9, grid: false, tint: mixCol(PAL.bg1, PAL.decay, 0.14) });
  // 暖光自上方洒落(得过且过的安逸假象) — 柔光池，避免横条 HUD 感
  for (let i = 6; i >= 1; i--) disc(g, W * 0.5, 34, i * 30, mixCol(PAL.amber, PAL.bg1, 0.28), 0.05);
  crevice(g, -12, 120, W + 24, 72, t, PAL.decay);
  const stretch = Math.sin(clamp(seg(lt, 0.15, 1.2)) * Math.PI); // 先伸腰后落回
  const hb = HB(t);
  rim(g, W * 0.5, 158, 30, mixCol(PAL.warm, PAL.decay, 0.4), 0.28 + 0.18 * stretch + 0.1 * hb);
  char(g, 'squirrel', W * 0.5, 160 + wob(t, 0.6, 1) - stretch * 2, t, { mode: 'lazy', scale: 0.62 + 0.03 * stretch, smooth: false });
  // 伸腰提示弧线
  if (stretch > 0.05) {
    for (let i = -3; i <= 3; i++) px(g, W * 0.5 + i * 12, 130 - Math.round(stretch * 5), mixCol(PAL.warm, PAL.white, 0.3), stretch * 0.6);
  }
  particleField(g, t, { n: 46, mode: 'drift', color: mixCol(PAL.warm, PAL.decay, 0.35), color2: PAL.decay, spread: W * 0.5, size: 1, seed: 7 });
  decayEdges(g, easeIn(seg(lt, 0.4, dur || 3.53)) * 0.5, 0.5); // 边缘品红渗入
  setCam({ zoom: 1.02 + 0.03 * easeOut(seg(lt, 0, dur || 3.53)), cx: W * 0.5, cy: H * 0.56 });
}

// 116.217–117.50 · 收束「得过且过」：暖意虚掩下沉，喜鹊无奈离去，decay 扩散。
function shotComplacent(g, t, lt, dur) {
  voidSpace(g, t, { density: 0.8, grid: false, tint: mixCol(PAL.bg1, PAL.decay, 0.2) });
  // 残余暖斑(强弩之末)
  const k = Math.abs(Math.sin(t * 0.8));
  disc(g, W * 0.5, 60, 26 + 4 * k, mixCol(PAL.amber, PAL.bg1, 0.5), 0.18 * k);
  const sink = easeIn(seg(lt, 0, dur || 1.28)) * 5;
  crevice(g, -12, 128, W + 24, 66, t, PAL.decay);
  rim(g, W * 0.5, 158 + sink, 26, PAL.decay, 0.3);
  char(g, 'squirrel', W * 0.5, 160 + sink, t, { mode: 'lazy', scale: 0.56, smooth: false });
  // 喜鹊无奈右飞离去(小)
  const mx = Math.round(lerp(W * 0.72, W + 24, ease(seg(lt, 0, dur || 1.28))));
  char(g, 'magpie', mx, 66 + wob(t, 1.4, 4), t, { mode: 'fly', scale: 0.3, flip: true, smooth: false, fps: 10 });
  particleField(g, t, { n: 40, mode: 'drift', color: PAL.decay, color2: mixCol(PAL.warm, PAL.decay, 0.4), spread: W * 0.55, size: 1, seed: 9 });
  decayEdges(g, 0.4 + 0.2 * easeOut(seg(lt, 0, dur || 1.28)), 0.5);
  setCam({ zoom: 1.04 - 0.02 * easeOut(seg(lt, 0, dur || 1.28)), cx: W * 0.5, cy: H * 0.52 });
}

export const CH04 = [
  [T0, shotClear, { trans: 'dissolve', d: 0.5 }],
  [T1, shotWarmSun, { trans: 'dissolve', d: 0.5 }],
  [T2, shotMagpieArrives, { trans: 'wipe', d: 0.4 }],
  [T3, shotMagpieUrge, { trans: 'cut' }],
  [T4, shotSquirrelReplies, { trans: 'dissolve', d: 0.45 }],
  [T5, shotComplacent, { trans: 'ripple', d: 0.4 }],
];
shots(CH04);
