// ch02.js — Verse 2 「对白」(44.50–75.50s) · 对比 / 平行蒙太奇
// A线(青绿 build) = 喜鹊忙碌做窝；B线(品红 decay) = 寒号鸟懒散睡觉。
// 分屏 / 双浮窗并置 + 像素角色(magpie talk / squirrel lazy) + 像素对话框。
// 契约：一切画面为全局时间 t 的纯函数；整帧绘制(含背景)；节拍硬切(snapBar)。
// 只新建本文件，不改任何共享层。
import {
  W, H, TAU, PAL, shots, setCam, mixCol,
  clamp, lerp, seg, ease, easeOut, easeIn, wob, frac, hash2, noise2,
  rect, rectO, disc, line, px, char,
  voidSpace, neonGrid, particleField, blockMatrix,
} from '../engine/engine.js';
import { snapBar } from '../timing';

// ── shot 起点(全部吸附小节线) ──
const T0 = 44.5;
const T1 = snapBar(49.6);
const T2 = snapBar(54.894);
const T3 = snapBar(58.423);
const T4 = snapBar(63.0);
const T5 = snapBar(67.246);
const T6 = snapBar(70.5);

// ───────────────────────── helpers ─────────────────────────
// 无 clip 原语 → 用 ctx 裁剪把场景池内容限制在矩形内。
function clipRect(g, x, y, w, h, fn) {
  g.save();
  g.beginPath();
  g.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  g.clip();
  fn();
  g.restore();
}
function skyBands(g, x, y, w, h, tint) {
  const bands = 8;
  for (let i = 0; i < bands; i++)
    rect(g, x, y + (h * i) / bands, w, h / bands + 1, mixCol(PAL.bg0, tint, (i / (bands - 1)) ** 1.25), 0.95);
}
function glowDisc(g, x, y, r, col, a) {
  for (let i = 4; i >= 1; i--) disc(g, x, y, r * 0.5 * i, col, a * (0.16 - i * 0.02));
}
function sun(g, x, y, r, t, col) {
  const k = 0.5 + 0.5 * Math.abs(Math.sin(t * 0.6));
  glowDisc(g, x, y, r * 1.9, col, 0.55 + 0.25 * k);
  disc(g, x, y, r, mixCol(col, PAL.white, 0.35), 0.95);
  disc(g, x, y, Math.max(1, r - 2), mixCol(PAL.warm, PAL.white, 0.2), 0.95);
}
function tree(g, x, baseY, s, t, col) {
  rect(g, x - 2 * s, baseY - 15 * s, 4 * s, 15 * s, mixCol(col, '#0a1a12', 0.55), 1);
  const cy = baseY - 19 * s;
  glowDisc(g, x, cy, 14 * s, col, 0.5);
  disc(g, x, cy, 9 * s, col, 0.92);
  disc(g, x - 6 * s, cy + 3 * s, 6 * s, col, 0.85);
  disc(g, x + 6 * s, cy + 3 * s, 6 * s, col, 0.85);
  disc(g, x, cy - 4 * s, 6 * s, mixCol(col, PAL.white, 0.25), 0.8);
}
// 崖缝：上下唇用噪声起伏，只在上唇描品红边光 → 洞口感，而非方框。
function crack(g, x, y, w, h, t) {
  for (let i = 0; i < w; i++) {
    const top = Math.round(y + noise2(i * 0.18, 0, 3) * 6);
    const bot = Math.round(y + h - noise2(i * 0.2, 5, 4) * 7);
    if (bot <= top) continue;
    rect(g, x + i, top, 1, bot - top, '#06080f', 1);
    rect(g, x + i, top + 3, 1, Math.max(0, bot - top - 6), '#03050b', 1);
    const rimA = (0.18 + 0.35 * noise2(i * 0.3, 9, 2)) * (0.75 + 0.25 * Math.sin(t * 1.6 + i * 0.3));
    px(g, x + i, top - 1, PAL.decay, rimA);
    px(g, x + i, top, PAL.decay, rimA * 0.6);
    if (i % 7 === 0) px(g, x + i, bot - 1, PAL.decay, 0.2);
  }
}
// 像素对话框(无文字，靠 overline 出字幕)；内部声波条随节拍跳动。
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
function rim(g, cx, cy, r, col, a) {
  for (let i = 0; i < 3; i++) disc(g, cx, cy, r + i * 3, col, a * (0.16 - i * 0.04));
}
function bang(g, x, y, col, a) {
  rect(g, x, y, 3, 11, col, a);
  rect(g, x, y + 14, 3, 3, col, a);
}
// 浮窗边框(只有描边+角标，不填充，避免压暗内容)
function panelFrame(g, x, y, w, h, col, a) {
  rectO(g, x, y, w, h, col, a, 1);
  rect(g, x, y, w, 2, col, a * 0.9);
  rect(g, x - 2, y - 2, 5, 2, col, a); rect(g, x - 2, y - 2, 2, 5, col, a);
  rect(g, x + w - 3, y - 2, 5, 2, col, a); rect(g, x + w - 3, y - 2, 2, 5, col, a);
  rect(g, x - 2, y + h, 5, 2, col, a); rect(g, x - 2, y + h - 3, 2, 5, col, a);
  rect(g, x + w - 3, y + h, 5, 2, col, a); rect(g, x + w - 3, y + h - 3, 2, 5, col, a);
}

// ── S0 · 44.50–「有一天天气晴朗，喜鹊一早飞出去」── 双浮窗建立：左 A 杨树，右 B 崖缝
function shotSplitDawn(g, t, lt, dur) {
  voidSpace(g, t, { density: 1, grid: false, tint: mixCol(PAL.bg1, PAL.amber, 0.06) });
  sun(g, W / 2, 30, 13, t, PAL.amber);
  const e = easeOut(seg(lt, 0, 0.5));
  const yoff = (1 - e) * 8;

  const LX = 20, LY = 44 + yoff, LW = 200, LH = 172;
  clipRect(g, LX, LY, LW, LH, () => {
    skyBands(g, LX, LY, LW, LH, mixCol(PAL.bg1, PAL.build, 0.12));
    rect(g, LX, LY + LH - 30, LW, 30, mixCol(PAL.bg0, PAL.build, 0.1), 0.9);
    tree(g, LX + 52, LY + LH - 28, 0.85, t, PAL.build);
    const fp = easeIn(seg(lt, 0.3, 2.8));
    const mx = lerp(LX + 172, LX + 36, fp);
    const my = LY + 70 + wob(t, 1.4, 5);
    char(g, 'magpie', mx, my, t, { mode: 'fly', scale: 0.5, smooth: false });
    for (let i = 0; i < 14; i++) {
      const u = frac(t * 0.5 + hash2(i, 3));
      px(g, LX + hash2(i, 4) * LW, LY + 40 + u * 80, PAL.build, 0.25 * (1 - u));
    }
  });
  panelFrame(g, LX, LY, LW, LH, PAL.build, 0.85);

  const RX = 260, RY = 44 + yoff, RW = 200, RH = 172;
  clipRect(g, RX, RY, RW, RH, () => {
    skyBands(g, RX, RY, RW, RH, mixCol(PAL.bg1, PAL.decay, 0.12));
    rect(g, RX, RY + RH - 34, RW, 34, mixCol(PAL.bg0, PAL.decay, 0.1), 0.9);
    crack(g, RX + 30, RY + 52, 140, 86, t);
    const sink = easeIn(seg(lt, 0, 3)) * 6;
    char(g, 'squirrel', RX + 100, RY + 96 + sink, t, { mode: 'lazy', scale: 0.5, smooth: false });
    for (let i = 0; i < 12; i++) {
      const u = frac(t * 0.3 * (0.5 + hash2(i, 5)) + hash2(i, 6));
      px(g, RX + hash2(i, 7) * RW, RY + u * RH, PAL.decay, 0.3 * (1 - u));
    }
  });
  panelFrame(g, RX, RY, RW, RH, PAL.decay, 0.85);

  setCam({ zoom: 1.0 + 0.04 * easeOut(seg(lt, 0, 4.6)), cx: W / 2, cy: H * 0.46 });
}

// ── S1 · T1–「东寻西找衔回枯草，忙着做窝准备过冬」── A 线构建满屏：方块矩阵+粒子汇聚+搭窝
function shotBuild(g, t, lt, dur) {
  neonGrid(g, t, { color: PAL.build, horizon: 0.44, speed: 20, alpha: 0.45 });
  blockMatrix(g, t, { n: 34, color: PAL.build, seed: 5, spin: 0.4 });
  glowDisc(g, W * 0.75, H * 0.3, 60, PAL.build, 0.25);
  particleField(g, t, { n: 110, mode: 'converge', color: PAL.build, color2: PAL.teal, cx: W * 0.72, cy: H * 0.48, spread: 150, size: 1 });

  const p = easeOut(seg(lt, 0.5, 4.4));
  const nestX = W * 0.72, nestY = H * 0.52;
  // 悬浮枯草向窝汇聚
  for (let i = 0; i < 30; i++) {
    const life = 1.7;
    const u = frac((t - hash2(i, 7) * life) / life);
    const ang = hash2(i, 8) * TAU;
    const sx = nestX + Math.cos(ang) * (46 + hash2(i, 9) * 48);
    const sy = nestY + Math.sin(ang) * (24 + hash2(i, 10) * 26);
    rect(g, lerp(sx, nestX, easeIn(u)), lerp(sy, nestY, easeIn(u)), 2, 1, PAL.build, Math.sin(u * Math.PI) * 0.9);
  }
  // 窝逐渐成形
  const n = Math.round(70 * clamp(p + 0.15));
  for (let i = 0; i < n; i++) {
    const ang = hash2(i, 13) * TAU, r = 3 + hash2(i, 14) * 12 * (p + 0.3);
    rect(g, nestX + Math.cos(ang) * r, nestY + Math.sin(ang) * r * 0.6, 2, 1,
      hash2(i, 15) > 0.5 ? PAL.build : mixCol(PAL.build, '#20301c', 0.5), 0.9);
  }
  // 喜鹊衔草飞回(左→右)
  const fx = lerp(-30, W + 30, ease(seg(lt, 0.2, 5.2)));
  char(g, 'magpie', fx, 86 + wob(t, 0.9, 9), t, { mode: 'fly', scale: 0.55, flip: true, smooth: false });

  setCam({ zoom: 1.0 + 0.06 * easeOut(seg(lt, 0, 5.3)), cx: W * 0.6, cy: H * 0.5 });
}

// ── S2 · T2–「寒号鸟却整天出去玩，累了就回来睡觉」── B 线懒散满屏
function shotLazy(g, t, lt, dur) {
  voidSpace(g, t, { density: 1, grid: false, tint: mixCol(PAL.bg1, PAL.decay, 0.14) });
  particleField(g, t, { n: 80, mode: 'drift', color: PAL.decay, color2: PAL.mag, spread: W * 0.5, size: 1 });
  crack(g, W * 0.5 - 150, 150, 300, 70, t);

  const sink = easeIn(seg(lt, 0, 3.4)) * 12;
  const sqx = W * 0.5, sqy = 188 + sink;
  rim(g, sqx, sqy, 26, PAL.decay, 0.4 * (0.5 + 0.5 * Math.sin(t * 1.2)));
  char(g, 'squirrel', sqx, sqy, t, { mode: 'lazy', scale: 0.62, smooth: false });
  // 呼噜泡上升
  for (let i = 0; i < 3; i++) {
    const u = frac(t * 0.35 + i / 3);
    const s = 2 + Math.round(u * 3);
    rectO(g, sqx + 18 + u * 14, sqy - 24 - u * 30, s + 2, s + 2, PAL.decay, (1 - u) * 0.5, 1);
  }
  setCam({ zoom: 1.02, cx: sqx, cy: H * 0.56 });
}

// ── S3 · T3–「喜鹊说：…别睡了！天气暖和，赶快做窝！」── 左亮右暗，喜鹊开口
function shotMagpieSpeak(g, t, lt, dur) {
  voidSpace(g, t, { density: 1, grid: false, tint: PAL.bg1 });
  const mid = W / 2;
  clipRect(g, 0, 0, mid, H, () => {
    skyBands(g, 0, 0, mid, H, mixCol(PAL.bg2, PAL.build, 0.16));
    for (let i = 0; i < 6; i++) line(g, mid, 60, 0, 34 + i * 34, mixCol(PAL.build, PAL.white, 0.3), 0.06);
    glowDisc(g, mid - 10, 120, 90, PAL.warm, 0.5);
    rim(g, 120, 146, 30, PAL.build, 0.5 * (0.5 + 0.5 * Math.sin(t * 3 + 1)));
    char(g, 'magpie', 120, 140 + wob(t, 2.2, 2), t, { mode: 'talk', scale: 0.7, flip: true, smooth: false });
  });
  clipRect(g, mid, 0, mid, H, () => {
    skyBands(g, mid, 0, mid, H, mixCol(PAL.bg0, PAL.decay, 0.14));
    crack(g, mid + 30, 150, 170, 66, t);
    char(g, 'squirrel', mid + 120, 194, t, { mode: 'lazy', scale: 0.5, smooth: false });
  });
  rect(g, mid - 1, 0, 2, H, mixCol(PAL.build, PAL.decay, 0.5), 0.6);
  bubble(g, mid + 24, 54, 176, 46, 'left', PAL.build, 0.9 * easeOut(seg(lt, 0.25, 0.9)), t);
  setCam({ zoom: 1.0 + 0.03 * easeOut(seg(lt, 0, 5)), cx: mid * 0.95, cy: H * 0.5 });
}

// ── S4 · T4–「别睡了！天气暖和，赶快做窝！」── 对比保持：喜鹊催，寒号鸟不醒
function shotContrast(g, t, lt, dur) {
  const mid = W / 2;
  voidSpace(g, t, { density: 1, grid: false, tint: PAL.bg1 });
  clipRect(g, 0, 0, mid, H, () => {
    skyBands(g, 0, 0, mid, H, mixCol(PAL.bg2, PAL.build, 0.2));
    glowDisc(g, mid - 20, 120, 100, PAL.build, 0.45);
    rim(g, 120, 144, 28 + (0.5 + 0.5 * Math.sin(t * 4)) * 4, PAL.build, 0.5);
    char(g, 'magpie', 120, 140 + wob(t, 2.4, 2), t, { mode: 'talk', scale: 0.72, flip: true, smooth: false });
  });
  clipRect(g, mid, 0, mid, H, () => {
    skyBands(g, mid, 0, mid, H, mixCol(PAL.bg0, PAL.decay, 0.16));
    crack(g, mid + 26, 148, 180, 68, t);
    char(g, 'squirrel', mid + 120, 194, t, { mode: 'lazy', scale: 0.52, smooth: false });
    bang(g, mid + 168, 132, PAL.red, 0.4 + 0.6 * Math.abs(Math.sin(t * 3)));
  });
  rect(g, mid - 1, 0, 2, H, mixCol(PAL.build, PAL.decay, 0.5), 0.6);
  bubble(g, mid + 30, 60, 150, 30, 'left', PAL.build, 0.5 + 0.4 * Math.abs(Math.sin(t * 2)), t);
  setCam({ zoom: 1.02 + 0.02 * easeOut(seg(lt, 0, 3.5)), cx: W / 2, cy: H * 0.5 });
}

// ── S5 · T5–「寒号鸟躺在崖缝里说：傻喜鹊，不要吵！」── 右暗内景，寒号鸟开口
function shotSquirrelSpeak(g, t, lt, dur) {
  voidSpace(g, t, { density: 1, grid: false, tint: mixCol(PAL.bg1, PAL.decay, 0.16) });
  const mid = W * 0.46;
  clipRect(g, 0, 0, mid, H, () => {
    skyBands(g, 0, 0, mid, H, mixCol(PAL.bg0, PAL.decay, 0.12));
    crack(g, 10, 150, mid - 24, 70, t);
    for (let i = 0; i < 10; i++) {
      const u = frac(t * 0.3 + hash2(i, 4));
      px(g, hash2(i, 5) * mid, 60 + u * 120, PAL.decay, 0.3 * (1 - u));
    }
  });
  clipRect(g, mid, 0, W - mid, H, () => {
    skyBands(g, mid, 0, W - mid, H, mixCol(PAL.bg2, PAL.decay, 0.18));
    glowDisc(g, mid + 70, 130, 80, PAL.mag, 0.35);
    rim(g, mid + 90, 150, 32, PAL.decay, 0.5 * (0.5 + 0.5 * Math.sin(t * 2.5)));
    char(g, 'squirrel', mid + 90, 146 + wob(t, 1.8, 2), t, { mode: 'lazy', scale: 0.66, smooth: false });
  });
  rect(g, mid - 1, 0, 2, H, PAL.decay, 0.5);
  bubble(g, mid - 186, 50, 176, 44, 'right', PAL.decay, 0.9 * easeOut(seg(lt, 0.25, 0.9)), t);
  setCam({ zoom: 1.0 + 0.03 * easeOut(seg(lt, 0, 3.5)), cx: W * 0.56, cy: H * 0.5 });
}

// ── S6 · T6–「太阳高照，正好睡觉！」── 收束：双浮窗书挡(呼应 S0)，左忙右睡，日头高照
function shotBookend(g, t, lt, dur) {
  voidSpace(g, t, { density: 1, grid: false, tint: mixCol(PAL.bg1, PAL.amber, 0.06) });
  sun(g, W / 2, 34, 15, t, PAL.amber);

  const LX = 20, LY = 48, LW = 200, LH = 168;
  clipRect(g, LX, LY, LW, LH, () => {
    skyBands(g, LX, LY, LW, LH, mixCol(PAL.bg1, PAL.build, 0.12));
    rect(g, LX, LY + LH - 28, LW, 28, mixCol(PAL.bg0, PAL.build, 0.1), 0.9);
    tree(g, LX + 70, LY + LH - 26, 0.8, t, PAL.build);
    char(g, 'magpie', LX + 95 + wob(t, 0.7, 4), LY + 70 + wob(t, 1.1, 4), t, { mode: 'fly', scale: 0.5, flip: true, smooth: false });
    const p = easeOut(seg(lt, 0.2, 2.5));
    for (let i = 0; i < Math.round(40 * (p + 0.3)); i++) {
      const a = hash2(i, 13) * TAU, r = 3 + hash2(i, 14) * 10;
      rect(g, LX + 150 + Math.cos(a) * r, LY + 118 + Math.sin(a) * r * 0.6, 2, 1, PAL.build, 0.9);
    }
  });
  panelFrame(g, LX, LY, LW, LH, PAL.build, 0.85);

  const RX = 260, RY = 48, RW = 200, RH = 168;
  clipRect(g, RX, RY, RW, RH, () => {
    skyBands(g, RX, RY, RW, RH, mixCol(PAL.bg1, PAL.decay, 0.12));
    rect(g, RX, RY + RH - 30, RW, 30, mixCol(PAL.bg0, PAL.decay, 0.1), 0.9);
    crack(g, RX + 30, RY + 54, 140, 84, t);
    char(g, 'squirrel', RX + 100, RY + 98, t, { mode: 'lazy', scale: 0.52, smooth: false });
    for (let i = 0; i < 3; i++) {
      const u = frac(t * 0.35 + i / 3);
      rectO(g, RX + 120 + u * 16, RY + 70 - u * 26, 2 + Math.round(u * 3), 2 + Math.round(u * 3), PAL.decay, (1 - u) * 0.5, 1);
    }
  });
  panelFrame(g, RX, RY, RW, RH, PAL.decay, 0.85);

  setCam({ zoom: 1.04 - 0.03 * easeOut(seg(lt, 0, 5)), cx: W / 2, cy: H * 0.48 });
}

export const CH02 = [
  [T0, shotSplitDawn, { trans: 'dissolve', d: 0.5 }],
  [T1, shotBuild, { trans: 'wipe', d: 0.45 }],
  [T2, shotLazy, { trans: 'dissolve', d: 0.45 }],
  [T3, shotMagpieSpeak, { trans: 'ripple', d: 0.5 }],
  [T4, shotContrast, { trans: 'wipe', d: 0.45 }],
  [T5, shotSquirrelSpeak, { trans: 'dissolve', d: 0.45 }],
  [T6, shotBookend, { trans: 'blocks', d: 0.5 }],
];
shots(CH02);
