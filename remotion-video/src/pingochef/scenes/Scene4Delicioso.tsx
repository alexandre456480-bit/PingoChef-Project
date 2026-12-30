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

const FALLING_CHARS = "delicioso!!!".split("");

export const Scene4Delicioso: React.FC = () => {
  const frame = useCurrentFrame(); // 0..168 (global 368..536)
  const { fps } = useVideoConfig();

  // Menu line entrance (0..18)
  const lineSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 190, mass: 0.75 },
  });

  // "delicioso!!!" writes in around frame 32..68 (global 400..436)
  const writeProgress = interpolate(frame, [30, 58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Underline swoosh draws right after
  const underlineLen = 580;
  const underlineOffset = interpolate(frame, [44, 68], [underlineLen, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Fall / crumble starts around frame 118 (global 486: "fome lendo um texto")
  const crumbleActive = frame >= 116;

  // Bottom text beats:
  // 0..32:   "Aí muita gente..."
  // 32..94:  "escreve 'delicioso' do lado do nome..."
  // 94..168: "como se alguém sentisse fome lendo um texto."
  const isPhase1 = frame < 94;

  const p2Spring = spring({
    frame: Math.max(0, frame - 94),
    fps,
    config: { damping: 15, stiffness: 210, mass: 0.7 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.cream,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Top-Center: The Plain Menu Line + "delicioso!!!" */}
      <div
        style={{
          position: "absolute",
          top: 470,
          left: 95,
          right: 95,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* Plain Text Menu Row */}
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            paddingBottom: 18,
            borderBottom: "4px solid #1E1B1C",
            opacity: interpolate(frame, [0, 10], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: `0px ${40 * (1 - lineSpring)}px`,
          }}
        >
          <span
            style={{
              fontSize: 64,
              fontWeight: 800,
              color: PINGO_COLORS.ink,
              letterSpacing: "-0.03em",
            }}
          >
            X-Tudo
          </span>
          <span
            style={{
              fontSize: 64,
              fontWeight: 800,
              fontFamily: FONTS.mono,
              color: PINGO_COLORS.ink,
            }}
          >
            R$ 34,00
          </span>
        </div>

        {/* Handwritten "delicioso!!!" with crumbling physics */}
        <div
          style={{
            marginTop: 48,
            position: "relative",
            height: 180,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: FONTS.hand,
              fontSize: 138,
              fontWeight: 700,
              color: PINGO_COLORS.ink,
              lineHeight: 1,
            }}
          >
            {FALLING_CHARS.map((ch, idx) => {
              const charReveal = interpolate(
                writeProgress,
                [idx / FALLING_CHARS.length, (idx + 1.5) / FALLING_CHARS.length],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
              );

              const fallDelay = 116 + idx * 2.2;
              const ft = Math.max(0, frame - fallDelay);
              const fallY = crumbleActive ? ft * ft * 0.95 : 0;
              const fallX = crumbleActive ? ((idx % 2 === 0 ? -1 : 1) * ft * 2.4) : 0;
              const fallRot = crumbleActive ? ((idx % 2 === 0 ? -1 : 1) * ft * 6.5) : -3;
              const fallOp = crumbleActive
                ? interpolate(ft, [0, 16, 28], [1, 0.85, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : charReveal;

              return (
                <span
                  key={idx}
                  style={{
                    display: "inline-block",
                    opacity: fallOp,
                    translate: `${fallX}px ${fallY + (1 - charReveal) * 24}px`,
                    rotate: `${fallRot}deg`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>

          {/* Animated hand-drawn swoosh underline */}
          <svg
            width="580"
            height="42"
            viewBox="0 0 580 42"
            style={{
              position: "absolute",
              bottom: 6,
              opacity: crumbleActive
                ? interpolate(frame, [116, 130], [1, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : 1,
            }}
          >
            <path
              d="M 16 26 Q 290 4 564 20"
              fill="none"
              stroke={PINGO_COLORS.burgundy}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={underlineLen}
              strokeDashoffset={underlineOffset}
            />
          </svg>
        </div>
      </div>

      {/* Bottom Kinetic Narration Caption */}
      <div
        style={{
          position: "absolute",
          bottom: 300,
          left: 85,
          right: 85,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {isPhase1 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span
              style={{
                fontSize: 58,
                fontWeight: 600,
                color: PINGO_COLORS.inkMuted,
                lineHeight: 1.2,
              }}
            >
              {frame < 30 ? "Aí muita gente escreve" : "escreve isso"}
            </span>
            <span
              style={{
                fontSize: 88,
                fontWeight: 800,
                color: PINGO_COLORS.ink,
                letterSpacing: "-0.03em",
                lineHeight: 1.05,
                marginTop: 6,
              }}
            >
              {frame < 30 ? "“delicioso”" : "do lado do nome..."}
            </span>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              translate: `0px ${28 * (1 - p2Spring)}px`,
            }}
          >
            <span
              style={{
                fontSize: 56,
                fontWeight: 600,
                color: PINGO_COLORS.inkMuted,
                lineHeight: 1.2,
              }}
            >
              como se alguém sentisse
            </span>
            <span
              style={{
                fontSize: 92,
                fontWeight: 800,
                color: PINGO_COLORS.ink,
                letterSpacing: "-0.035em",
                lineHeight: 1.04,
                marginTop: 6,
              }}
            >
              fome lendo texto.
            </span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
