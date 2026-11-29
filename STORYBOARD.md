# 《寒号鸟》霓虹像素 MV · 分镜契约 (STORYBOARD)

16:9 · 1920×1080 · 30fps · 时长 186.215s (5587 帧) · 无配音 · 逐段中文字幕 · 电子乐 136.001 BPM。
美术方向：**全新抽象霓虹像素**。叙事双线：**A 线=构建（喜鹊做窝，青绿 `PAL.build`）** / **B 线=消散（寒号鸟冻死，品红红 `PAL.decay`）**。

> 本文件是**主代理**维护的唯一契约。章节代理只新建/修改自己的 `src/scenes/chNN.js`，**禁止**改 `src/engine/engine.js`、`src/overlay.js`、`src/scenes/index.js`、`src/HanhaoniaoMV.tsx`、`src/timing.ts`、`src/lyrics.ts` 或其他章节文件。发现引擎缺能力，在交付说明里写「需引擎支持：X」，不要自己改。

---

## 1. 硬性契约（违反即返工）

1. **纯函数**：画面必须是全局时间 `t` 的纯函数。禁止 `Math.random`、`Date.now`、`performance.now`、跨帧可变状态、`setTimeout`。乱序渲染同一 t 必须逐像素一致。随机感一律用 `hash / hash2 / noise1 / noise2`。
2. **整帧绘制**：每个 shot 的 `fn(g,t,lt,dur)` 必须画满整帧（含背景），不要假设上层还有别的画面（除非是过渡混合帧）。
3. **连续铺满**：一个章节的 shots 必须从章节起点**首尾相接**铺到章节终点（终点=下一章节起点）。不得留空档、不得越过章节窗口。
4. **逻辑坐标**：`g` 是 480×270 逻辑画布。所有坐标用像素整数感（可 `Math.round`），最终 ×4 输出。不要用大数坐标。
5. **节拍对齐**：所有硬切、动作爆点、字幕相关的视觉爆点尽量落在 **小节线**（`snapBar`）或至少 **拍线**（`snapBeat`）上。
6. **性能**：单帧绘制 < ~120ms。避免每帧 `getImageData` 大循环、避免每帧新建大量 canvas。粒子数 ≤ ~250。`overlay.js` 已负责字幕，章节**不要**再画字幕。
7. **自检可渲染**：交付前必须跑通 `npx remotion still HanhaoniaoMV out/chk/<your>_fN.png --frame=N` 至少 2 帧（章节内不同 shot），确认无报错、画面正常。

---

## 2. 引擎 API 速查（`import { ... } from '../engine/engine.js'`）

**常量**：`W=480, H=270, SCALE=4, TAU`；`PAL`（配色，见下）。

**数学**（全确定性）：`clamp, lerp, frac`；缓动 `ease, easeIn, easeOut, backOut, elasticOut`；区间 `seg(t,a,b)→0..1`；脉冲 `pulse(t,c,w)`（高斯）、`pulse2`（三角）；`step(t,fps)` 阶梯、`on2s(t,fps)` 整数帧号；`wob(t,f,p)` 正弦；`mixCol(c0,c1,t)` 混色；`hash(n)`、`hash2(a,b)`、`noise1(x,seed)`、`noise2(x,y,seed)`、`bayer(x,y)`（0..1 有序抖动）。

**原语**（画进 `g`）：`px(g,x,y,c,a)`、`rect(g,x,y,w,h,c,a)`、`rectO(...)`（描边）、`disc(g,cx,cy,r,c,a)`、`ellip(g,cx,cy,rx,ry,c,a)`、`line(g,x0,y0,x1,y1,c,a)`（Bresenham）、`text(g,str,x,y,{size,color,align,outline,alpha})`、`textWidth(str,size)`、`fillPts(g,pts,c,p,seed)`、`particle(t,i,{x0,y0,vx,vy,g0,spread,seed,life,delay})→[x,y,u]`。

**相机**（每个 shot 内调一次，作用于 composite 的整数源矩形）：`setCam({ zoom, cx, cy })`（`zoom>1` 推近，`cx/cy` 为逻辑坐标中心）。默认 identity。

**角色**：`char(g, 'magpie'|'squirrel', x, y, t, { mode:'fly'|'talk'|'lazy', scale, flip, alpha, fps=8, frame, smooth=true })`。
- 喜鹊：`mode:'fly'`（飞行）或 `'talk'`（张嘴）。
- 寒号鸟（鼯鼠）：`mode:'lazy'`（懒躺）。原始 76/84px，`scale≈0.35–0.6` 比较合适。

**场景池生成器**（可直接用，也可只借用其中一部分再叠加内容）：
- `voidSpace(g,t,{density,grid,tint,hue})` 虚空+星点+淡网格
- `neonGrid(g,t,{color,horizon,speed,alpha})` 透视霓虹网格地面
- `cityPanorama(g,t,{par,palette,seed,base})` 多层像素城市剪影+亮窗
- `particleField(g,t,{n,color,color2,spread,cx,cy,mode:'burst'|'converge'|'drift',life,seed,size})` 粒子场
- `neonTunnel(g,t,{color,color2,speed,n})` 同心方环隧道
- `blockMatrix(g,t,{n,color,seed})` 悬浮像素方块矩阵
- `dataStream(g,t,{cols,color,color2,seed})` 数据流瀑布

**注册**（文件末尾）：`shots([[t0, fn, opts], ...])`。
`opts.trans ∈ 'cut'|'dissolve'|'wipe'|'wipeup'|'ripple'|'blocks'`（本镜入场过渡类型），`opts.d` 过渡秒数（默认 0=硬切，建议 0.35–0.6）。

**节拍**（`import { BEAT, BAR, beatTime, beatIndex, snapBeat, snapBar, beatPhase } from '../timing'`）：`BEAT=0.4412, BAR=1.7647, BEAT0=0.1885`。

**配色** `PAL`：`bg0 #04050d, bg1 #080d20, bg2 #0f1735, bg3 #182352, ink #010206, white #eaf6ff, dim #42507f, dim2 #2a3663, cyan #2ee6ff, mag #ff36b8, vio #8b5cff, lime #9dff45, amber #ffc23e, red #ff3d5e, orange #ff7a2f, teal #38ffd0, blue #4a7dff, snow #cfe6ff, warm #ffd9a0, ash #6b6f86, build #7dffcf(A线), decay #ff5a7a(B线)`。

---

## 3. 章节分镜表

| 章节 | 文件 | 窗口(s) | 结构 | 情绪/线 | 场景池建议 | 蒙太奇 |
|---|---|---|---|---|---|---|
| Intro | `ch00.js` ✅ | 0.19–7.25 | Intro | 冷开 → 建立 | 虚空/数据流/网格 | 抒情 |
| V1 世界 | `ch01.js` ✅ | 7.25–44.50 | Verse1 | 建立世界，A线登场 | 石崖/河/杨树（网格化）、城市全景、粒子 | 平行 |
| V2 对白 | `ch02.js` ✅ | 44.50–75.50 | Verse2 | 喜鹊忙碌 vs 寒号鸟懒 | 分屏/双线并置、方块矩阵、隧道 | 对比/平行 |
| C1 寒风 | `ch03.js` ✅ | 75.50–101.50 | Chorus1 | 冬天到、哆嗦哀号 | 隧道、波纹、暴风雪粒子 | 节奏/交叉 |
| V3 劝告 | `ch04.js` ✅ | 101.50–117.50 | Verse3 | 天晴、劝、得过且过 | 网格、粒子、暖冷对撞 | 对比 |
| C2 极寒 | `ch05.js` ✅ | 117.50–156.00 | Chorus2 | 大雪冰窖、哀号顶点 | 暴雪、冰晶、黑洞/坍缩 | 节奏/隐喻 |
| Outro | `ch06.js` ✅ | 156.00–186.21 | Outro | 天亮、呼唤、已冻死 | 虚空、微光、余韵 | 抒情/隐喻 |

**状态：全部 7 章完成 ✓ · lint/tsc 通过 ✓ · 全片渲染完成 ✓**
成品：`out/hanhaoniao_full.mp4`（1920×1080 · 30fps · 186.219s · 95 MB）。
命令：`npx remotion render HanhaoniaoMV out/hanhaoniao_full.mp4`。

**引擎新增能力（主代理已加，向后兼容）**：`char` 的 `tint/tintAmt/dark`、`clip(g,x,y,w,h,fn)`、`glow(g,cx,cy,r,c,strength,steps)`、场景池 `{clear:false}`（可叠加）、`particleField` 的 `wind`。

**音画同步修复（2026-10-16）**：① 节拍网格错（旧 136.0 BPM / phase 0.1885 → 真实 **138.141 BPM / phase 0.138**，旧网格到曲末漂移约 2.9s）；② 歌词/段界原为结构估计（最多偏 ~9s）→ 改用已验证 cue 表（`hanhaoniao-pixel/src/cues.js`，26 条）。为使既有分镜落到真实音乐上，`engine.js` 增加单调 **时间轴 conform**（旧编排锚点→真实段界：0→0 / 7.25→8.8 / 44.5→45.2 / 75.5→83.6 / 101.5→109.5 / 117.5→134.4 / 156→160.6 / 186.215→186.23），章节切点在导入时用新 `snapBar` 重新吸附。生成器 `tools/mktiming.mjs`、`tools/mklyrics.mjs` 已同步（可安全重跑）。
**后续可选改进**：`overlay.js` 每帧新建小 canvas 可缓存优化；`cityPanorama` 仍建议加 `sky:false`。

**歌词行（分段字幕，已由 overlay 自动绘制，供分镜参考）** 见 `src/lyrics.ts`。章节应对齐自己窗口内的歌词行做视觉呼应（例如喜鹊说话时正脸朝左，寒号鸟躺卧时画面下沉）。

---

## 4. 视觉规范

- **像素感**：硬边、整数、有限配色；用 `bayer` 抖动做渐变/溶解而不要模糊。
- **发光**：用**阶梯式叠加**（多层递减 alpha 的 `disc`/`rectO`）模拟辉光，禁止 `shadowBlur`。
- **A/B 双线色彩**：A 线青绿 `PAL.build`、B 线品红红 `PAL.decay`；两条线越到后面越对撞，C2 达到最强烈对比。
- **角色出场**：喜鹊有活力（右→左飞行、上下浮动），寒号鸟懒散（躺卧、几乎不动、逐渐下沉/变暗）。
- **构图**：留出底部 ~40px 给字幕，主要构图元素避开底部正中。

## 5. 禁止事项（来自 P(doom) 约定 + 本片）

- ❌ 全屏纯色闪白/闪黑转场（用像素溶解/擦除/波纹代替）。
- ❌ 角落 HUD / 仪表盘 / 进度角标 / 电影黑边。
- ❌ 每帧重建大 canvas、每帧全屏 `getImageData`。
- ❌ 章节再画一遍字幕。
- ❌ 修改共享文件（引擎/overlay/index/root/host/timing/lyrics）。

## 6. 交付物

- 新增 `src/scenes/chNN.js`，导出并 `shots(...)` 注册本窗口的所有 shot。
- 交付说明：章节窗口、shot 列表(t0/内容/过渡)、用到的场景池与色板、`remotion still` 自检截图路径。

## 7. 验证命令（在项目根 `D:\数据opencode\projects\hanhaoniao-mv`）

```
npx remotion still HanhaoniaoMV out/chk/chNN_a.png --frame=<帧号>
npx remotion still HanhaoniaoMV out/chk/chNN_b.png --frame=<帧号>
```
（帧号 = 秒 × 30，例如 20s → 600）
