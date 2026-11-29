// ch00.js — Intro (0.00–7.25s) · 参考章节(其他章节代理照此写)。
//
// 契约:
//   import { ...原语 } from '../engine/engine.js';
//   import { BEAT, beatPhase, snapBar } from '../timing';
//   shots([[t0, fn, opts], ...]);  fn(g, t, lt, dur) 必须画满整帧(含背景)。
//   g 是 480×270 逻辑画布；所有画面必须是 t 的纯函数(禁 random/Date/跨帧状态)。
//   opts: { trans:'cut'|'dissolve'|'wipe'|'wipeup'|'ripple'|'blocks', d:秒 } —— 本镜“入场”过渡。
//   场景池可用: voidSpace / neonGrid / cityPanorama / particleField / neonTunnel / blockMatrix / dataStream
//   原语: rect rectO disc ellip line px rectO text fillPts particle bayer
//   角色: char(g,'magpie'|'squirrel', x,y, t, {mode,scale,flip,alpha,smooth})
//   相机: setCam({zoom,cx,cy})  (整数化后用于 composite 的源矩形)
import {
  W, H, PAL, shots, setCam, mixCol,
  clamp, seg, easeOut, backOut, text, disc,
  voidSpace, neonGrid, cityPanorama, particleField, dataStream,
} from '../engine/engine.js';

import { beatPhase } from '../timing';

// 0.00–2.00 · 冷开场：虚空 + 飘浮粒子 + 中心微光
function shotVoid(g, t, lt) {
  voidSpace(g, t, { density: 0.7, grid: false, tint: PAL.bg1 });
  particleField(g, t, { n: 80, mode: 'drift', color: PAL.cyan, color2: PAL.vio, spread: W * 0.5, size: 1 });
  const k = Math.abs(Math.sin(t * 1.4));
  disc(g, W / 2, H / 2 + 12, 6 + k * 4, mixCol(PAL.bg2, PAL.cyan, 0.5 * k), 0.5 * k);
  setCam({ zoom: 1 + 0.06 * easeOut(seg(lt, 0, 2)), cx: W / 2, cy: H / 2 });
}

// 2.00–4.60 · 数据流 + 城市剪影浮现
function shotCity(g, t, lt) {
  dataStream(g, t, { cols: 40, color: PAL.teal, color2: PAL.cyan });
  const ap = easeOut(seg(lt, 0, 1.4));
  g.globalAlpha = ap;
  cityPanorama(g, t, { par: 1 });
  g.globalAlpha = 1;
  setCam({ zoom: 1.04, cx: W / 2, cy: H / 2 + 6 });
}

// 4.60–7.25 · 霓虹网格冲刺 + “寒号鸟”像素标题浮现
function shotTitle(g, t, lt) {
  neonGrid(g, t, { horizon: 0.56, speed: 34, color: PAL.mag });
  particleField(g, t, { n: 90, mode: 'drift', color: PAL.mag, color2: PAL.cyan, spread: W * 0.55, size: 1 });
  const p = easeOut(seg(lt, 0.15, 1.0));
  const sc = 0.6 + 0.4 * backOut(clamp(p));
  const y = H * 0.40;
  g.save();
  g.globalAlpha = p;
  text(g, '寒号鸟', W / 2, y - 14, { size: 12 * 2, color: PAL.white, align: 'center', outline: PAL.mag });
  text(g, 'HAN HAO NIAO', W / 2, y + 14, { size: 12, color: PAL.cyan, align: 'center', outline: PAL.bg0 });
  g.restore();
  void sc;
  const beatK = 1 - beatPhase(t);
  setCam({ zoom: 1.05 + 0.03 * (beatK < 0.12 ? 1 : 0), cx: W / 2, cy: H * 0.46 });
}

export const CH00 = [
  [0.0, shotVoid, { trans: 'cut' }],
  [2.0, shotCity, { trans: 'dissolve', d: 0.5 }],
  [4.6, shotTitle, { trans: 'wipe', d: 0.5 }],
];
shots(CH00);
