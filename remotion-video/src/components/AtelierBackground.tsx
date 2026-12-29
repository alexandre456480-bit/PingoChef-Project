import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import { noise2D } from "@remotion/noise";
import { THEME } from "../theme";
import { clamp } from "../lib/motion";

export type BackgroundVariant = "champagne" | "night" | "ivory";

const TAILOR_PATH_1 =
  "M -60 420 C 260 220, 480 680, 1140 340";
const TAILOR_PATH_2 =
  "M -80 1480 C 320 1220, 740 1720, 1160 1320";

export const AtelierBackground: React.FC<{
  variant?: BackgroundVariant;
  showStitch?: boolean;
  showGrid?: boolean;
  blurPx?: number;
}> = ({ variant = "champagne", showStitch = true, showGrid = false, blurPx = 0 }) => {
  const frame = useCurrentFrame();

  const driftX = noise2D("bg-x", frame * 0.008, 0) * 75;
  const driftY = noise2D("bg-y", 0, frame * 0.008) * 75;
  const driftX2 = noise2D("bg-x2", frame * 0.006, 4) * 90;
  const driftY2 = noise2D("bg-y2", 4, frame * 0.006) * 90;

  const stitchProgress = clamp(frame, [0, 120], [0.15, 1]);
  const evolved1 = evolvePath(stitchProgress, TAILOR_PATH_1);
  const evolved2 = evolvePath(stitchProgress, TAILOR_PATH_2);

  const isNight = variant === "night";
  const isIvory = variant === "ivory";

  const baseBg = isNight
    ? THEME.colors.burgundyNight
    : isIvory
      ? THEME.colors.ivory
      : THEME.colors.cream;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: baseBg,
        overflow: "hidden",
        filter: blurPx > 0.1 ? `blur(${blurPx}px)` : undefined,
      }}
    >
      {/* Organic silk ambient light fields */}
      <div
        style={{
          position: "absolute",
          inset: -200,
          background: isNight
            ? `radial-gradient(760px circle at ${30 + driftX * 0.1}% ${28 + driftY * 0.1}%, rgba(122, 18, 38, 0.55), transparent 65%),
               radial-gradient(720px circle at ${75 + driftX2 * 0.1}% ${78 + driftY2 * 0.1}%, rgba(200, 157, 84, 0.18), transparent 60%)`
            : isIvory
              ? `radial-gradient(880px circle at ${50 + driftX * 0.08}% ${35 + driftY * 0.08}%, rgba(234, 219, 198, 0.72), transparent 68%),
                 radial-gradient(700px circle at ${80 + driftX2 * 0.08}% ${80 + driftY2 * 0.08}%, rgba(232, 207, 200, 0.45), transparent 65%)`
              : `radial-gradient(820px circle at ${22 + driftX * 0.1}% ${20 + driftY * 0.1}%, rgba(234, 219, 198, 0.95), transparent 66%),
                 radial-gradient(840px circle at ${82 + driftX2 * 0.1}% ${76 + driftY2 * 0.1}%, rgba(216, 176, 167, 0.65), transparent 64%),
                 radial-gradient(640px circle at ${52 - driftX * 0.08}% ${48 + driftY2 * 0.08}%, rgba(250, 246, 240, 0.85), transparent 60%)`,
        }}
      />

      {/* Fine tailoring dot grid */}
      {showGrid && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: isNight
              ? "radial-gradient(rgba(234, 209, 150, 0.16) 1.5px, transparent 1.5px)"
              : "radial-gradient(rgba(122, 18, 38, 0.11) 1.5px, transparent 1.5px)",
            backgroundSize: "44px 44px",
            opacity: 0.85,
          }}
        />
      )}

      {/* Animated couture pattern stitch lines */}
      {showStitch && (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{
            position: "absolute",
            inset: 0,
            opacity: isNight ? 0.24 : 0.28,
          }}
        >
          <path
            d={TAILOR_PATH_1}
            fill="none"
            stroke={isNight ? THEME.colors.goldLight : THEME.colors.gold}
            strokeWidth={2}
            strokeDasharray="10 10"
            strokeDashoffset={-frame * 0.5}
            opacity={evolved1.strokeDasharray ? 1 : 0.8}
          />
          <path
            d={TAILOR_PATH_2}
            fill="none"
            stroke={isNight ? THEME.colors.gold : THEME.colors.burgundy}
            strokeWidth={1.75}
            strokeDasharray="8 12"
            strokeDashoffset={frame * 0.4}
            opacity={evolved2.strokeDasharray ? 0.85 : 0.7}
          />
        </svg>
      )}

      {/* Subtle vignette for luxury depth */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: isNight
            ? "radial-gradient(circle at 50% 48%, transparent 45%, rgba(10, 1, 4, 0.72) 100%)"
            : "radial-gradient(circle at 50% 50%, transparent 62%, rgba(78, 9, 22, 0.08) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
