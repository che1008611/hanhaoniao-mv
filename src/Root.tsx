import { Composition } from 'remotion';
import { HanhaoniaoMV } from './HanhaoniaoMV';
import { FPS, TOTAL_FRAMES } from './timing';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="HanhaoniaoMV"
      component={HanhaoniaoMV}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};
