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
import { Heart, Sparkles } from "lucide-react";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";
import { PhoneFrame } from "../components/PhoneFrame";
import { PingoMenuUI } from "../components/PingoMenuUI";

export const Scene5RevealAndDesire: React.FC = () => {
  const frame = useCurrentFrame(); // 0..332 (global 536..868)
  const { fps } = useVideoConfig();

  // Local beats:
  // 0..20:    "Agora..." (Orange glowing dot pulses & draws phone outline)
  // 20..52:   "...olha esse mesmo prato..." (Burger enters illuminated outline)
  // 52..136:  "...numa vitrine intuitiva, feita pra vender." (Full PingoChef UI reveals)
  // 136..179: "O cliente abre o link," (URL bar shines)
  // 179..236: "acha o que estava procurando de cara," (Touch selects "Burgers" category)
  // 236..282: "vê os mais curtidos" (Scrolls to "Os Mais Curtidos", heart clicks 148 -> 149)
  // 282..332: "e come com os olhos." (Mouthwatering close-up hero burger punch!)

  const isDotPhase = frame < 22;
  const isBurgerOutline = frame >= 18 && frame < 56;
  const isPhoneMenu = frame >= 50 && frame < 284;
  const isEyeCloseUp = frame >= 280;

  // Glowing dot -> outline drawing
  const dotScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 200, mass: 0.7 },
  });
  const outlinePerimeter = 2850;
  const outlineOffset = interpolate(frame, [10, 42], [outlinePerimeter, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Phone UI fade-in over outline (frames 50..64)
  const menuReveal = interpolate(frame, [50, 64], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Smooth scrolling inside PingoMenuUI
  let scrollY = 0;
  if (frame >= 54 && frame < 136) {
    scrollY = interpolate(frame, [62, 130], [0, 95], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
  } else if (frame >= 136 && frame < 179) {
    scrollY = interpolate(frame, [136, 154], [95, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  } else if (frame >= 179 && frame < 236) {
    scrollY = interpolate(frame, [192, 224], [0, 135], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  } else if (frame >= 236) {
    scrollY = interpolate(frame, [236, 254], [135, 255], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }

  // Category click at local frame 190
  const activeCategoryIndex = frame >= 190 ? 1 : 0;
  const catPulse =
    frame >= 190 && frame < 224
      ? Math.sin(((frame - 190) / 34) * Math.PI)
      : 0;

  // Touch indicator on "Burgers" pill around frames 182..204
  const showCatTouch = frame >= 180 && frame <= 205;
  const catTouchScale = spring({
    frame: Math.max(0, frame - 188),
    fps,
    config: { damping: 12, stiffness: 280, mass: 0.5 },
  });

  // Like animation on "Os Mais Curtidos" at local frame 252
  const liked = frame >= 252;
  const likeSpring = spring({
    frame: Math.max(0, frame - 252),
    fps,
    config: { damping: 9, stiffness: 320, mass: 0.55 },
  });
  const likeScale = liked ? 1 + Math.sin(likeSpring * Math.PI) * 0.28 : 1;

  // Phone zoom emphasis for URL / Most Liked
  const phoneScale =
    frame >= 236 && frame < 284
      ? interpolate(frame, [236, 260], [1, 1.07], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        })
      : frame >= 136 && frame < 179
        ? interpolate(frame, [136, 156], [1, 1.05], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        : 1;

  // Eye close-up hero burger punch (frames 280..332)
  const closeupSpring = spring({
    frame: Math.max(0, frame - 280),
    fps,
    config: { damping: 14, stiffness: 200, mass: 0.75 },
  });

  const renderCaption = () => {
    if (frame < 20) {
      return (
        <span
          style={{
            fontSize: 108,
            fontWeight: 800,
            color: "#FFFFFF",
            letterSpacing: "-0.04em",
          }}
        >
          agora,
        </span>
      );
    }
    if (frame < 56) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 56, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>
            olha esse mesmo
          </span>
          <span
            style={{
              fontSize: 112,
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.04em",
              lineHeight: 1,
            }}
          >
            prato
          </span>
        </div>
      );
    }
    if (frame < 102) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 56, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
            numa vitrine
          </span>
          <span
            style={{
              fontSize: 102,
              fontWeight: 800,
              color: PINGO_COLORS.orangeBright,
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
            }}
          >
            intuitiva,
          </span>
        </div>
      );
    }
    if (frame < 136) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 58, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
            feita pra
          </span>
          <span
            style={{
              fontSize: 118,
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.04em",
              lineHeight: 1,
            }}
          >
            vender<span style={{ color: PINGO_COLORS.orangeBright }}>.</span>
          </span>
        </div>
      );
    }
    if (frame < 179) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 56, fontWeight: 600, color: "rgba(255,255,255,0.84)" }}>
            o cliente abre
          </span>
          <span
            style={{
              fontSize: 108,
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
            }}
          >
            o link,
          </span>
        </div>
      );
    }
    if (frame < 236) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 54, fontWeight: 600, color: "rgba(255,255,255,0.88)" }}>
            acha o que procura
          </span>
          <span
            style={{
              fontSize: 110,
              fontWeight: 800,
              color: PINGO_COLORS.orangeBright,
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
            }}
          >
            de cara,
          </span>
        </div>
      );
    }
    if (frame < 282) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontSize: 56, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
            vê os
          </span>
          <span
            style={{
              fontSize: 98,
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.035em",
              lineHeight: 1.02,
            }}
          >
            mais curtidos
          </span>
        </div>
      );
    }
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span style={{ fontSize: 60, fontWeight: 600, color: "rgba(255,255,255,0.92)" }}>
          e come
        </span>
        <span
          style={{
            fontSize: 104,
            fontWeight: 800,
            color: PINGO_COLORS.orangeBright,
            letterSpacing: "-0.04em",
            lineHeight: 1.02,
            textShadow: "0 10px 42px rgba(242,92,42,0.6)",
          }}
        >
          com os olhos.
        </span>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.darkBg,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Warm atmospheric PingoChef radial glow */}
      <div
        style={{
          position: "absolute",
          top: 260,
          left: "50%",
          marginLeft: -450,
          width: 900,
          height: 900,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(242,92,42,0.34) 0%, rgba(110,20,35,0.22) 48%, rgba(13,9,12,0) 74%)",
          filter: "blur(30px)",
        }}
      />

      {/* Phase 0: Glowing orange seed dot */}
      {isDotPhase && (
        <div
          style={{
            position: "absolute",
            top: 740,
            left: "50%",
            marginLeft: -32,
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: PINGO_COLORS.orangeBright,
            boxShadow: `0 0 60px ${PINGO_COLORS.orange}, 0 0 110px ${PINGO_COLORS.orangeBright}`,
            scale: String(dotScale * (1 - interpolate(frame, [14, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))),
          }}
        />
      )}

      {/* Phase 1: Glowing Orange Phone Outline + Burger preview */}
      {frame >= 10 && frame < 66 && (
        <div
          style={{
            position: "absolute",
            top: 245,
            left: "50%",
            marginLeft: -255,
            width: 510,
            height: 980,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: interpolate(frame, [52, 65], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <svg width="510" height="980" viewBox="0 0 510 980" style={{ position: "absolute", inset: 0 }}>
            <rect
              x="8"
              y="8"
              width="494"
              height="964"
              rx="66"
              fill="none"
              stroke={PINGO_COLORS.orangeBright}
              strokeWidth="6"
              strokeDasharray={outlinePerimeter}
              strokeDashoffset={outlineOffset}
              style={{ filter: "drop-shadow(0 0 16px rgba(242,92,42,0.85))" }}
            />
          </svg>
          {isBurgerOutline && (
            <Img
              src={staticFile("pingochef/photos/burger_cutout.png")}
              style={{
                width: 470,
                height: 390,
                objectFit: "contain",
                scale: String(
                  spring({
                    frame: Math.max(0, frame - 20),
                    fps,
                    config: { damping: 14, stiffness: 200, mass: 0.7 },
                  })
                ),
                filter: "drop-shadow(0 20px 35px rgba(0,0,0,0.7))",
              }}
            />
          )}
        </div>
      )}

      {/* Phase 2: Real Interactive PingoChef Menu inside Phone */}
      {isPhoneMenu && (
        <div
          style={{
            position: "absolute",
            top: 235,
            left: "50%",
            marginLeft: -255,
            opacity:
              menuReveal *
              interpolate(frame, [276, 284], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            scale: String(phoneScale),
          }}
        >
          {/* Floating badge top-right of phone */}
          <div
            style={{
              position: "absolute",
              top: -22,
              right: -28,
              zIndex: 60,
              padding: "10px 22px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #F25C2A 0%, #9B1C31 100%)",
              color: "#FFFFFF",
              fontSize: 22,
              fontWeight: 800,
              boxShadow: "0 12px 30px rgba(242, 92, 42, 0.45)",
              display: "flex",
              alignItems: "center",
              gap: 8,
              rotate: "3deg",
            }}
          >
            <Sparkles size={20} color="#FFF" />
            <span>vitrine PingoChef</span>
          </div>

          <PhoneFrame
            width={510}
            height={990}
            variant="glow-orange"
            screenBackground="#120B0E"
          >
            <PingoMenuUI
              themeId="burger-dark"
              activeCategoryIndex={activeCategoryIndex}
              scrollY={scrollY}
              liked={liked}
              likeScale={likeScale}
              highlightMostLiked={frame >= 242}
              showUrlBar={frame >= 136 && frame < 180}
              highlightCategoryPulse={catPulse}
            />

            {/* Touch ripple clicking "Burgers" category pill */}
            {showCatTouch && (
              <div
                style={{
                  position: "absolute",
                  left: 145,
                  top: 392,
                  width: 58,
                  height: 58,
                  borderRadius: "50%",
                  background: "rgba(255, 120, 56, 0.42)",
                  border: "3.5px solid #FFFFFF",
                  boxShadow: "0 0 26px rgba(242, 92, 42, 0.85)",
                  scale: String(0.75 + 0.45 * catTouchScale),
                  opacity: interpolate(frame, [196, 205], [1, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                  zIndex: 60,
                }}
              />
            )}

            {/* Floating mini hearts burst on "mais curtidos" */}
            {liked && frame < 280 && (
              <>
                {[0, 1, 2].map((i) => {
                  const dt = frame - 252;
                  return (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        right: 40 + i * 20,
                        top: 255 - dt * (4.2 + i * 1.0),
                        opacity: interpolate(dt, [0, 7, 26], [0, 1, 0], {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        }),
                        zIndex: 60,
                      }}
                    >
                      <Heart size={24 - i * 3} color="#FF3B6B" fill="#FF3B6B" />
                    </div>
                  );
                })}
              </>
            )}
          </PhoneFrame>
        </div>
      )}

      {/* Phase 3: Mouthwatering Hero Close-Up ("e come com os olhos.") */}
      {isEyeCloseUp && (
        <div
          style={{
            position: "absolute",
            top: 280,
            left: "50%",
            marginLeft: -470,
            width: 940,
            height: 820,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: interpolate(frame, [280, 287], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            scale: String(
              0.78 +
                0.22 * closeupSpring +
                interpolate(frame, [280, 332], [0, 0.14], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })
            ),
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 780,
              height: 780,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(255,120,56,0.52) 0%, rgba(110,20,35,0.22) 55%, transparent 75%)",
              filter: "blur(28px)",
            }}
          />
          <Img
            src={staticFile("pingochef/photos/burger_cutout.png")}
            style={{
              width: 900,
              height: 745,
              objectFit: "contain",
              filter:
                "drop-shadow(0 36px 55px rgba(0,0,0,0.9)) drop-shadow(0 0 42px rgba(242,92,42,0.38))",
            }}
          />
        </div>
      )}

      {/* Bottom Kinetic Typography */}
      <div
        style={{
          position: "absolute",
          bottom: 240,
          left: 76,
          right: 76,
          display: "flex",
          justifyContent: "center",
          textAlign: "center",
          zIndex: 70,
        }}
      >
        {renderCaption()}
      </div>
    </AbsoluteFill>
  );
};
