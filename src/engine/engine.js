// engine.js — 《寒号鸟》霓虹像素引擎 (deterministic Canvas2D, no deps).
// 逻辑分辨率 480×270 (16:9) ×4 → 1920×1080，整数放大，像素质感锐利。
// 契约：一切画面是全局时间 t 的纯函数；禁 Math.random / Date.now / 跨帧状态。乱序渲染必须同像素。
// 章节 (src/scenes/chNN.js) 只调用这里导出的原语；共享层只读，发现 bug 找主代理统一改。

export const W = 480, H = 270, SCALE = 4;
export const OUTW = W * SCALE, OUTH = H * SCALE;
export const TAU = Math.PI * 2;

// ───────────────────────────── palette ─────────────────────────────
export const PAL = {
  bg0: '#04050d', bg1: '#080d20', bg2: '#0f1735', bg3: '#182352',
  ink: '#010206', white: '#eaf6ff', dim: '#42507f', dim2: '#2a3663',
  cyan: '#2ee6ff', cyanD: '#0e7d99',
  mag: '#ff36b8', vio: '#8b5cff', lime: '#9dff45', amber: '#ffc23e',
  red: '#ff3d5e', orange: '#ff7a2f', teal: '#38ffd0', blue: '#4a7dff',
  snow: '#cfe6ff', warm: '#ffd9a0', ash: '#6b6f86',
  // 叙事双线
  build: '#7dffcf', // A线 · 构建 (青绿)
  decay: '#ff5a7a', // B线 · 消散 (品红红)
  magpieA: '#20304e', magpieB: '#dfe6f2',
  sqA: '#b08a63', sqB: '#efe3d0',
};

// ─────────────────────── deterministic math ────────────────────────
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeIn = (t) => t * t * t;
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const backOut = (t) => { const c = 1.70158, c3 = c + 1; return 1 + c3 * (t - 1) ** 3 + c * (t - 1) ** 2; };
export const elasticOut = (t) => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1);
export const seg = (t, a, b) => clamp((t - a) / (b - a || 1e-9));
export const frac = (x) => x - Math.floor(x);
export const pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
export const pulse2 = (t, c, w) => Math.max(0, 1 - Math.abs(t - c) / w);
export const step = (t, fps = 15) => Math.floor(t * fps) / fps;     // 阶梯化(限帧动效)
export const on2s = (t, fps = 12) => Math.floor(t * fps);            // 帧序号(整数)
export const wob = (t, f = 1, a = 1, p = 0) => Math.sin(t * TAU * f + p) * a;
export const mixCol = (c0, c1, t) => {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r0, g0, b0] = p(c0), [r1, g1, b1] = p(c1);
  const h = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(r0 + (r1 - r0) * t)}${h(g0 + (g1 - g0) * t)}${h(b0 + (b1 - b0) * t)}`;
};

// 整数哈希 → [0,1)，确定性
export function hash(n) {
  let x = Math.floor(n * 1000003) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
export const hash2 = (a, b) => hash(a * 374761.393 + b * 668265.263);
// 值噪声 1D / 2D
export const noise1 = (x, seed = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash2(i, seed), hash2(i + 1, seed), u); };
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => hash2(a * 127.1 + seed, b * 311.7);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
// 4×4 Bayer 有序抖动阈值
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// ───────────────────────── buffers / setup ─────────────────────────
let out = null, og = null, buf = null, bg = null;
let bufA = null, ag = null, bufB = null, bgB = null;
const imgs = new Map();
let loaded = false;
let assetUrl = (p) => p;

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export async function setup(outCanvas, opts = {}) {
  assetUrl = opts.url || assetUrl;
  out = outCanvas; out.width = OUTW; out.height = OUTH;
  og = out.getContext('2d');
  buf = mk(W, H); bg = buf.getContext('2d');
  bufA = mk(W, H); ag = bufA.getContext('2d');
  bufB = mk(W, H); bgB = bufB.getContext('2d');
  await Promise.all([loadFont(), loadSprites()]);
  loaded = true;
}
export const isReady = () => loaded;
export const bufCtx = () => bg;   // 逻辑层 ctx(480×270)，overlay 字幕等在其上绘制
export const outCtx = () => og;

// ───────────────────────────── sprites ─────────────────────────────
// 两动物素材：喜鹊 magpie_fly/talk、鼯鼠(寒号鸟) squirrel_lazy。文件名去扩展名即可。
export const SPRITES = {};
export async function loadSprites() {
  const names = ['magpie_fly_f0', 'magpie_fly_f1', 'magpie_fly_f2', 'magpie_fly_f3',
    'magpie_talk_f0', 'magpie_talk_f1', 'magpie_talk_f2', 'magpie_talk_f3',
    'squirrel_lazy_f0', 'squirrel_lazy_f1', 'squirrel_lazy_f2', 'squirrel_lazy_f3'];
  await Promise.all(names.map((n) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { SPRITES[n] = im; imgs.set(n, im); res(); };
    im.onerror = () => res();
    im.src = assetUrl(`sprites/${n}.png`);
  })));
}
// 绘制角色。name 取 'magpie'|'squirrel'，mode 取 'fly'|'talk'|'lazy'，帧自动按 t*fps 循环。
// opts: {scale=1, flip=false, alpha=1, tint=null, tintAmt=0, dark=0, fps=8, anchor='center'}
const tintCache = new Map();
function tinted(im, id, tint, amt, dark) {
  const k = id + '|' + tint + '|' + amt.toFixed(2) + '|' + dark.toFixed(2);
  let c = tintCache.get(k); if (c) return c;
  c = mk(im.width, im.height); const g2 = c.getContext('2d');
  g2.drawImage(im, 0, 0);
  if (amt > 0 && tint) { g2.globalCompositeOperation = 'source-atop'; g2.globalAlpha = clamp(amt); g2.fillStyle = tint; g2.fillRect(0, 0, c.width, c.height); }
  if (dark > 0) { g2.globalCompositeOperation = 'source-atop'; g2.globalAlpha = clamp(dark); g2.fillStyle = PAL.ink; g2.fillRect(0, 0, c.width, c.height); }
  g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over';
  tintCache.set(k, c); return c;
}
export function char(g, name, x, y, t, o = {}) {
  const { scale = 1, flip = false, alpha = 1, tint = null, tintAmt = 0, dark = 0, fps = 8, frame = null } = o;
  const key = name === 'magpie' ? (o.mode === 'talk' ? 'magpie_talk' : 'magpie_fly') : 'squirrel_lazy';
  const fi = frame != null ? frame : Math.floor(t * fps) % 4;
  let im = SPRITES[`${key}_f${fi}`] || SPRITES[`${key}_f0`];
  if (!im) return;
  if (tintAmt > 0 || dark > 0) im = tinted(im, `${key}_f${fi}`, tint || PAL.ink, tintAmt, dark);
  const w = im.width * scale, h = im.height * scale;
  g.save();
  g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = o.smooth !== false;
  g.translate(Math.round(x), Math.round(y));
  if (flip) g.scale(-1, 1);
  g.drawImage(im, -w / 2, -h / 2, w, h);
  g.restore();
}

// 区域裁剪（分屏/面板用）：在 (x,y,w,h) 内执行 fn。
export function clip(g, x, y, w, h, fn) {
  g.save();
  g.beginPath();
  g.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  g.clip();
  fn(g);
  g.restore();
}
// 阶梯式辉光（禁止模糊，用多层递减 alpha 圆模拟）
export function glow(g, cx, cy, r, c, strength = 0.5, steps = 5) {
  for (let i = steps; i >= 1; i--) disc(g, cx, cy, Math.max(1, Math.round((r * i) / steps)), c, (strength / steps) * 1.5);
}

// ───────────────────────── pixel primitives ────────────────────────
export function px(g, x, y, c, a = 1) { if (a <= 0) return; g.globalAlpha = a; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); g.globalAlpha = 1; }
export function rect(g, x, y, w, h, c, a = 1) {
  if (a <= 0 || w <= 0 || h <= 0) return;
  g.globalAlpha = a; g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  g.globalAlpha = 1;
}
export function rectO(g, x, y, w, h, c, a = 1, th = 1) { // 描边
  rect(g, x, y, w, th, c, a); rect(g, x, y + h - th, w, th, c, a); rect(g, x, y, th, h, c, a); rect(g, x + w - th, y, th, h, c, a);
}
// 逐行圆(硬边)
export function disc(g, cx, cy, r, c, a = 1) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.5); rect(g, cx - w, cy + dy, w * 2 + 1, 1, c, a); }
}
export function ellip(g, cx, cy, rx, ry, c, a = 1) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -ry; dy <= ry; dy++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)) + 0.5); if (w > 0) rect(g, cx - w, cy + dy, w * 2 + 1, 1, c, a); }
}
// Bresenham
export function line(g, x0, y0, x1, y1, c, a = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) { px(g, x0, y0, c, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
}
// 点集填充(Bayer 抖动密度)
export function fillPts(g, pts, c, p = 1, seed = 0) {
  for (let i = 0; i < pts.length; i++) { const [x, y] = pts[i]; if (bayer(x + seed, y) < p) px(g, x, y, c); }
}
// 粒子(确定性): 给定生命窗 t∈[0,1]，返回位置
export function particle(t, i, o = {}) {
  const { x0 = W / 2, y0 = H / 2, vx = 0, vy = 0, g0 = 0, spread = 0, seed = 0, life = 1, delay = 0 } = o;
  const u = frac((t - delay) / life);
  const ang = hash2(i, seed) * TAU, sp = spread * (0.4 + 0.6 * hash2(i, seed + 9));
  const dx = vx + Math.cos(ang) * sp, dy = vy + Math.sin(ang) * sp;
  return [x0 + dx * u * life, y0 + dy * u * life + 0.5 * g0 * (u * life) ** 2, u];
}

// ───────────────────────── text (crisp) ────────────────────────────
let fontLoaded = false;
export async function loadFont() {
  if (fontLoaded) return;
  const f = new FontFace('fpix', `url(${assetUrl('fusion-pixel-12px-proportional-zh_hans.otf.woff2')})`);
  await f.load();
  document.fonts.add(f);
  fontLoaded = true;
}
const glyphCache = new Map();
function glyph(s, size, color) {
  const key = size + '|' + color + '|' + s;
  let c = glyphCache.get(key);
  if (c) return c;
  const m = mk(1, 1), mg = m.getContext('2d');
  mg.font = `${size}px fpix`;
  const w = Math.ceil(mg.measureText(s).width) + 2, h = size + 4;
  c = mk(w, h); const g = c.getContext('2d');
  g.font = `${size}px fpix`; g.textBaseline = 'top'; g.fillStyle = '#ffffff';
  g.fillText(s, 1, 2);
  // 阈值化 → 硬像素
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const [r, gg, b] = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 128) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; } else { d[i + 3] = 0; }
  }
  g.putImageData(id, 0, 0);
  c.__w = w; c.__h = h; glyphCache.set(key, c);
  return c;
}
// size 建议 12 的整数倍。outline 为描边色(默认深色)。
export function text(g, s, x, y, o = {}) {
  const { size = 12, color = PAL.white, align = 'left', outline = PAL.ink, outlineOn = true, alpha = 1 } = o;
  const c = glyph(s, size, color);
  const w = c.__w;
  let ox = x;
  if (align === 'center') ox = x - w / 2; else if (align === 'right') ox = x - w;
  ox = Math.round(ox); y = Math.round(y);
  g.save(); g.globalAlpha *= alpha; g.imageSmoothingEnabled = false;
  if (outlineOn) {
    const oc = glyph(s, size, outline);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(oc, ox + dx, y + dy);
  }
  g.drawImage(c, ox, y);
  g.restore();
}
export const textWidth = (s, size = 12) => { const m = mk(1, 1).getContext('2d'); m.font = `${size}px fpix`; return m.measureText(s).width; };

// ───────────────────────────── camera ──────────────────────────────
let CAM = null;
export const setCam = (o) => { CAM = o; };
export const resetCam = () => { CAM = null; };

// ───────────────────── transitions / shot registry ─────────────────
// shots([[t0, fn, opts?], ...]); fn(g, t, lt, dur) 画整帧(含背景)。
// opts.trans ∈ 'cut'|'dissolve'|'wipe'|'wipeup'|'ripple'|'blocks'; opts.d = 过渡时长(秒)。
export const SHOTS = [];
// 时间轴 conform：章节按“估算结构”编排(旧歌词/段界)，这里单调映射到真实音乐时间轴。
// 锚点 [编排秒 → 真实秒]，来源=真实 cue 表段界。保证镜头铺满、顺序不变。
const CONFORM = [
  [0, 0], [7.25, 8.8], [44.5, 45.2], [75.5, 83.6], [101.5, 109.5],
  [117.5, 134.4], [156.0, 160.6], [186.215, 186.23],
];
export function conform(t) {
  if (t <= CONFORM[0][0]) return CONFORM[0][1];
  for (let i = 1; i < CONFORM.length; i++) {
    const [a0, b0] = CONFORM[i - 1], [a1, b1] = CONFORM[i];
    if (t <= a1) return b0 + (b1 - b0) * ((t - a0) / (a1 - a0));
  }
  return CONFORM[CONFORM.length - 1][1];
}
export function shots(list) { for (const s of list) SHOTS.push([conform(s[0]), s[1], s[2]]); SHOTS.sort((a, b) => a[0] - b[0]); }

function shotDur(i, t) { return ((i + 1 < SHOTS.length ? SHOTS[i + 1][0] : TOTAL) - SHOTS[i][0]); }
export let TOTAL = 186.23;
export const setTotal = (v) => { TOTAL = v; };

function renderShot(i, t, ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  CAM = null;
  const s = SHOTS[i]; if (!s) return;
  s[1](ctx, t, t - s[0], shotDur(i, t));
}

function maskVal(type, x, y) {
  if (type === 'wipe') return clamp(x / W + (bayer(x, y) - 0.5) * 0.12);
  if (type === 'wipeup') return clamp((H - y) / H + (bayer(x, y) - 0.5) * 0.12);
  if (type === 'ripple') { const r = Math.hypot(x - W / 2, y - H * 0.5) / Math.hypot(W / 2, H / 2); return clamp(r + (bayer(x, y) - 0.5) * 0.1); }
  if (type === 'blocks') { const b = 8, bx = Math.floor(x / b), by = Math.floor(y / b); return bayer(bx, by); }
  return bayer(x, y); // dissolve
}
function blend(pa, pb, p, type) {
  const ia = ag.getImageData(0, 0, W, H), ib = bgB.getImageData(0, 0, W, H);
  const da = ia.data, db = ib.data;
  bg.globalAlpha = 1; bg.clearRect(0, 0, W, H);
  const o = bg.createImageData(W, H), od = o.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const takeB = maskVal(type, x, y) < p;
    const s = takeB ? db : da;
    od[i] = s[i]; od[i + 1] = s[i + 1]; od[i + 2] = s[i + 2]; od[i + 3] = 255;
  }
  bg.putImageData(o, 0, 0);
}

let frameCam = null;
export function drawFrame(t) {
  if (!SHOTS.length) { bg.clearRect(0, 0, W, H); rect(bg, 0, 0, W, H, PAL.bg0); frameCam = null; return; }
  let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1][0]) i++;
  const s = SHOTS[i], o = s[2] || {};
  const d = o.d || 0;
  if (d > 0 && i > 0 && t < s[0] + d / 2) {
    // 从上一镜过渡进入本镜：A→B 按掩模切换
    const p = ease(clamp((t - (s[0] - d / 2)) / d));
    renderShot(i - 1, t, ag);
    renderShot(i, t, bgB); frameCam = CAM; // 采纳本镜相机
    blend(ag, bgB, p, o.trans || 'dissolve');
  } else {
    renderShot(i, t, bg);
    frameCam = CAM;
  }
}

export function composite(t) {
  if (!og) return;
  const cam = frameCam || { zoom: 1, cx: W / 2, cy: H / 2 };
  const zoom = cam.zoom || 1;
  const sw = Math.max(8, Math.round(W / zoom)), sh = Math.max(8, Math.round(H / zoom));
  const sx = clamp(Math.round((cam.cx || W / 2) - sw / 2), 0, W - sw);
  const sy = clamp(Math.round((cam.cy || H / 2) - sh / 2), 0, H - sh);
  og.imageSmoothingEnabled = false;
  og.clearRect(0, 0, OUTW, OUTH);
  og.drawImage(buf, sx, sy, sw, sh, 0, 0, OUTW, OUTH);
}

// ═══════════════════ scene-pool generators (场景池) ═══════════════════
// 虚空空间：深色渐变 + 漂移星点 + 极淡网格
export function voidSpace(g, t, o = {}) {
  const { tint = PAL.bg2, density = 1, grid = true, hue = PAL.vio } = o;
  if (o.clear !== false) {
    rect(g, 0, 0, W, H, PAL.bg0);
    const bands = 10;
    for (let i = 0; i < bands; i++) rect(g, 0, (H / bands) * i, W, H / bands + 1, mixCol(PAL.bg0, tint, (i / (bands - 1)) ** 1.3), 0.9);
  }
  const n = Math.round(90 * density);
  for (let i = 0; i < n; i++) {
    const x = hash2(i, 1) * W, y = hash2(i, 2) * H;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.6 + hash2(i, 3)) + i));
    const s = hash2(i, 4) > 0.9 ? 2 : 1;
    rect(g, x, y, s, s, hash2(i, 5) > 0.5 ? PAL.white : hue, tw * 0.7);
  }
  if (grid) {
    const off = (t * 6) % 24;
    for (let x = -24; x < W; x += 24) rect(g, x + off, 0, 1, H, PAL.dim2, 0.18);
    for (let y = -24; y < H; y += 24) rect(g, 0, y + off, W, 1, PAL.dim2, 0.18);
  }
}
// 无限像素网格(近地平面，透视滚动)
export function neonGrid(g, t, o = {}) {
  const { color = PAL.cyan, horizon = 0.52, speed = 26, alpha = 0.8 } = o;
  if (o.clear !== false) { rect(g, 0, 0, W, H, PAL.bg0); rect(g, 0, 0, W, H * horizon, PAL.bg1); }
  const hy = H * horizon;
  // 纵向线
  for (let k = -12; k <= 12; k++) {
    const xTop = W / 2 + k * 8, xBot = W / 2 + k * 64;
    line(g, xTop, hy, xBot, H, color, alpha * 0.5);
  }
  // 横向线(由远及近滚动)
  for (let j = 0; j < 16; j++) {
    const u = frac(j / 16 + t * speed / 400);
    const y = hy + (H - hy) * (u * u);
    rect(g, 0, y, W, 1, color, alpha * (0.2 + 0.7 * u));
  }
  rect(g, 0, hy - 1, W, 2, PAL.white, 0.5);
}
// 像素城市全景(多层剪影 + 亮窗)
export function cityPanorama(g, t, o = {}) {
  const { par = 1, palette = [PAL.vio, PAL.cyan, PAL.mag], seed = 0, base = 0.62 } = o;
  const sky = mixCol(PAL.bg0, PAL.bg2, 0.6);
  if (o.clear !== false) rect(g, 0, 0, W, H, sky);
  for (let i = 0; i < 40; i++) rect(g, hash2(i, 21) * W, hash2(i, 22) * H * 0.5, 1, 1, PAL.white, 0.5 * Math.abs(Math.sin(t + i)));
  const layers = 3;
  for (let L = 0; L < layers; L++) {
    const y0 = H * (base + L * 0.08);
    const drift = -(t * (4 + L * 6) * par) % 40;
    const col = mixCol(PAL.bg1, palette[L], 0.25 + L * 0.2);
    for (let bx = -40; bx < W + 40; bx += 1) {
      const gx = bx - drift;
      const bi = Math.floor((bx + drift) / 16);
      const bh = (0.25 + 0.6 * hash2(bi, L * 13 + seed)) * (H * 0.35);
      const bw = 10 + hash2(bi, L + 3) * 16;
      if (frac(gx / 16) * 16 < bw) rect(g, gx, y0 - bh, 14, bh + H, col, 0.96);
    }
    // 窗户
    for (let bi = 0; bi < 40; bi++) {
      const bx = bi * 12 - (t * (4 + L * 6) * par) % 12;
      const bh = (0.25 + 0.6 * hash2(bi, L * 13 + seed)) * (H * 0.35);
      for (let wy = y0 - bh + 4; wy < y0 - 4; wy += 6) for (let wx = bx + 2; wx < bx + 12; wx += 5) {
        const on = hash2(bi * 7 + wx, wy + Math.floor(t * 2)) > 0.55;
        if (on) rect(g, wx, wy, 2, 3, palette[(bi + wy) % palette.length], 0.9);
      }
    }
  }
}
// 粒子场(构建/消散通用)
export function particleField(g, t, o = {}) {
  const { n = 160, color = PAL.cyan, color2 = PAL.mag, spread = 120, cx = W / 2, cy = H / 2, mode = 'burst', life = 2.2, seed = 0, size = 2, wind = 0 } = o;
  for (let i = 0; i < n; i++) {
    let x, y, a;
    if (mode === 'burst') {
      const [pxx, pyy, u] = particle(t, i, { x0: cx, y0: cy, spread, seed, life, delay: hash2(i, seed + 5) * 1.2, g0: 40 });
      x = pxx; y = pyy; a = 1 - u;
    } else if (mode === 'converge') {
      const [pxx, pyy, u] = particle(t, i, { x0: cx, y0: cy, spread, seed, life, delay: hash2(i, seed + 5) * 1.2, g0: -40 });
      x = pxx; y = pyy; a = u;
    } else { // drift（可加 wind 水平风）
      x = cx + Math.sin(t * (0.3 + hash2(i, 2) * 0.5) + i) * spread + wind * t * 40;
      x = (((x + 8) % (W + 16)) + (W + 16)) % (W + 16) - 8;
      y = frac(hash2(i, 1) + t * 0.04 * (0.5 + hash2(i, 3))) * H;
      a = 0.35 + 0.5 * Math.abs(Math.sin(t + i));
    }
    if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
    rect(g, x, y, size, size, hash2(i, 9) > 0.5 ? color : color2, a);
  }
}
// 霓虹隧道(同心方环向心缩放)
export function neonTunnel(g, t, o = {}) {
  const { color = PAL.mag, color2 = PAL.cyan, speed = 0.5, n = 12 } = o;
  if (o.clear !== false) rect(g, 0, 0, W, H, PAL.bg0);
  const cx = W / 2, cy = H / 2;
  for (let i = n; i >= 0; i--) {
    const u = frac(i / n + t * speed);
    const s = 0.08 + u * 1.25;
    const w = W * s, h = H * s;
    const c = i % 2 ? color : color2;
    rectO(g, cx - w / 2, cy - h / 2, w, h, c, 0.85 * (1 - u * 0.7), 2);
  }
}
// 悬浮像素方块矩阵
export function blockMatrix(g, t, o = {}) {
  const { n = 40, color = PAL.build, seed = 0 } = o;
  if (o.clear !== false) rect(g, 0, 0, W, H, PAL.bg1);
  const cubes = [];
  for (let i = 0; i < n; i++) cubes.push(i);
  cubes.sort((a, b) => hash2(a, seed) - hash2(b, seed));
  for (const i of cubes) {
    const x = hash2(i, 1) * W, y = frac(hash2(i, 2) + t * 0.02 * (0.5 + hash2(i, 3))) * H;
    const s = 4 + hash2(i, 4) * 14 * (0.6 + 0.4 * Math.abs(Math.sin(t * 0.5 + i)));
    const c = hash2(i, 5) > 0.5 ? color : mixCol(color, PAL.white, 0.3);
    rectO(g, x - s / 2, y - s / 2, s, s, c, 0.85, 1);
    rect(g, x - s / 2, y - s / 2, s, 1, PAL.white, 0.4);
  }
}
// 数据流瀑布(竖列下落方块/位)
export function dataStream(g, t, o = {}) {
  const { cols = 48, color = PAL.teal, color2 = PAL.lime, seed = 0 } = o;
  if (o.clear !== false) rect(g, 0, 0, W, H, PAL.bg0);
  const cw = W / cols;
  for (let c = 0; c < cols; c++) {
    const sp = 30 + hash2(c, seed) * 90;
    const head = frac(hash2(c, seed + 1) + t * sp / H) * (H + 40) - 20;
    for (let k = 0; k < 14; k++) {
      const y = head - k * 6; if (y < -6 || y > H) continue;
      const a = (1 - k / 14) * 0.9;
      rect(g, c * cw, y, Math.max(1, cw - 1), 1 + (k === 0 ? 1 : 0), k === 0 ? PAL.white : (hash2(c * 3 + k, seed) > 0.5 ? color : color2), a);
    }
  }
}
