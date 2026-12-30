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
import { PhoneFrame } from "../components/PhoneFrame";

const PDF_SECTIONS = [
  {
    title: "Lanches",
    items: [
      ["X-Burger", "22,00"],
      ["X-Salada", "24,00"],
      ["X-Bacon", "27,00"],
      ["X-Egg", "26,00"],
      ["X-Tudo", "34,00"],
      ["X-Frango Catupiry", "29,00"],
      ["X-Calabresa", "28,00"],
      ["Artesanal Duplo", "38,00"],
    ],
  },
  {
    title: "Porções",
    items: [
      ["Batata pequena", "18,00"],
      ["Batata média", "26,00"],
      ["Batata c/ cheddar e bacon", "34,00"],
      ["Frango a passarinho", "36,00"],
      ["Calabresa acebolada", "32,00"],
    ],
  },
  {
    title: "Bebidas",
    items: [
      ["Refrigerante lata", "6,00"],
      ["Coca-Cola 600ml", "9,00"],
      ["Suco natural 500ml", "12,00"],
      ["Água sem gás", "4,00"],
      ["Água com gás", "5,00"],
    ],
  },
] as const;

export const Scene2PdfPain: React.FC = () => {
  const frame = useCurrentFrame(); // 0..212 (global 61..273)
  const { fps } = useVideoConfig();

  // Iris-wipe opening in cream (frames 0..15)
  const irisRadius = interpolate(frame, [0, 14], [12, 130], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Phone entrance + posture across beats
  const phoneEnter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 190, mass: 0.8 },
  });

  // Beat timeline (local frames):
  // 0..47:   "e o seu dá preguiça?"
  // 47..93:  "o cliente abre o seu PDF,"
  // 93..124: "dá zoom,"
  // 124..157:"arrasta,"
  // 157..183:"se perde"
  // 183..212:"e desiste."
  const isPreguica = frame < 47;
  const isAbre = frame >= 47 && frame < 93;
  const isZoom = frame >= 93 && frame < 124;
  const isArrasta = frame >= 124 && frame < 157;
  const isSePerde = frame >= 157 && frame < 183;
  const isDesiste = frame >= 183;

  // Phone rotation & shake
  let phoneRotate = interpolate(frame, [0, 22, 47], [-6, -2.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  let phoneY = interpolate(phoneEnter, [0, 1], [120, 0]);

  if (isSePerde) {
    phoneRotate = Math.sin((frame - 157) * 1.4) * 3.2;
  } else if (isDesiste) {
    const droop = spring({
      frame: frame - 183,
      fps,
      config: { damping: 14, stiffness: 150, mass: 0.9 },
    });
    phoneRotate = -4.5 * droop;
    phoneY = 26 * droop;
  }

  // PDF interior zoom / pan / blur animations
  const pdfScale = isZoom
    ? interpolate(frame, [93, 118], [1, 2.25], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      })
    : isArrasta
      ? 2.25
      : isSePerde
        ? interpolate(frame, [157, 178], [2.25, 1.35], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        : 1;

  let pdfPanX = 0;
  let pdfPanY = 0;
  if (isZoom) {
    pdfPanX = interpolate(frame, [93, 118], [0, 32], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pdfPanY = interpolate(frame, [93, 118], [0, -52], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (isArrasta) {
    pdfPanX = interpolate(frame, [124, 134, 145, 157], [32, -45, 55, -28], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    pdfPanY = interpolate(frame, [124, 136, 148, 157], [-52, -165, -28, -195], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (isSePerde) {
    pdfPanX = Math.sin((frame - 157) * 0.9) * 35;
    pdfPanY = -120 + Math.cos((frame - 157) * 0.7) * 45;
  }

  const pdfBlur = isZoom
    ? interpolate(frame, [98, 120], [0, 2.8], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : isArrasta
      ? 3.2
      : isSePerde
        ? 8.5
        : 0;

  // Pinch finger dots during "dá zoom"
  const pinchProgress = interpolate(frame, [95, 119], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Drag finger dot during "arrasta"
  const dragX = interpolate(frame, [125, 135, 146, 156], [260, 140, 340, 190], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dragY = interpolate(frame, [125, 136, 147, 156], [420, 250, 510, 290], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Sad face spring on "e desiste"
  const sadSpring = spring({
    frame: Math.max(0, frame - 183),
    fps,
    config: { damping: 13, stiffness: 200, mass: 0.7 },
  });

  // Caption helper with snappy beat entrance
  const renderBeatCaption = () => {
    if (isPreguica) {
      const pSpring = spring({
        frame: Math.max(0, frame - 12),
        fps,
        config: { damping: 14, stiffness: 230, mass: 0.7 },
      });
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span
            style={{
              fontSize: 64,
              fontWeight: 600,
              color: PINGO_COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            e o seu dá
          </span>
          <span
            style={{
              fontSize: 122,
              fontWeight: 800,
              color: PINGO_COLORS.ink,
              letterSpacing: "-0.04em",
              lineHeight: 0.98,
              scale: String(0.84 + 0.16 * pSpring),
              opacity: interpolate(frame, [11, 16], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            preguiça?
          </span>
        </div>
      );
    }
    if (isAbre) {
      const aSpring = spring({
        frame: Math.max(0, frame - 47),
        fps,
        config: { damping: 15, stiffness: 220, mass: 0.7 },
      });
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            translate: `0px ${24 * (1 - aSpring)}px`,
          }}
        >
          <span style={{ fontSize: 60, fontWeight: 600, color: PINGO_COLORS.inkMuted }}>
            o cliente abre
          </span>
          <span
            style={{
              fontSize: 110,
              fontWeight: 800,
              color: PINGO_COLORS.ink,
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
            }}
          >
            o seu PDF
          </span>
        </div>
      );
    }
    if (isZoom) {
      const zSpring = spring({
        frame: Math.max(0, frame - 93),
        fps,
        config: { damping: 13, stiffness: 260, mass: 0.6 },
      });
      return (
        <span
          style={{
            fontSize: 130,
            fontWeight: 800,
            color: PINGO_COLORS.ink,
            letterSpacing: "-0.04em",
            scale: String(0.75 + 0.25 * zSpring),
          }}
        >
          dá zoom
        </span>
      );
    }
    if (isArrasta) {
      const arX = interpolate(frame, [124, 134], [85, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
      return (
        <span
          style={{
            fontSize: 132,
            fontWeight: 800,
            color: PINGO_COLORS.ink,
            letterSpacing: "-0.04em",
            translate: `${arX}px 0px`,
          }}
        >
          arrasta
        </span>
      );
    }
    if (isSePerde) {
      const shX = Math.sin((frame - 157) * 1.9) * 6;
      return (
        <span
          style={{
            fontSize: 128,
            fontWeight: 800,
            color: PINGO_COLORS.ink,
            letterSpacing: "-0.04em",
            translate: `${shX}px 0px`,
          }}
        >
          se perde
        </span>
      );
    }
    return (
      <span
        style={{
          fontSize: 128,
          fontWeight: 800,
          color: PINGO_COLORS.burgundy,
          letterSpacing: "-0.04em",
          scale: String(0.82 + 0.18 * sadSpring),
        }}
      >
        e desiste.
      </span>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.black,
        fontFamily: FONTS.sans,
      }}
    >
      {/* Cream canvas revealed by iris wipe */}
      <AbsoluteFill
        style={{
          backgroundColor: PINGO_COLORS.cream,
          clipPath: frame < 15 ? `circle(${irisRadius}% at 50% 45%)` : undefined,
        }}
      >
        {/* Subtle vignette */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.65) 0%, rgba(235,226,212,0.5) 100%)",
          }}
        />

        {/* Phone Mockup with Ugly Boring PDF */}
        <div
          style={{
            position: "absolute",
            top: 235,
            left: "50%",
            marginLeft: -255,
            translate: `0px ${phoneY}px`,
            rotate: `${phoneRotate}deg`,
          }}
        >
          <PhoneFrame
            width={510}
            height={990}
            variant="light-wire"
            screenBackground="#FFFFFF"
          >
            {!isDesiste ? (
              <div style={{ width: "100%", height: "100%", position: "relative" }}>
                {/* PDF top bar */}
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 108,
                    paddingTop: 58,
                    paddingLeft: 24,
                    paddingRight: 24,
                    background: "#F1F1F3",
                    borderBottom: "1px solid #DDDCE0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    zIndex: 20,
                    fontFamily: FONTS.mono,
                    fontSize: 15,
                    color: "#555258",
                  }}
                >
                  <span>cardapio_FINAL_v4.pdf</span>
                  <span style={{ opacity: 0.7 }}>{isSePerde ? "4/4" : "1/4"}</span>
                </div>

                {/* Boring wall of tiny gray text */}
                <div
                  style={{
                    position: "absolute",
                    top: 122,
                    left: 24,
                    right: 24,
                    scale: String(pdfScale),
                    translate: `${pdfPanX}px ${pdfPanY}px`,
                    filter: pdfBlur > 0 ? `blur(${pdfBlur}px)` : undefined,
                    transformOrigin: "26% 28%",
                  }}
                >
                  {PDF_SECTIONS.map((sec) => (
                    <div key={sec.title} style={{ marginBottom: 22 }}>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color: "#222",
                          borderBottom: "1px solid #DDD",
                          paddingBottom: 4,
                          marginBottom: 8,
                        }}
                      >
                        {sec.title}
                      </div>
                      {sec.items.map(([name, price]) => (
                        <div
                          key={name}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 13.5,
                            color: "#555",
                            lineHeight: 1.75,
                          }}
                        >
                          <span>{name}</span>
                          <span style={{ fontFamily: FONTS.mono }}>{price}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Pinch gesture dots on "dá zoom" */}
                {isZoom && (
                  <>
                    <div
                      style={{
                        position: "absolute",
                        left: 215 - pinchProgress * 85,
                        top: 495 + pinchProgress * 95,
                        width: 64,
                        height: 64,
                        borderRadius: "50%",
                        background: "rgba(65, 65, 72, 0.55)",
                        border: "4px solid rgba(255,255,255,0.9)",
                        boxShadow: "0 6px 20px rgba(0,0,0,0.22)",
                        zIndex: 30,
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        left: 235 + pinchProgress * 90,
                        top: 455 - pinchProgress * 95,
                        width: 64,
                        height: 64,
                        borderRadius: "50%",
                        background: "rgba(65, 65, 72, 0.55)",
                        border: "4px solid rgba(255,255,255,0.9)",
                        boxShadow: "0 6px 20px rgba(0,0,0,0.22)",
                        zIndex: 30,
                      }}
                    />
                  </>
                )}

                {/* Single finger dot dragging on "arrasta" */}
                {isArrasta && (
                  <div
                    style={{
                      position: "absolute",
                      left: dragX,
                      top: dragY,
                      width: 66,
                      height: 66,
                      borderRadius: "50%",
                      background: "rgba(65, 65, 72, 0.58)",
                      border: "4px solid rgba(255,255,255,0.92)",
                      boxShadow: "0 10px 24px rgba(0,0,0,0.22)",
                      zIndex: 30,
                    }}
                  />
                )}
              </div>
            ) : (
              /* Sad Minimalist Face on "e desiste." */
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: "#FAF8F5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="220"
                  height="220"
                  viewBox="0 0 220 220"
                  style={{ scale: String(0.65 + 0.35 * sadSpring) }}
                >
                  <rect x="64" y="54" width="16" height="44" rx="8" fill="#181618" />
                  <rect x="140" y="54" width="16" height="44" rx="8" fill="#181618" />
                  <path
                    d="M 58 158 Q 110 112 162 158"
                    fill="none"
                    stroke="#181618"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}
          </PhoneFrame>
        </div>

        {/* Kinetic Bottom Typography */}
        <div
          style={{
            position: "absolute",
            bottom: 245,
            left: 80,
            right: 80,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          {renderBeatCaption()}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
