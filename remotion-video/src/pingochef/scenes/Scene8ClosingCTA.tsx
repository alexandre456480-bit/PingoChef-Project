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
import { Video } from "@remotion/media";
import { Check, MessageCircle, UserPlus, Sparkles } from "lucide-react";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return {
    dx: Math.cos(angle) * (150 + (i % 3) * 55),
    dy: Math.sin(angle) * (110 + (i % 3) * 45),
    color: i % 3 === 0 ? "#FF7838" : i % 3 === 1 ? "#F5B841" : "#FFFFFF",
    size: 11 + (i % 3) * 5,
  };
});

export const Scene8ClosingCTA: React.FC = () => {
  const frame = useCurrentFrame(); // 0..248 (global 1072..1320)
  const { fps } = useVideoConfig();

  // Local beats:
  // 0..44:   "Seu produto já é bom." (Clean cream editorial beat)
  // 44..102: "Só falta uma vitrine à altura." (Mascot animation_sessao4.mp4 card!)
  // 102..248:"Segue o PingoChef e comenta o seu nicho pro próximo vídeo." (Burgundy CTA card!)
  const isBeat1 = frame < 44;
  const isBeat2 = frame >= 44 && frame < 102;
  const isBeat3 = frame >= 102;

  const b1Spring = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 200, mass: 0.75 },
  });

  const b2Spring = spring({
    frame: Math.max(0, frame - 44),
    fps,
    config: { damping: 14, stiffness: 200, mass: 0.75 },
  });

  // Beat 3 animations
  const b3Local = Math.max(0, frame - 102);
  const logoSpring = spring({
    frame: b3Local,
    fps,
    config: { damping: 13, stiffness: 210, mass: 0.72 },
  });
  const cardSpring = spring({
    frame: Math.max(0, b3Local - 8),
    fps,
    config: { damping: 14, stiffness: 200, mass: 0.75 },
  });

  // Follow button clicks at b3Local = 34 (global 1208 — right after "Segue o PingoChef")
  const followed = b3Local >= 34;
  const followClickSpring = spring({
    frame: Math.max(0, b3Local - 34),
    fps,
    config: { damping: 11, stiffness: 280, mass: 0.6 },
  });

  // Comment pill enters at b3Local = 52 (global 1226 — "e comenta o seu nicho...")
  const commentSpring = spring({
    frame: Math.max(0, b3Local - 52),
    fps,
    config: { damping: 14, stiffness: 210, mass: 0.75 },
  });

  // Cursor approaches button before click
  const cursorX = interpolate(b3Local, [14, 32], [290, 95], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const cursorY = interpolate(b3Local, [14, 32], [210, 62], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const cursorOpacity = interpolate(b3Local, [12, 18, 42, 54], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans, overflow: "hidden" }}>
      {/* BEAT 1: "Seu produto já é bom." */}
      {isBeat1 && (
        <AbsoluteFill
          style={{
            backgroundColor: PINGO_COLORS.cream,
            alignItems: "center",
            justifyContent: "center",
            padding: "0 90px",
          }}
        >
          <div
            style={{
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              scale: String(0.88 + 0.12 * b1Spring),
            }}
          >
            <span
              style={{
                fontSize: 72,
                fontWeight: 600,
                color: PINGO_COLORS.ink,
                letterSpacing: "-0.025em",
                lineHeight: 1.15,
              }}
            >
              Seu produto
            </span>
            <span
              style={{
                fontSize: 132,
                fontWeight: 800,
                color: PINGO_COLORS.burgundy,
                letterSpacing: "-0.04em",
                lineHeight: 1.02,
              }}
            >
              já é bom.
            </span>
            <div
              style={{
                marginTop: 28,
                height: 10,
                borderRadius: 999,
                background: PINGO_COLORS.orange,
                width: interpolate(frame, [10, 32], [0, 320], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                }),
              }}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* BEAT 2: "Só falta uma vitrine à altura." + Official Mascot Animation */}
      {isBeat2 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FAF8F5",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Official PingoChef Mascot Animation Card */}
          <div
            style={{
              position: "absolute",
              top: 250,
              width: 580,
              height: 920,
              borderRadius: 52,
              overflow: "hidden",
              background: "#F5F7FA",
              border: `5px solid ${PINGO_COLORS.orange}`,
              boxShadow: "0 36px 85px rgba(110, 20, 35, 0.22)",
              scale: String(0.84 + 0.16 * b2Spring),
              translate: `0px ${40 * (1 - b2Spring)}px`,
            }}
          >
            <Video
              src={staticFile("pingochef/brand/animation_sessao4.mp4")}
              muted
              style={{
                width: "100%",
                height: "100%",
              }}
              objectFit="cover"
            />
          </div>

          <div
            style={{
              position: "absolute",
              bottom: 265,
              left: 80,
              right: 80,
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 58, fontWeight: 600, color: PINGO_COLORS.inkMuted }}>
              Só falta uma
            </span>
            <span
              style={{
                fontSize: 102,
                fontWeight: 800,
                color: PINGO_COLORS.burgundy,
                letterSpacing: "-0.04em",
                lineHeight: 1.03,
              }}
            >
              vitrine à altura.
            </span>
          </div>
        </AbsoluteFill>
      )}

      {/* BEAT 3: High-Converting Follower CTA ("Segue o PingoChef e comenta o seu nicho") */}
      {isBeat3 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 25%, #8E1A2F 0%, #550D1A 52%, #24050B 100%)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Ambient warm glow */}
          <div
            style={{
              position: "absolute",
              top: 220,
              left: "50%",
              marginLeft: -420,
              width: 840,
              height: 840,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(242,92,42,0.38) 0%, rgba(110,20,35,0) 70%)",
              filter: "blur(34px)",
            }}
          />

          {/* Official PingoChef Principal Logo */}
          <div
            style={{
              position: "absolute",
              top: 195,
              scale: String(0.75 + 0.25 * logoSpring),
              opacity: interpolate(b3Local, [0, 8], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            <Img
              src={staticFile("pingochef/brand/logo-principal.webp")}
              style={{
                width: 470,
                height: 470,
                objectFit: "contain",
                filter: "drop-shadow(0 22px 45px rgba(0,0,0,0.45))",
              }}
            />
          </div>

          {/* Interactive Instagram Follow Card with Peeking Mascot */}
          <div
            style={{
              position: "absolute",
              top: 760,
              width: 840,
              scale: String(0.84 + 0.16 * cardSpring),
              translate: `0px ${50 * (1 - cardSpring)}px`,
            }}
          >
            {/* Peeking Pinguim Chef sitting on top right edge of card */}
            <Img
              src={staticFile("pingochef/brand/mascote-espiando.webp")}
              style={{
                position: "absolute",
                top: -124,
                right: 36,
                width: 224,
                height: 158,
                objectFit: "contain",
                zIndex: 12,
                filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.32))",
              }}
            />

            {/* Main Card */}
            <div
              style={{
                background: PINGO_COLORS.cream,
                borderRadius: 44,
                padding: "40px 44px",
                boxShadow: "0 38px 90px rgba(0, 0, 0, 0.55)",
                border: "3px solid rgba(255,255,255,0.65)",
                position: "relative",
                zIndex: 10,
                display: "flex",
                flexDirection: "column",
                gap: 28,
              }}
            >
              {/* Profile Row */}
              <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                <div
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: "50%",
                    padding: 4,
                    background: "linear-gradient(135deg, #F25C2A 0%, #8C182B 100%)",
                    flexShrink: 0,
                  }}
                >
                  <Img
                    src={staticFile("pingochef/brand/icon-pinguim.webp")}
                    style={{
                      width: "100%",
                      height: "100%",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "3px solid #FFF",
                    }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: 42,
                      fontWeight: 800,
                      color: PINGO_COLORS.ink,
                      letterSpacing: "-0.03em",
                    }}
                  >
                    @pingochef
                  </div>
                  <div
                    style={{
                      fontSize: 25,
                      fontWeight: 600,
                      color: PINGO_COLORS.inkMuted,
                      marginTop: 4,
                    }}
                  >
                    Transforme seu cardápio em uma vitrine que vende
                  </div>
                </div>
              </div>

              {/* Follow Button with click transition + confetti burst */}
              <div style={{ position: "relative" }}>
                <div
                  style={{
                    height: 106,
                    borderRadius: 28,
                    background: followed
                      ? "linear-gradient(135deg, #16A34A 0%, #15803D 100%)"
                      : "linear-gradient(135deg, #FF7838 0%, #E04318 100%)",
                    color: "#FFFFFF",
                    fontSize: 42,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 14,
                    boxShadow: followed
                      ? "0 16px 38px rgba(22, 163, 74, 0.42)"
                      : "0 16px 38px rgba(242, 92, 42, 0.46)",
                    scale: followed ? String(1 + Math.sin(followClickSpring * Math.PI) * 0.06) : "1",
                  }}
                >
                  {followed ? (
                    <>
                      <Check size={42} strokeWidth={3.2} />
                      <span>Seguindo @pingochef</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={38} strokeWidth={2.8} />
                      <span>Seguir @pingochef</span>
                    </>
                  )}
                </div>

                {/* Confetti particles bursting on follow */}
                {followed && b3Local < 74 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      pointerEvents: "none",
                    }}
                  >
                    {CONFETTI.map((c, idx) => {
                      const p = interpolate(b3Local, [34, 68], [0, 1], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                        easing: Easing.out(Easing.cubic),
                      });
                      const op = interpolate(b3Local, [34, 42, 68], [0, 1, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      });
                      return (
                        <div
                          key={idx}
                          style={{
                            position: "absolute",
                            width: c.size,
                            height: c.size,
                            borderRadius: idx % 2 === 0 ? "50%" : 3,
                            background: c.color,
                            opacity: op,
                            translate: `${c.dx * p}px ${c.dy * p}px`,
                            rotate: `${p * 240}deg`,
                          }}
                        />
                      );
                    })}
                  </div>
                )}

                {/* Animated pointer clicking the Follow button */}
                {cursorOpacity > 0 && (
                  <svg
                    width="58"
                    height="58"
                    viewBox="0 0 24 24"
                    style={{
                      position: "absolute",
                      right: cursorX,
                      top: cursorY,
                      opacity: cursorOpacity,
                      filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.45))",
                      zIndex: 30,
                    }}
                  >
                    <path
                      d="M4 2 L19 13 L12.5 14.5 L15.5 21 L12.5 22.5 L9.5 16 L4 20 Z"
                      fill="#FFFFFF"
                      stroke="#121012"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            </div>
          </div>

          {/* Comment Your Niche CTA Pill */}
          <div
            style={{
              position: "absolute",
              bottom: 365,
              left: 80,
              right: 80,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 20,
              opacity: interpolate(b3Local, [50, 58], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: `0px ${38 * (1 - commentSpring)}px`,
            }}
          >
            <div
              style={{
                padding: "24px 40px",
                borderRadius: 32,
                background: "rgba(255,255,255,0.14)",
                border: "2px solid rgba(255, 180, 110, 0.55)",
                color: "#FFFFFF",
                fontSize: 38,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                gap: 16,
                textAlign: "center",
                boxShadow: "0 18px 40px rgba(0,0,0,0.3)",
              }}
            >
              <MessageCircle size={38} color={PINGO_COLORS.orangeBright} fill={PINGO_COLORS.orangeBright} />
              <span>Comenta o seu nicho pro próximo vídeo</span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                fontSize: 24,
                fontWeight: 700,
                color: "rgba(255,244,235,0.82)",
                letterSpacing: "0.02em",
              }}
            >
              <Sparkles size={20} color={PINGO_COLORS.gold} />
              <span>Hamburgueria • Pizzaria • Sushi • Café • Doceria</span>
            </div>
          </div>

          {/* Subtle website footer */}
          <div
            style={{
              position: "absolute",
              bottom: 190,
              fontSize: 26,
              fontWeight: 700,
              color: "rgba(255,255,255,0.58)",
              letterSpacing: "0.08em",
            }}
          >
            PINGOCHEF.COM
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
