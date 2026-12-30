import React from "react";
import { Composition } from "remotion";
import { PingoChefVitrine } from "./pingochef/PingoChefVitrine";
import { PINGO_VIDEO } from "./pingochef/constants";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="PingoChefVitrine"
      component={PingoChefVitrine}
      durationInFrames={PINGO_VIDEO.durationInFrames}
      fps={PINGO_VIDEO.fps}
      width={PINGO_VIDEO.width}
      height={PINGO_VIDEO.height}
    />
  );
};
