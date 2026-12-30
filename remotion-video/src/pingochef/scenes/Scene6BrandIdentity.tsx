import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Palette } from "lucide-react";
import { FONTS } from "../fonts";
import { PINGO_COLORS } from "../constants";
import { PhoneFrame } from "../components/PhoneFrame";
import { MENU_THEMES, MenuThemeId, PingoMenuUI } from "../components/PingoMenuUI";

const THEME_SEQUENCE: readonly { id: MenuThemeId; aura: string; pillBg: string }[] = [
  { id: "burger-dark", aura: "rgba(242,92,42,0.36)", pillBg: "#8C182B" },
  { id: "oriental", aura: "rgba(180,32,56,0.38)", pillBg: "#A61C2E" },
  { id: "neon", aura: "rgba(244,63,148,0.44)", pillBg: "#9D174D" },
  { id: "bistro", aura: "rgba(200,157,84,0.38)", pillBg: "#7C4E24" },
];

export const Scene6BrandIdentity: React.FC = () => {
  const frame = useCurrentFrame(); // 0..104 (global 868..972)
  const { fps } = useVideoConfig();

  // Switch theme every 26 frames (~0.86s)
  const stepDuration = 26;
  const idx = Math.min(THEME_SEQUENCE.length - 1, Math.floor(frame / stepDuration));
  const localInStep = frame - idx * stepDuration;
  const current = THEME_SEQUENCE[idx];
  const themeMeta = MENU_THEMES[current.id];

  const swapSpring = spring({
    frame: localInStep,
    fps,
    config: { damping: 14, stiffness: 250, mass: 0.65 },
  });

  const phoneScale = 0.92 + 0.08 * swapSpring;
  const phoneRot = (idx % 2 === 0 ? -1 : 1) * (1 - swapSpring) * 4.5;

  const isPhase2 = frame >= 50;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PINGO_COLORS.darkBg,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Dynamic theme-matched aura behind phone */}
      <div
        style={{
          position: "absolute",
          top: 230,
          left: "50%",
          marginLeft: -470,
          width: 940,
          height: 940,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${current.aura} 0%, rgba(13,9,12,0) 70%)`,
          filter: "blur(32px)",
        }}
      />

      {/* Top Style Pill showing real theme versatility */}
      <div
        style={{
          position: "absolute",
          top: 130,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          zIndex: 50,
        }}
      >
        <div
          style={{
            padding: "13px 28px",
            borderRadius: 999,
            background: current.pillBg,
            border: "2px solid rgba(255,255,255,0.22)",
            color: "#FFFFFF",
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: "0.06em",
            display: "flex",
            alignItems: "center",
            gap: 10,
            boxShadow: "0 14px 34px rgba(0,0,0,0.45)",
            scale: String(0.88 + 0.12 * swapSpring),
          }}
        >
          <Palette size={22} color="#FFF" />
          <span>{themeMeta.badgeLabel}</span>
        </div>
      </div>

      {/* Theme Progress Dots */}
      <div
        style={{
          position: "absolute",
          top: 206,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 12,
        }}
      >
        {THEME_SEQUENCE.map((item, i) => (
          <div
            key={item.id}
            style={{
              width: i === idx ? 44 : 12,
              height: 12,
              borderRadius: 999,
              background: i === idx ? PINGO_COLORS.orangeBright : "rgba(255,255,255,0.25)",
            }}
          />
        ))}
      </div>

      {/* Phone rapidly cycling through 4 distinct real PingoChef visual identities */}
      <div
        style={{
          position: "absolute",
          top: 255,
          left: "50%",
          marginLeft: -250,
          scale: String(phoneScale),
          rotate: `${phoneRot}deg`,
        }}
      >
        <PhoneFrame
          width={500}
          height={960}
          variant="dark-premium"
          screenBackground={themeMeta.bg}
        >
          <PingoMenuUI
            themeId={current.id}
            activeCategoryIndex={idx % 2}
            scrollY={interpolate(localInStep, [0, stepDuration], [0, 55], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
          />
        </PhoneFrame>
      </div>

      {/* Bottom Kinetic Typography */}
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
            <span style={{ fontSize: 54, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
              Com a identidade
            </span>
            <span
              style={{
                fontSize: 98,
                fontWeight: 800,
                color: PINGO_COLORS.orangeBright,
                letterSpacing: "-0.04em",
                lineHeight: 1.04,
              }}
            >
              da sua marca,
            </span>
          </>
        ) : (
          <>
            <span style={{ fontSize: 52, fontWeight: 600, color: "rgba(255,255,255,0.82)" }}>
              e não a mesma cara
            </span>
            <span
              style={{
                fontSize: 92,
                fontWeight: 800,
                color: "#FFFFFF",
                letterSpacing: "-0.035em",
                lineHeight: 1.04,
              }}
            >
              de todo mundo.
            </span>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};
