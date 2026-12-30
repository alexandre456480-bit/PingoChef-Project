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
import { Zap, CheckCircle2, QrCode } from "lucide-react";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";

export const Scene7AutonomyPanel: React.FC = () => {
  const frame = useCurrentFrame(); // 0..100 (global 972..1072)
  const { fps } = useVideoConfig();

  const panelEnter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 190, mass: 0.78 },
  });

  // Smooth cinematic pan over real PingoChef dashboard (showing Mascot + Live Preview!)
  const panX = interpolate(frame, [0, 62], [65, -95], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  // QR Code + Mascot card pops in on "...sem depender de ninguém." (~frame 56)
  const qrSpring = spring({
    frame: Math.max(0, frame - 54),
    fps,
    config: { damping: 13, stiffness: 220, mass: 0.72 },
  });

  const isPhase2 = frame >= 56;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0E0A0D",
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Subtle burgundy-orange atmospheric glow */}
      <div
        style={{
          position: "absolute",
          top: 260,
          left: "50%",
          marginLeft: -480,
          width: 960,
          height: 820,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(140,24,43,0.42) 0%, rgba(242,92,42,0.16) 45%, rgba(14,10,13,0) 75%)",
          filter: "blur(34px)",
        }}
      />

      {/* Top Live Autonomy Pill */}
      <div
        style={{
          position: "absolute",
          top: 165,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          zIndex: 30,
        }}
      >
        <div
          style={{
            padding: "12px 26px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.08)",
            border: "1.5px solid rgba(255, 120, 56, 0.45)",
            color: "#FFFFFF",
            fontSize: 24,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 10,
            scale: String(0.85 + 0.15 * panelEnter),
          }}
        >
          <Zap size={22} color={PINGO_COLORS.orangeBright} fill={PINGO_COLORS.orangeBright} />
          <span>Painel PingoChef · Preview ao Vivo</span>
        </div>
      </div>

      {/* Real PingoChef Admin Dashboard Showcase Window */}
      <div
        style={{
          position: "absolute",
          top: 280,
          left: 52,
          right: 52,
          height: 670,
          borderRadius: 34,
          overflow: "hidden",
          border: "2.5px solid rgba(255,255,255,0.16)",
          background: "#161114",
          boxShadow: "0 36px 90px rgba(0,0,0,0.72), 0 0 42px rgba(242,92,42,0.18)",
          scale: String(0.88 + 0.12 * panelEnter),
          translate: `0px ${55 * (1 - panelEnter)}px`,
        }}
      >
        {/* Mac-style clean header */}
        <div
          style={{
            height: 44,
            background: "#1C1418",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            alignItems: "center",
            padding: "0 20px",
            gap: 9,
          }}
        >
          <div style={{ width: 13, height: 13, borderRadius: "50%", background: "#FF5F56" }} />
          <div style={{ width: 13, height: 13, borderRadius: "50%", background: "#FFBD2E" }} />
          <div style={{ width: 13, height: 13, borderRadius: "50%", background: "#27C93F" }} />
          <span
            style={{
              marginLeft: 14,
              color: "rgba(255,255,255,0.55)",
              fontSize: 15,
              fontWeight: 600,
              fontFamily: FONTS.mono,
            }}
          >
            app.pingochef.com/painel
          </span>
        </div>

        {/* Real Dashboard Image with smooth horizontal pan */}
        <div style={{ position: "relative", width: "100%", height: 626, overflow: "hidden" }}>
          <Img
            src={staticFile("pingochef/screens/painel_geral.png")}
            style={{
              position: "absolute",
              top: 0,
              left: -140,
              width: 1260,
              height: 626,
              objectFit: "cover",
              translate: `${panX}px 0px`,
            }}
          />
          {/* Subtle animated live status pill */}
          <div
            style={{
              position: "absolute",
              bottom: 24,
              right: 24,
              padding: "12px 22px",
              borderRadius: 999,
              background: "#15803D",
              color: "#FFFFFF",
              fontSize: 20,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 8,
              boxShadow: "0 12px 28px rgba(0,0,0,0.5)",
            }}
          >
            <CheckCircle2 size={22} color="#FFF" />
            <span>Atualizado em tempo real</span>
          </div>
        </div>
      </div>

      {/* Floating QR Code + Mascot Autonomy Card (pops in at frame 54) */}
      {frame >= 54 && (
        <div
          style={{
            position: "absolute",
            top: 825,
            left: 72,
            right: 72,
            height: 290,
            borderRadius: 32,
            background: "linear-gradient(135deg, #1E151A 0%, #2C1219 100%)",
            border: `2.5px solid ${PINGO_COLORS.orangeBright}`,
            boxShadow: "0 28px 65px rgba(0,0,0,0.7)",
            display: "flex",
            alignItems: "center",
            padding: "20px 28px",
            gap: 24,
            scale: String(0.76 + 0.24 * qrSpring),
            translate: `0px ${45 * (1 - qrSpring)}px`,
            zIndex: 40,
          }}
        >
          {/* Cropped QR Code Preview */}
          <div
            style={{
              width: 220,
              height: 220,
              borderRadius: 22,
              overflow: "hidden",
              background: "#FFFFFF",
              flexShrink: 0,
              position: "relative",
              boxShadow: "0 10px 26px rgba(0,0,0,0.35)",
            }}
          >
            <Img
              src={staticFile("pingochef/screens/funcionalidade_qr_code.png")}
              style={{
                position: "absolute",
                width: 530,
                height: 805,
                top: -272,
                left: -292,
                objectFit: "cover",
              }}
            />
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                color: PINGO_COLORS.orangeBright,
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              <QrCode size={22} />
              <span>QR CODE + LINK EXCLUSIVO</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15 }}>
              Mude preços, fotos e ofertas em segundos
            </div>
            <div style={{ fontSize: 21, color: "rgba(255,255,255,0.72)", fontWeight: 500 }}>
              Autonomia total, sem esperar designer.
            </div>
          </div>

          {/* Mascot Joinha popping right corner */}
          <Img
            src={staticFile("pingochef/brand/mascote-joinha.webp")}
            style={{
              position: "absolute",
              top: -72,
              right: -12,
              width: 145,
              height: 145,
              objectFit: "contain",
              rotate: "6deg",
              filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.5))",
            }}
          />
        </div>
      )}

      {/* Bottom Kinetic Caption */}
      <div
        style={{
          position: "absolute",
          bottom: 245,
          left: 76,
          right: 76,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {!isPhase2 ? (
          <>
            <span style={{ fontSize: 54, fontWeight: 600, color: "rgba(255,255,255,0.86)" }}>
              E você atualiza
            </span>
            <span
              style={{
                fontSize: 98,
                fontWeight: 800,
                color: PINGO_COLORS.orangeBright,
                letterSpacing: "-0.04em",
                lineHeight: 1.03,
              }}
            >
              tudo na hora,
            </span>
          </>
        ) : (
          <>
            <span style={{ fontSize: 54, fontWeight: 600, color: "rgba(255,255,255,0.86)" }}>
              sem depender
            </span>
            <span
              style={{
                fontSize: 102,
                fontWeight: 800,
                color: "#FFFFFF",
                letterSpacing: "-0.04em",
                lineHeight: 1.03,
              }}
            >
              de ninguém.
            </span>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};
