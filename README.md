# 《寒号鸟》霓虹像素 MV

<p align="center">
  <img src="screenshots/01-frame.jpg" width="32%" alt="霓虹像素 MV 帧 1">
  <img src="screenshots/02-frame.jpg" width="32%" alt="霓虹像素 MV 帧 2">
  <img src="screenshots/03-frame.jpg" width="32%" alt="霓虹像素 MV 帧 3">
</p>

Remotion 工程：16:9、1920×1080、30fps、约 186 秒的霓虹像素音乐 MV。叙事双线：A 线喜鹊做窝（青绿），B 线寒号鸟冻死（品红）。

## 运行

```bash
npm install
npx remotion studio
```

渲染：

```bash
npx remotion render HanhaoniaoMV out/mv.mp4
```

## 目录

| 路径 | 内容 |
|---|---|
| `src/scenes/` | 各章节场景，按 `chNN.js` 组织 |
| `src/engine/` | 确定性绘制引擎、数学、粒子 |
| `src/timing.ts` | 节拍、小节线、时间映射 |
| `src/lyrics.ts` | 歌词与字幕 |
| `public/` | 音乐与公共素材 |
| `STORYBOARD.md` | 分镜契约与硬性规则 |

## 硬性规则

- 每帧必须是时间 `t` 的纯函数；禁止 `Math.random`、`Date.now`、跨帧状态。
- 每个 shot 画满整帧，章节首尾相接。
- 逻辑坐标 480×270，×4 输出。
- 硬切与动作爆点尽量落在小节线或拍线。

## 📥 成片下载

成片已发布到 [Release v1.0.0](https://github.com/che1008611/hanhaoniao-mv/releases/tag/v1.0.0)。
## 许可证

代码与文档采用 MIT License，见 `LICENSE`。音乐、角色素材按各自来源授权。