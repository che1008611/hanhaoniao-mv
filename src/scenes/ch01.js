// ch01.js — Verse 1 · 世界建立 (7.25–44.50s) · 平行蒙太奇
// 石崖浮现 → 崖上一道缝(寒号鸟的窝) → 石崖前的河 → 河边大杨树(喜鹊) → 面对面成邻居 → 秋风落叶 → 冬天将至
// 契约: 每镜 fn(g,t,lt,dur) 是 t 的纯函数, 画满整帧; shots 首尾相接铺满 7.25–44.50。
import {
  W, H, PAL, shots, setCam, mixCol,
  clamp, seg, easeOut, backOut, pulse, wob, frac, lerp,
  hash2, noise1, noise2, bayer, TAU,
  rect, disc, ellip, line, px, char,
  voidSpace, neonGrid, particleField, dataStream,
} from '../engine/engine.js';
import { beatPhase, snapBar } from '../timing';

// ── 世界几何 ──────────────────────────────────────────────
const GROUND = 236;    // 地平 / 河岸线
const CRACK_X = 118;   // 崖缝横坐标
const CRACK_BOT = 148; // 崖缝底(须高于河面, 否则窝被水淹)
const NEST_Y = 126;    // 寒号鸟栖位(崖缝内)

// 硬切点: 章节起 7.25 / 终 44.5 固定; 中间尽量吸附小节线(snapBar), 歌词行界为拍点。
const T1 = snapBar(10.0);  // ≈10.336 崖体成形
const T2 = 14.306;         // 行界 · 崖缝
const T3 = snapBar(17.0);  // ≈17.394 寒号鸟入缝
const T4 = 21.365;         // 行界 · 河
const T5 = snapBar(24.0);  // ≈24.453 杨树生长
const T6 = 28.423;         // 行界 · 喜鹊
const T7 = snapBar(33.0);  // ≈33.276 邻居面对面
const T8 = 37.247;         // 行界 · 秋风
const T9 = snapBar(40.0);  // ≈40.335 冬天将至

// ── 绘制原语(全部纯函数) ──────────────────────────────────
function glow(g, cx, cy, r, c, a = 1) {
  for (let k = 4; k >= 1; k--) disc(g, cx, cy, Math.max(1, Math.round(r * k)), c, a * 0.16);
}

const cliffTop = (x) => {
  const n = noise1(x * 0.09, 5) * 0.7 + noise1(x * 0.28 + 3, 9) * 0.3;
  return Math.round(64 - n * 40);
};

// 抽象霓虹像素石崖(左侧块状岩体 + 顶部节拍辉光)
function drawCliff(g, t, alpha = 1) {
  const X0 = 6, X1 = 206, YB = GROUND + 6;
  const beat = 1 - beatPhase(t);
  for (let x = X0; x < X1; x += 3) {
    const top = cliffTop(x);
    for (let y = top; y < YB; y += 3) {
      const bx = Math.floor(x / 3), by = Math.floor(y / 3);
      const tone = noise2(bx * 0.7, by * 0.7, 3);
      let c = mixCol(PAL.bg2, PAL.ash, 0.18 + 0.55 * tone);
      if (noise2(bx * 1.9, by * 1.9, 8) > 0.8) c = mixCol(c, PAL.dim, 0.5);
      rect(g, x, y, 3, 3, c, alpha * 0.95);
    }
    rect(g, x, top, 3, 1, mixCol(PAL.cyan, PAL.build, 0.5), alpha * (0.28 + 0.34 * beat));
  }
  for (let y = cliffTop(X1 - 3); y < YB; y += 4) px(g, X1, y, PAL.cyan, alpha * 0.30);
}

// 崖缝(寒号鸟的窝): open 0→1 裂缝张开, 内壁 A 线青绿辉光 + 暖巢光核
function drawCrack(g, t, open = 1, alpha = 1) {
  const cx = CRACK_X, top = cliffTop(cx) + 4, bot = CRACK_BOT;
  const w = Math.max(3, 3 + open * 5);
  const beat = 1 - beatPhase(t);
  for (let y = top; y < bot; y++) {
    const wobble = Math.round(Math.sin(y * 0.09 + t * 1.2) * 1.5 * open);
    const x = cx + wobble;
    rect(g, x - w / 2, y, w, 1, PAL.ink, alpha * (0.6 + 0.4 * open));
    const gl = alpha * (0.32 + 0.5 * beat) * open;
    px(g, x - w / 2 - 1, y, PAL.build, gl);
    px(g, x + w / 2, y, PAL.build, gl);
  }
  if (open > 0.15) glow(g, cx, NEST_Y, 3 + 4 * open, mixCol(PAL.warm, PAL.build, 0.35), alpha * open * (0.5 + 0.5 * beat));
}

// 霓虹河(横带流动 + 反光碎块)
function drawRiver(g, t, alpha = 1, yBase = 172) {
  rect(g, 0, yBase, W, H - yBase, mixCol(PAL.bg1, PAL.cyanD, 0.28), alpha);
  for (let y = yBase; y < H; y += 2) {
    const d = (y - yBase) / (H - yBase);
    const c = mixCol(PAL.cyanD, PAL.cyan, 0.15 + 0.45 * Math.abs(Math.sin(t * 0.9 + y * 0.2)));
    rect(g, 0, y, W, 1, c, alpha * (0.18 + 0.3 * d));
  }
  for (let i = 0; i < 70; i++) {
    const x = frac(hash2(i, 1) + t * (0.05 + hash2(i, 2) * 0.06)) * W;
    const y = yBase + 2 + hash2(i, 3) * (H - yBase - 4);
    const len = 6 + hash2(i, 4) * 22;
    rect(g, x, y, len, 1, hash2(i, 5) > 0.7 ? PAL.snow : PAL.cyan, alpha * 0.5);
  }
  rect(g, 0, yBase, W, 1, PAL.cyan, alpha * 0.5);
}

// 霓虹像素大杨树(窄高树冠 + 抖动着色)
function drawTree(g, t, o = {}) {
  const { x = 322, base = GROUND + 4, h = 150, leaves = 1, sway = 1, alpha = 1 } = o;
  const topY = base - h;
  for (let y = topY; y < base; y += 2) {
    const lean = Math.sin((base - y) * 0.02 + t * 0.7) * sway;
    const xx = x + lean;
    const w = y > base - 26 ? 6 : 4;
    rect(g, xx - w / 2, y, w, 2, mixCol('#241d16', PAL.ash, 0.35), alpha);
    px(g, xx - w / 2, y, mixCol(PAL.build, PAL.ash, 0.4), alpha * 0.35);
  }
  line(g, x - 2, topY + h * 0.52, x - 13, topY + h * 0.36, mixCol(PAL.ash, '#241d16', 0.45), alpha * 0.9);
  line(g, x + 2, topY + h * 0.44, x + 14, topY + h * 0.28, mixCol(PAL.ash, '#241d16', 0.45), alpha * 0.9);
  if (leaves <= 0.01) return;
  const fx = x, fy = topY + h * 0.30;
  ellip(g, fx, fy, 17, 40, mixCol(PAL.build, PAL.bg1, 0.5), alpha * 0.85 * leaves);
  for (let d = 0; d < 520; d++) {
    const a = hash2(d, 1) * TAU, r = Math.sqrt(hash2(d, 2));
    const gx = Math.round(fx + Math.cos(a) * r * 18);
    const gy = Math.round(fy + Math.sin(a) * r * 42);
    if (bayer(gx, gy) < 0.55 * leaves) px(g, gx, gy, mixCol(PAL.build, PAL.lime, hash2(d, 3)), alpha * 0.85);
  }
}

// 秋风落叶
function fallingLeaves(g, t, alpha = 1, n = 90) {
  for (let i = 0; i < n; i++) {
    const u = frac(hash2(i, 4) + t * (0.10 + hash2(i, 5) * 0.10));
    const y = 66 + u * 172;
    const drift = Math.sin(y * 0.05 + i) * 18 - u * 30;
    const x = 322 - 26 + hash2(i, 1) * 62 + drift;
    const c = hash2(i, 6) > 0.5 ? PAL.amber : mixCol(PAL.amber, PAL.build, 0.4);
    rect(g, x, y, 2, 2, c, alpha * (0.9 - 0.4 * u));
  }
}

// 风线
function windStreaks(g, t, alpha = 1) {
  for (let i = 0; i < 24; i++) {
    const y = 36 + hash2(i, 7) * 152;
    const x = frac(hash2(i, 8) - t * (0.25 + hash2(i, 9) * 0.3)) * (W + 80) - 40;
    rect(g, x, y, 14 + hash2(i, 10) * 24, 1, PAL.snow, alpha * 0.22);
  }
}

// ── 分镜 ──────────────────────────────────────────────────
// 7.25–10.336 · 数据雨世界中石崖升起(A 线初见)
function shotCliffReveal(g, t, lt) {
  dataStream(g, t, { cols: 44, color: PAL.teal, color2: PAL.cyan });
  const a = easeOut(seg(lt, 0.1, 1.5));
  drawCliff(g, t, a);
  // 成形扫光: 自下而上的青色亮线
  const sy = GROUND - easeOut(seg(lt, 0.1, 1.6)) * (GROUND - 40);
  if (sy > 40) rect(g, 0, sy, W, 1, PAL.build, 0.5 * a);
  particleField(g, t, { n: 70, mode: 'drift', color: PAL.build, color2: PAL.cyan, spread: W * 0.5, size: 1 });
  setCam({ zoom: 1 + 0.08 * easeOut(seg(lt, 0, 3)), cx: 118, cy: 150 });
}

// 10.336–14.306 · 崖缝缓缓张开(一堵石崖, 崖上一道缝)
function shotCrack(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: true, tint: PAL.bg1, hue: PAL.build });
  drawCliff(g, t, 1);
  const open = easeOut(seg(lt, 0.25, 1.7));
  drawCrack(g, t, open, 1);
  const acc = pulse(t, T2 - 0.12, 0.18);
  glow(g, CRACK_X, NEST_Y, 5 + 6 * acc, PAL.build, 0.4 * acc);
  particleField(g, t, { n: 34, mode: 'drift', color: PAL.dim2, color2: PAL.build, spread: W * 0.4, size: 1 });
  setCam({ zoom: 1.18 + 0.14 * easeOut(seg(lt, 0, 2.6)), cx: CRACK_X, cy: 112 });
}

// 14.306–17.394 · 寒号鸟(鼯鼠)入驻崖缝, 把缝当作窝
function shotSquirrelIn(g, t, lt) {
  voidSpace(g, t, { density: 0.45, grid: true, tint: PAL.bg1, hue: PAL.build });
  drawCliff(g, t, 1);
  drawCrack(g, t, 1, 1);
  const a = easeOut(seg(lt, 0.3, 1.5));
  char(g, 'squirrel', CRACK_X, NEST_Y, t, { mode: 'lazy', scale: 0.5, alpha: a });
  particleField(g, t, { n: 44, mode: 'converge', color: PAL.build, color2: PAL.warm, cx: CRACK_X, cy: NEST_Y, spread: 44, life: 1.6, seed: 3, size: 1 });
  setCam({ zoom: 1.34 - 0.03 * easeOut(seg(lt, 0, 3)), cx: CRACK_X, cy: 116 });
}

// 17.394–21.365 · 暖巢安顿(A 线呼吸, 节拍暖光)
function shotNest(g, t, lt) {
  voidSpace(g, t, { density: 0.45, grid: true, tint: PAL.bg2, hue: PAL.build });
  drawCliff(g, t, 1);
  drawCrack(g, t, 1, 1);
  const beat = 1 - beatPhase(t);
  const flick = 1 + wob(t, 2.3, 0.12);
  glow(g, CRACK_X, NEST_Y - 2, 4 + 3 * beat, mixCol(PAL.warm, PAL.build, 0.4), (0.5 + 0.5 * beat) * flick);
  char(g, 'squirrel', CRACK_X, NEST_Y, t, { mode: 'lazy', scale: 0.5 });
  setCam({ zoom: 1.26 - 0.10 * easeOut(seg(lt, 0, 3.5)), cx: CRACK_X, cy: 116 });
}

// 21.365–24.453 · 石崖前有一条河(霓虹水格)
function shotRiver(g, t, lt) {
  neonGrid(g, t, { color: PAL.teal, horizon: 0.55, speed: 20, alpha: 0.55 });
  drawCliff(g, t, 0.85);
  drawCrack(g, t, 1, 1);
  particleField(g, t, { n: 60, mode: 'drift', color: PAL.teal, color2: PAL.snow, spread: W * 0.5, cy: 200, size: 1 });
  setCam({ zoom: 1.06, cx: 236 - 40 * easeOut(seg(lt, 0, 3)), cy: 172 });
}

// 24.453–28.423 · 河边一棵大杨树(生长, backOut 弹性)
function shotTreeGrow(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: false, tint: PAL.bg1, hue: PAL.build });
  drawCliff(g, t, 0.85);
  drawCrack(g, t, 1, 1);
  drawRiver(g, t, 1, 168);
  const grow = easeOut(seg(lt, 0.2, 1.8));
  const h = 20 + 130 * backOut(clamp(grow));
  drawTree(g, t, { x: 322, base: GROUND + 4, h, leaves: clamp(grow * 1.3), sway: 1 });
  particleField(g, t, { n: 40, mode: 'converge', color: PAL.build, color2: PAL.lime, cx: 322, cy: 120, spread: 50, life: 1.8, seed: 6, size: 1 });
  setCam({ zoom: 1.0 + 0.04 * easeOut(seg(lt, 0, 3.5)), cx: 300, cy: 150 });
}

// 28.423–33.276 · 喜鹊自右向左飞抵杨树
function shotMagpieFly(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: false, tint: PAL.bg1, hue: PAL.build });
  drawCliff(g, t, 0.85);
  drawCrack(g, t, 1, 1);
  drawRiver(g, t, 1, 168);
  drawTree(g, t, { x: 322, base: GROUND + 4, h: 150, leaves: 1, sway: 1 });
  char(g, 'squirrel', CRACK_X, NEST_Y, t, { mode: 'lazy', scale: 0.45, alpha: 0.9 });
  const u = easeOut(seg(lt, 0.3, 3.2));
  const x = lerp(W + 30, 322, u);
  const y = lerp(70, 106, u) + Math.sin(lt * 6) * 6 * (1 - u);
  for (let k = 1; k <= 6; k++) {
    const u2 = clamp(u - k * 0.05);
    if (u2 <= 0) continue;
    px(g, lerp(W + 30, 322, u2), lerp(70, 106, u2), PAL.build, 0.4 - k * 0.05);
  }
  char(g, 'magpie', x, y, t, { mode: 'fly', scale: 0.5, flip: true });
  setCam({ zoom: 1.02, cx: lerp(360, 322, u), cy: 130 });
}

// 33.276–37.247 · 面对面成了邻居(拉远揭示左右呼应 + A 线连点)
function shotNeighbours(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: false, tint: PAL.bg2, hue: PAL.build });
  drawCliff(g, t, 0.9);
  drawCrack(g, t, 1, 1);
  drawRiver(g, t, 1, 170);
  drawTree(g, t, { x: 330, base: GROUND + 4, h: 150, leaves: 1, sway: 1 });
  char(g, 'squirrel', CRACK_X, NEST_Y, t, { mode: 'lazy', scale: 0.5 });
  char(g, 'magpie', 330, 104, t, { mode: 'talk', scale: 0.5, flip: true });
  for (let i = 0; i < 42; i++) {
    const u = i / 41;
    const x = lerp(CRACK_X + 16, 316, u);
    const y = 122 - Math.sin(u * Math.PI) * 24;
    if (i % 3 === 0) px(g, x, y, PAL.build, 0.3 + 0.3 * Math.abs(Math.sin(t * 2 + i)));
  }
  setCam({ zoom: 1.28 - 0.28 * easeOut(seg(lt, 0, 2.2)), cx: 226, cy: 150 });
}

// 37.247–40.335 · 几阵秋风, 树叶飘落
function shotAutumnWind(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: false, tint: PAL.bg2, hue: PAL.amber });
  drawCliff(g, t, 0.85);
  drawCrack(g, t, 1, 1);
  drawRiver(g, t, 0.9, 172);
  drawTree(g, t, { x: 322, base: GROUND + 4, h: 150, leaves: 1, sway: 1.8 });
  windStreaks(g, t, easeOut(seg(lt, 0.1, 1.0)));
  fallingLeaves(g, t, easeOut(seg(lt, 0.2, 1.5)), 90);
  char(g, 'squirrel', CRACK_X, NEST_Y, t, { mode: 'lazy', scale: 0.5, alpha: 0.9 });
  char(g, 'magpie', 322, 104, t, { mode: 'talk', scale: 0.5, flip: true });
  setCam({ zoom: 1.0 + 0.04 * easeOut(seg(lt, 0, 3)), cx: 250, cy: 150 });
}

// 40.335–44.50 · 树叶落尽, 冬天快要到了(冷色下沉)
function shotWinter(g, t, lt) {
  voidSpace(g, t, { density: 0.5, grid: true, tint: PAL.bg2, hue: PAL.blue });
  drawCliff(g, t, 0.8);
  drawCrack(g, t, 1, 1);
  drawRiver(g, t, 0.7, 176);
  const leaves = 1 - easeOut(seg(lt, 0.2, 3.0));
  drawTree(g, t, { x: 322, base: GROUND + 4, h: 150, leaves, sway: 1.2 });
  fallingLeaves(g, t, easeOut(seg(lt, 0, 1.6)) * (1 - seg(lt, 2.6, 3.8)), 60);
  rect(g, 0, 0, W, H, PAL.blue, 0.10 * easeOut(seg(lt, 0.5, 3.5)));
  particleField(g, t, { n: 80, mode: 'drift', color: PAL.snow, color2: PAL.cyan, spread: W * 0.5, size: 1 });
  const sink = easeOut(seg(lt, 0.5, 3.9));
  char(g, 'squirrel', CRACK_X, NEST_Y + sink * 10, t, { mode: 'lazy', scale: 0.5, alpha: 0.95 - 0.35 * sink });
  char(g, 'magpie', 322, 104, t, { mode: 'talk', scale: 0.5, flip: true });
  setCam({ zoom: 1.03 + 0.05 * easeOut(seg(lt, 0, 3.9)), cx: 250, cy: 150 + sink * 14 });
}

export const CH01 = [
  [7.25, shotCliffReveal, { trans: 'cut' }],
  [T1, shotCrack, { trans: 'dissolve', d: 0.4 }],
  [T2, shotSquirrelIn, { trans: 'ripple', d: 0.45 }],
  [T3, shotNest, { trans: 'dissolve', d: 0.4 }],
  [T4, shotRiver, { trans: 'wipe', d: 0.5 }],
  [T5, shotTreeGrow, { trans: 'wipeup', d: 0.5 }],
  [T6, shotMagpieFly, { trans: 'cut' }],
  [T7, shotNeighbours, { trans: 'ripple', d: 0.5 }],
  [T8, shotAutumnWind, { trans: 'wipe', d: 0.45 }],
  [T9, shotWinter, { trans: 'blocks', d: 0.6 }],
];
shots(CH01);
