import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";

const DUST = Array.from({ length: 22 }, (_, i) => ({
  x: 160 + ((i * 197) % 760),
  y: 420 + ((i * 131) % 980),
  size: 5 + (i % 4) * 3,
  driftX: ((i % 5) - 2) * 28,
  driftY: -50 - (i % 6) * 25,
}));

export const Scene3Realization: React.FC = () => {
  const frame = useCurrentFrame(); // 0..95 (global 273..368)
  const { fps } = useVideoConfig();

  // Phase 1 (0..37): "Ele não achou caro."
  const p1Spring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 210, mass: 0.7 },
  });
  const p1Opacity = interpolate(frame, [0, 6, 33, 38], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Phase 2 (37..95): "Ele nem chegou a sentir VONTADE."
  const p2TopSpring = spring({
    frame: Math.max(0, frame - 37),
    fps,
    config: { damping: 15, stiffness: 220, mass: 0.7 },
  });
  const boxSpring = spring({
    frame: Math.max(0, frame - 51),
    fps,
    config: { damping: 12, stiffness: 260, mass: 0.65 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.cream,
        fontFamily: FONTS.sans,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {/* Dissipating dust particles echoing the lost customer */}
      {DUST.map((d, idx) => {
        const prog = interpolate(frame, [0, 42], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const op = interpolate(frame, [0, 10, 42], [0.45, 0.35, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: d.x,
              top: d.y,
              width: d.size,
              height: d.size,
              borderRadius: "50%",
              background: "#1A1718",
              opacity: op,
              translate: `${d.driftX * prog}px ${d.driftY * prog}px`,
            }}
          />
        );
      })}

      {/* Phase 1: "Ele não achou caro." */}
      <div
        style={{
          position: "absolute",
          padding: "0 90px",
          textAlign: "center",
          opacity: p1Opacity,
          scale: String(0.9 + 0.1 * p1Spring),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontSize: 74,
            fontWeight: 600,
            color: PINGO_COLORS.ink,
            letterSpacing: "-0.025em",
            lineHeight: 1.15,
          }}
        >
          Ele não achou
        </span>
        <span
          style={{
            fontSize: 132,
            fontWeight: 800,
            color: PINGO_COLORS.ink,
            letterSpacing: "-0.04em",
            lineHeight: 1.02,
          }}
        >
          caro.
        </span>
      </div>

      {/* Phase 2: "Ele nem chegou a sentir VONTADE." */}
      {frame >= 37 && (
        <div
          style={{
            position: "absolute",
            padding: "0 80px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
          }}
        >
          <span
            style={{
              fontSize: 66,
              fontWeight: 600,
              color: PINGO_COLORS.ink,
              letterSpacing: "-0.025em",
              opacity: interpolate(frame, [37, 43], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: `0px ${32 * (1 - p2TopSpring)}px`,
            }}
          >
            Ele nem chegou a sentir
          </span>

          <div
            style={{
              backgroundColor: PINGO_COLORS.burgundy,
              padding: "22px 54px",
              borderRadius: 28,
              scale: String(0.65 + 0.35 * boxSpring),
              opacity: interpolate(frame, [50, 54], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              boxShadow: "0 26px 65px rgba(110, 20, 35, 0.35)",
            }}
          >
            <span
              style={{
                fontSize: 122,
                fontWeight: 800,
                color: PINGO_COLORS.cream,
                letterSpacing: "-0.03em",
                lineHeight: 1,
              }}
            >
              VONTADE
              <span style={{ color: PINGO_COLORS.orangeBright }}>.</span>
            </span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
