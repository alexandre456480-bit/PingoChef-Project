import React from "react";
import {
  AbsoluteFill,
  Img,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";

const LAYERS = [
  { file: "pingochef/photos/burger_layer_1.png", explodedY: -175, explodedRot: -4.5 },
  { file: "pingochef/photos/burger_layer_2.png", explodedY: -55, explodedRot: 2.5 },
  { file: "pingochef/photos/burger_layer_3.png", explodedY: 55, explodedRot: -2.2 },
  { file: "pingochef/photos/burger_layer_4.png", explodedY: 165, explodedRot: 3.5 },
] as const;

const EMBERS = [
  { x: 180, y: 820, size: 7, speed: 1.4, phase: 0.2 },
  { x: 870, y: 740, size: 9, speed: 1.8, phase: 1.1 },
  { x: 260, y: 520, size: 6, speed: 1.2, phase: 2.4 },
  { x: 820, y: 460, size: 8, speed: 1.6, phase: 0.8 },
  { x: 540, y: 310, size: 6, speed: 1.1, phase: 1.9 },
  { x: 740, y: 880, size: 7, speed: 1.5, phase: 2.9 },
];

export const Scene1Opening: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Assemble snap right when narrator says "que dá fome" (~1.00s = frame 30)
  const assembleSpring = spring({
    frame: Math.max(0, frame - 29),
    fps,
    config: { damping: 14, stiffness: 240, mass: 0.7 },
  });

  const isAssembled = frame >= 36;

  // Impact punch on assemble
  const impactScale = spring({
    frame: Math.max(0, frame - 31),
    fps,
    config: { damping: 11, stiffness: 280, mass: 0.6 },
  });
  const heroScale =
    frame < 29
      ? interpolate(frame, [0, 29], [0.92, 1.0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : 1 + Math.sin(impactScale * Math.PI) * 0.08 + (frame - 29) * 0.0025;

  // Warm radial glow intensifies on assemble
  const glowOpacity = interpolate(frame, [0, 28, 34, 60], [0.22, 0.35, 0.72, 0.55], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Headline Phase 1 (0..29): "Por que tem cardápio"
  const phase1Opacity = interpolate(frame, [0, 6, 26, 30], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const phase1Y = interpolate(frame, [0, 10], [42, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Headline Phase 2 (30..61): "que dá FOME"
  const phase2Spring = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: { damping: 13, stiffness: 240, mass: 0.65 },
  });
  const phase2Opacity = interpolate(frame, [29, 33], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.black,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Warm appetizing studio backlight */}
      <div
        style={{
          position: "absolute",
          top: 230,
          left: "50%",
          marginLeft: -430,
          width: 860,
          height: 860,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(242,92,42,0.58) 0%, rgba(168,38,44,0.22) 45%, rgba(8,8,11,0) 72%)",
          opacity: glowOpacity,
          filter: "blur(24px)",
        }}
      />

      {/* Subtle warm embers floating upward */}
      {EMBERS.map((e, idx) => {
        const yOff = -(frame * e.speed * 1.4);
        const xOff = Math.sin(frame * 0.08 + e.phase) * 14;
        const op = 0.25 + 0.35 * Math.abs(Math.sin(frame * 0.09 + e.phase));
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: e.x,
              top: e.y,
              width: e.size,
              height: e.size,
              borderRadius: "50%",
              background: PINGO_COLORS.orangeBright,
              boxShadow: `0 0 16px ${PINGO_COLORS.orange}`,
              opacity: op,
              translate: `${xOff}px ${yOff}px`,
            }}
          />
        );
      })}

      {/* Hero Burger Stage */}
      <div
        style={{
          position: "absolute",
          top: 280,
          left: "50%",
          marginLeft: -410,
          width: 820,
          height: 680,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          scale: String(heroScale),
        }}
      >
        {!isAssembled ? (
          LAYERS.map((layer, idx) => {
            const floatY = Math.sin(frame * 0.14 + idx * 1.1) * 9 * (1 - assembleSpring);
            const curY = layer.explodedY * (1 - assembleSpring) + floatY;
            const curRot = layer.explodedRot * (1 - assembleSpring);
            return (
              <Img
                key={layer.file}
                src={staticFile(layer.file)}
                style={{
                  position: "absolute",
                  width: 780,
                  height: 646,
                  objectFit: "contain",
                  translate: `0px ${curY}px`,
                  rotate: `${curRot}deg`,
                  filter: "drop-shadow(0 28px 34px rgba(0,0,0,0.75))",
                }}
              />
            );
          })
        ) : (
          <Img
            src={staticFile("pingochef/photos/burger_cutout.png")}
            style={{
              width: 780,
              height: 646,
              objectFit: "contain",
              filter:
                "drop-shadow(0 30px 48px rgba(0,0,0,0.85)) drop-shadow(0 0 38px rgba(242,92,42,0.28))",
            }}
          />
        )}
      </div>

      {/* Kinetic Typography — Bottom Safe Area */}
      <div
        style={{
          position: "absolute",
          bottom: 290,
          left: 80,
          right: 80,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        {/* Phase 1 */}
        <div
          style={{
            position: "absolute",
            opacity: phase1Opacity,
            translate: `0px ${phase1Y}px`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 66,
              fontWeight: 600,
              color: "rgba(255,255,255,0.86)",
              letterSpacing: "-0.02em",
              lineHeight: 1.12,
            }}
          >
            Por que tem
          </span>
          <span
            style={{
              fontSize: 124,
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
              marginTop: 4,
            }}
          >
            cardápio
          </span>
        </div>

        {/* Phase 2 */}
        <div
          style={{
            position: "absolute",
            opacity: phase2Opacity,
            scale: String(0.76 + 0.24 * phase2Spring),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 68,
              fontWeight: 600,
              color: "rgba(255,255,255,0.9)",
              letterSpacing: "-0.02em",
              lineHeight: 1.1,
            }}
          >
            que dá
          </span>
          <span
            style={{
              fontSize: 146,
              fontWeight: 800,
              color: PINGO_COLORS.orangeBright,
              letterSpacing: "-0.04em",
              lineHeight: 0.98,
              marginTop: 4,
              textShadow: "0 12px 46px rgba(242,92,42,0.55)",
            }}
          >
            fome
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
