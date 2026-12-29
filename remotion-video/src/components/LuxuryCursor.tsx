import React from "react";
import { useCurrentFrame } from "remotion";
import { THEME } from "../theme";
import { Waypoint, clamp, evaluateCursorPath } from "../lib/motion";

export const LuxuryCursor: React.FC<{
  waypoints: readonly Waypoint[];
  fadeInFrame?: number;
  fadeOutFrame?: number;
  size?: number;
}> = ({ waypoints, fadeInFrame = 0, fadeOutFrame = 9999, size = 56 }) => {
  const frame = useCurrentFrame();
  const prev = evaluateCursorPath(Math.max(0, frame - 1), waypoints);
  const curr = evaluateCursorPath(frame, waypoints);

  const vx = curr.x - prev.x;
  const tilt = clamp(vx * 0.35, [-14, 14]);

  const opacityIn = clamp(frame, [fadeInFrame, fadeInFrame + 8], [0, 1]);
  const opacityOut = clamp(frame, [fadeOutFrame - 8, fadeOutFrame], [1, 0]);
  const opacity = Math.min(opacityIn, opacityOut);

  if (opacity <= 0.01) return null;

  const rippleScale = 0.4 + curr.clickProgress * 2.1;
  const rippleOpacity =
    curr.clickProgress > 0 && curr.clickProgress < 1
      ? (1 - curr.clickProgress) * 0.65
      : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: `translate3d(${curr.x}px, ${curr.y}px, 0)`,
        opacity,
        pointerEvents: "none",
        zIndex: 90,
      }}
    >
      {/* Click shockwave ring */}
      {rippleOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: -26,
            top: -26,
            width: 52,
            height: 52,
            borderRadius: "50%",
            border: `3px solid ${THEME.colors.gold}`,
            boxShadow: `0 0 18px rgba(200, 157, 84, 0.5)`,
            transform: `scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      )}

      {/* Precision vector pointer */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        style={{
          transform: `translate(-4px, -3px) scale(${curr.scale}) rotate(${tilt}deg)`,
          transformOrigin: "4px 3px",
          filter: "drop-shadow(0 10px 18px rgba(36, 4, 11, 0.34))",
        }}
      >
        <path
          d="M 4 3 L 4 29 L 11.2 22.4 L 16.5 32.2 L 20.6 30.1 L 15.2 20.3 L 25.5 19.8 Z"
          fill={THEME.colors.ink}
          stroke={THEME.colors.white}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
