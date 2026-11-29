import { Audio, AbsoluteFill, delayRender, continueRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setup, drawFrame, composite, OUTW, OUTH } from './engine/engine.js';
import { overlay } from './overlay.js';
import './scenes/index.js';

let bootP: Promise<void> | null = null;
let outC: HTMLCanvasElement | null = null;

const ensureBoot = (): Promise<void> => {
  if (!bootP) {
    bootP = (async () => {
      outC = document.createElement('canvas');
      outC.width = OUTW;
      outC.height = OUTH;
      await setup(outC, { url: staticFile });
    })();
  }
  return bootP;
};

export const HanhaoniaoMV: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender('engine boot + font + sprites', { timeoutInMilliseconds: 60000 }));
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    let alive = true;
    ensureBoot().then(() => {
      if (!alive) return;
      continueRender(handle);
      setBooted(true);
    });
    return () => { alive = false; };
  }, [handle]);

  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c || !outC || !booted) return;
    const t = frame / fps;
    drawFrame(t);
    overlay(t);
    composite(t);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, OUTW, OUTH);
    ctx.drawImage(outC, 0, 0);
  }, [frame, fps, booted]);

  void durationInFrames;
  return (
    <AbsoluteFill style={{ backgroundColor: '#04050d' }}>
      <canvas ref={canvasRef} width={OUTW} height={OUTH} style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
      <Audio src={staticFile('hanhaoniao.mp3')} />
    </AbsoluteFill>
  );
};
