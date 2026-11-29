// ch06.js — Outro 「冻死了」 (156.00s → 片尾 186.21s) · 抒情 / 隐喻蒙太奇
//
// 天亮 → 太阳升起 → 喜鹊在枝头呼唤 → 呼唤无应答 → 夜里已冻死 → 余韵(虚空一点微光, 定格到片尾)。
// 基调: 冷晨蓝 → 单一暖阳 → 去饱和虚空。PAL.decay 只用于「死亡揭示」。
// 契约: 一切画面为全局时间 t 的纯函数; 每镜整帧绘制(含背景); setCam 每镜一次;
//        长镜内部用缓慢漂移 / 呼吸辉光 / 渐变色偏保持「活」; 禁 random / Date / 跨帧状态。
// 只新建本文件, 不改任何共享层。
import {
  W, H, PAL, shots, setCam, mixCol,
  clamp, seg, easeOut, wob, frac, lerp, hash2, noise1, noise2,
  rect, disc, line, px, char,
  voidSpace, neonGrid, particleField, dataStream,
} from '../engine/engine.js';
import { beatPhase, snapBeat } from '../timing';

// ── 分镜边界: 章节起 156.00 / 片尾由引擎自动收尾；中间硬切吸附拍线 ──
const T0 = 156.0;             // 章节起点(与 ch05 末镜过渡进入)
const T1 = 162.54;            // 「天亮了」→「太阳出来了」(歌词行界, 恰在拍线)
const T2 = snapBeat(166.5);   // ≈166.51 太阳升到开阔处
const T3 = 171.36;            // 「喜鹊呼唤」→「可是…冻死了」(歌词行界)
const T4 = snapBeat(174.9);   // ≈174.89 揭示崖缝(死亡)
const T5 = snapBeat(180.6);   // ≈180.63 收束 · 余韵定格

const HZ = Math.round(H * 0.60);   // 地平线 y = 162

// ═══════════════════ 共用原语(纯函数) ═══════════════════
// 冷晨天空: 顶部深蓝 → 近地平线随 dawn 转暖。
function skyGrad(g, dawn) {
  const bands = 22;
  const topC = mixCol(PAL.bg0, PAL.bg2, 0.45);
  const botC = mixCol(mixCol(PAL.bg1, PAL.bg2, 0.5), mixCol(PAL.orange, PAL.amber, 0.4), dawn);
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, (HZ * i) / bands, W, HZ / bands + 1, mixCol(topC, botC, Math.pow(u, 1.5)), 1);
  }
  if (dawn > 0.02) rect(g, 0, HZ - 1, W, 1, mixCol(PAL.orange, PAL.warm, 0.5), 0.45 * dawn);
}
// 近地平线暖光带(wash): 渐变色偏, 越靠地平线越暖。
function horizonWash(g, warm) {
  if (warm <= 0.01) return;
  const yTop = HZ - 74, bands = 16;
  for (let i = 0; i < bands; i++) {
    const u = i / (bands - 1);
    rect(g, 0, yTop + ((HZ - yTop) * i) / bands, W, (HZ - yTop) / bands + 1,
      mixCol(mixCol(PAL.orange, PAL.red, 0.2), PAL.warm, u), Math.pow(u, 1.6) * 0.5 * warm);
  }
}
// 渐隐星点(只画在地平线上方的天空)。
function stars(g, t, fade) {
  if (fade <= 0.01) return;
  for (let i = 0; i < 72; i++) {
    const x = hash2(i, 1) * W, y = hash2(i, 2) * HZ * 0.9;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + hash2(i, 3)) + i));
    const s = hash2(i, 4) > 0.9 ? 2 : 1;
    rect(g, x, y, s, s, hash2(i, 5) > 0.5 ? PAL.snow : PAL.dim, fade * tw * 0.8);
  }
}
// 远方山脊剪影(噪声起伏)。
function distantHills(g, a) {
  if (a <= 0.01) return;
  for (let x = 0; x < W; x++) {
    const h = 6 + noise1(x * 0.03, 1) * 16 + noise1(x * 0.09, 5) * 6;
    const y = HZ - h;
    rect(g, x, y, 1, HZ - y + 1, mixCol(PAL.bg1, PAL.bg0, 0.35), a);
  }
}
// 暖阳: 阶梯式叠加辉光(禁 shadowBlur)。
function sun(g, x, y, r, t, warm = 1) {
  const k = 0.6 + 0.4 * Math.sin(t * 0.5);
  for (let i = 5; i >= 1; i--) disc(g, x, y, Math.round(r * (1 + i * 0.7)), mixCol(PAL.amber, PAL.orange, 0.3), 0.09 * warm * (6 - i) / 5);
  disc(g, x, y, r, mixCol(PAL.amber, PAL.white, 0.35), 0.98 * warm * (0.9 + 0.1 * k));
  disc(g, x, y, Math.max(1, r - 2), PAL.warm, 0.98 * warm);
}
// 远方城市天际线(自定义, 便于暖阳从其后方升起; 只需少量楼体, 不铺满整帧)。
function skyline(g, t, baseFrac, tint) {
  const y0 = Math.round(H * baseFrac);
  const drift = (t * 3) % 12;
  for (let bx = -12; bx < W + 12; bx += 1) {
    const gx = bx - drift;
    const bi = Math.floor((bx + drift) / 12);
    const bh = (0.3 + 0.6 * hash2(bi, 31)) * (H * 0.30);
    const bw = 7 + hash2(bi, 32) * 10;
    if (frac(gx / 12) * 12 < bw) rect(g, gx, y0 - bh, 11, bh + 6, mixCol(PAL.bg1, tint, 0.5), 0.95);
  }
  for (let bi = 0; bi < 42; bi++) {
    const bx = bi * 11 - (t * 3) % 11;
    const bh = (0.3 + 0.6 * hash2(bi, 31)) * (H * 0.30);
    for (let wy = y0 - bh + 4; wy < y0 - 2; wy += 6) for (let wx = bx + 2; wx < bx + 9; wx += 4)
      if (hash2(bi * 7 + wx, wy + Math.floor(t * 2)) > 0.72) rect(g, wx, wy, 2, 2, PAL.warm, 0.7);
  }
}
// 前景暗带: 把地平线以下压入黑暗, 使城市/暖阳从地平线后升起。
function groundDark(g, a = 0.85) {
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    rect(g, 0, HZ + ((H - HZ) * i) / 10, W, (H - HZ) / 10 + 1, PAL.bg0, a * (0.5 + 0.5 * u));
    if (i % 3 === 0) rect(g, 0, HZ + ((H - HZ) * i) / 10, W, 1, PAL.bg1, 0.4);
  }
}
// 前景枝干(从右缘向画面内侧伸出的像素枝)。
function branch(g, t, x0, y0, len, a = 1) {
  for (let i = 0; i <= len; i++) {
    const u = i / len;
    const x = x0 - u * len;
    const y = y0 + Math.sin(u * 3.0 + t * 0.2) * 3 + u * u * 8;
    rect(g, x, y, 1, 3, mixCol(PAL.ink, '#241d16', 0.5), a);
    if (i % 4 === 0) px(g, x, y - 1, PAL.dim2, a * 0.5);
  }
}
// 冷色像素岩面(去饱和, 噪声块体)。
function rockFace(g, t, topY, a) {
  for (let x = 0; x < W; x += 3) {
    const top = topY + Math.round(noise1(x * 0.05, 3) * 14);
    for (let y = top; y < H; y += 3) {
      const bx = Math.floor(x / 3), by = Math.floor(y / 3);
      const n = noise2(bx * 0.6, by * 0.6, 7);
      let c = mixCol(PAL.bg1, PAL.ash, 0.12 + 0.4 * n);
      if (noise2(bx * 1.7, by * 1.7, 2) > 0.82) c = mixCol(c, PAL.dim, 0.4);
      rect(g, x, y, 3, 3, c, a);
    }
  }
}
// 崖缝(巢洞): 内壁墨黑, 上唇残留 PAL.decay 边光, ember 为内部微光(死亡揭示专用)。
function nestHole(g, t, cx, cy, w, h, ember, a) {
  for (let i = 0; i < w; i++) {
    const x = cx - w / 2 + i;
    const top = cy - h / 2 + Math.round(noise2(i * 0.18, 0, 3) * 5);
    const bot = cy + h / 2 + Math.round(noise2(i * 0.18, 5, 4) * 5);
    rect(g, x, top, 1, bot - top, PAL.ink, a);
    const rim = 0.12 + 0.4 * noise2(i * 0.3, 9, 2);
    px(g, x, top - 1, PAL.decay, a * rim * (0.25 + 0.75 * clamp(ember, 0, 1)));
  }
  if (ember > 0.02) for (let r = 6; r >= 1; r--) disc(g, cx, cy, Math.round(r * 1.5), mixCol(PAL.decay, PAL.red, 0.4), a * ember * 0.09);
}

// ═══════════════════════════════ SHOTS ═══════════════════════════════

// 156.00–162.54 ·「天亮了」冷晨: 夜星渐隐, 地平线泛起暖白, 相机缓缓拉远。
function shotDawn(g, t, lt, dur) {
  const dawn = easeOut(seg(lt, 0, dur * 0.85));
  neonGrid(g, t, { color: mixCol(PAL.blue, PAL.dim, 0.3), horizon: 0.60, speed: 9, alpha: 0.34 * (1 - 0.5 * dawn) });
  skyGrad(g, dawn);
  stars(g, t, 1 - easeOut(seg(lt, 0, dur * 0.8)));
  const moonY = Math.round(44 + easeOut(seg(lt, 0, dur)) * 24);
  disc(g, 396, moonY, 8, mixCol(PAL.bg2, PAL.snow, 0.55), 0.28);
  disc(g, 396, moonY, 4, PAL.snow, 0.30);
  distantHills(g, 0.85);
  particleField(g, t, { n: 70, mode: 'drift', color: PAL.snow, color2: PAL.blue, spread: W * 0.55, size: 1, seed: 2 });
  setCam({ zoom: 1.12 - 0.10 * easeOut(seg(lt, 0, dur)), cx: W / 2, cy: H * 0.54 });
}

// 162.54–166.51 ·「太阳出来了」: 暖阳自地平线后升起, 暖光铺满, 缓慢推近。
function shotSunrise(g, t, lt, dur) {
  const u = easeOut(seg(lt, 0, dur));
  skyGrad(g, 0.7 + 0.3 * u);
  stars(g, t, 0.35 * (1 - u));
  horizonWash(g, 0.9);
  skyline(g, t, 0.72, mixCol(PAL.amber, PAL.blue, 0.35));
  const sx = Math.round(W * 0.60), sy = Math.round(lerp(168, 104, u));
  for (let k = -5; k <= 5; k++) line(g, sx, sy, sx + k * 24, H, mixCol(PAL.amber, PAL.bg1, 0.5), 0.05 * u);
  sun(g, sx, sy, 10, t, 1);
  groundDark(g, 0.88);
  particleField(g, t, { n: 56, mode: 'drift', color: PAL.warm, color2: PAL.amber, spread: W * 0.5, size: 1, seed: 5 });
  setCam({ zoom: 1.02 + 0.05 * u, cx: W * 0.58, cy: H * 0.46 });
}

// 166.51–171.36 ·「喜鹊在枝头呼唤寒号鸟」: 喜鹊立于前枝, 朝左(崖缝方向)张嘴呼唤, 声波横向扩散。
function shotMagpieCall(g, t, lt, dur) {
  const beat = 1 - beatPhase(t);
  skyGrad(g, 0.8);
  stars(g, t, 0.2);
  horizonWash(g, 0.55);
  skyline(g, t, 0.70, mixCol(PAL.amber, PAL.blue, 0.4));
  sun(g, Math.round(W * 0.24), 44, 8, t, 0.9);
  groundDark(g, 0.8);
  branch(g, t, W + 8, 150, 300, 1);
  branch(g, t, W + 8, 168, 200, 0.75);
  const bx = Math.round(W * 0.70 + wob(t, 0.22, 2));
  const by = Math.round(136 + wob(t, 0.8, 1.5));
  for (let k = 0; k < 3; k++) {
    const cu = frac(t * 0.4 + k / 3);
    const wv = 8 + cu * 30, a = (1 - cu) * (0.3 + 0.16 * beat);
    rect(g, bx - 24 - wv, by - 5, wv, 1, PAL.warm, a);
    rect(g, bx - 24 - wv, by + 2, wv, 1, PAL.warm, a * 0.7);
  }
  char(g, 'magpie', bx, by, t, { mode: 'talk', scale: 0.6, flip: true, smooth: false, fps: 6 });
  particleField(g, t, { n: 40, mode: 'drift', color: PAL.warm, color2: PAL.snow, spread: W * 0.4, size: 1, seed: 6 });
  setCam({ zoom: 1.05 - 0.03 * easeOut(seg(lt, 0, dur)), cx: W * 0.62, cy: H * 0.48 });
}

// 171.36–174.89 ·「可是…」: 视线离开暖阳, 昨夜的数据流渐灭; 喜鹊带着无人应答的呼唤飞远, 冷崖自下升起。
function shotTowardNest(g, t, lt, dur) {
  const k = easeOut(seg(lt, 0, dur * 0.9));
  dataStream(g, t, { cols: 40, color: mixCol(PAL.blue, PAL.dim, 0.5), color2: PAL.dim2, seed: 3 });
  rect(g, 0, 0, W, H, mixCol(PAL.bg0, PAL.bg1, 0.5), 0.5 + 0.35 * k);
  horizonWash(g, 0.20 * (1 - k));
  const fu = easeOut(seg(lt, 0, dur));
  const mx = lerp(W * 0.55, W * 0.86, fu);
  const my = lerp(120, 66, fu) + wob(t, 0.9, 3) * (1 - fu * 0.4);
  char(g, 'magpie', mx, my, t, { mode: 'fly', scale: 0.5 - 0.22 * fu, flip: false, alpha: 0.9 - 0.5 * fu, smooth: false, fps: 8 });
  rockFace(g, t, 150 - 34 * k, 1);
  rect(g, 0, 0, W, H, mixCol(PAL.decay, PAL.bg0, 0.8), 0.06 * k);
  particleField(g, t, { n: 46, mode: 'drift', color: PAL.snow, color2: PAL.blue, spread: W * 0.55, size: 1, seed: 7 });
  setCam({ zoom: 1.04 + 0.06 * k, cx: W * 0.5, cy: H * 0.5 });
}

// 174.89–180.63 ·「已经在夜里，冻死了」: 揭示崖缝内僵卧的寒号鸟, 仅一线 PAL.decay 余烬微弱, 逐渐熄灭。
function shotFrozen(g, t, lt, dur) {
  voidSpace(g, t, { density: 0.22, grid: false, tint: PAL.bg1, hue: PAL.blue });
  rect(g, 0, 0, W, H, mixCol(PAL.bg0, PAL.ash, 0.18), 0.42);
  rockFace(g, t, 92, 1);
  const hx = Math.round(W * 0.44), hy = 144;
  const fade = 1 - easeOut(seg(lt, dur * 0.45, dur));
  const ember = 0.06 + 0.55 * fade * (0.6 + 0.4 * Math.sin(t * 1.2));
  nestHole(g, t, hx, hy, 54, 36, ember, 1);
  char(g, 'squirrel', hx, hy + 5, t, { mode: 'lazy', scale: 0.46, alpha: 0.2 });
  rect(g, 0, 0, W, H, mixCol(PAL.decay, PAL.bg0, 0.85), 0.08);
  particleField(g, t, { n: 40, mode: 'drift', color: PAL.snow, color2: PAL.dim, spread: W * 0.5, size: 1, seed: 8 });
  setCam({ zoom: 1.0 + 0.06 * easeOut(seg(lt, 0, dur)), cx: W * 0.46, cy: H * 0.5 });
}

// 180.63–片尾 ·「余韵」: 归于静止虚空, 唯余一点极微暖光缓慢呼吸, 近乎定格, 收束全片。
function shotRequiem(g, t, lt, dur) {
  voidSpace(g, t, { density: 0.28, grid: false, tint: PAL.bg1, hue: PAL.vio });
  rect(g, 0, 0, W, H, PAL.bg0, 0.25);
  const lx = W * 0.47, ly = H * 0.47;
  const br = 0.5 + 0.5 * Math.sin(t * 0.45);
  for (let r = 6; r >= 1; r--) disc(g, lx, ly, Math.round(r * 1.7), mixCol(PAL.warm, PAL.bg2, 0.25), 0.045 * (0.5 + 0.5 * br));
  disc(g, lx, ly, 2, PAL.warm, 0.5 + 0.3 * br);
  px(g, Math.round(lx), Math.round(ly), PAL.white, 0.7 + 0.2 * br);
  particleField(g, t, { n: 22, mode: 'drift', color: PAL.dim, color2: PAL.bg2, spread: W * 0.5, size: 1, seed: 11 });
  setCam({ zoom: 1.0 + 0.015 * Math.sin(t * 0.07), cx: W * 0.5 + Math.sin(t * 0.045) * 4, cy: H * 0.5 });
}

export const CH06 = [
  [T0, shotDawn, { trans: 'dissolve', d: 0.6 }],
  [T1, shotSunrise, { trans: 'dissolve', d: 0.7 }],
  [T2, shotMagpieCall, { trans: 'dissolve', d: 0.7 }],
  [T3, shotTowardNest, { trans: 'dissolve', d: 0.8 }],
  [T4, shotFrozen, { trans: 'dissolve', d: 0.8 }],
  [T5, shotRequiem, { trans: 'dissolve', d: 1.0 }],
];
shots(CH06);
