import React from "react";

type PhoneFrameProps = {
  readonly children: React.ReactNode;
  readonly width?: number;
  readonly height?: number;
  readonly variant?: "light-wire" | "dark-premium" | "glow-orange";
  readonly style?: React.CSSProperties;
  readonly screenBackground?: string;
};

export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  children,
  width = 500,
  height = 980,
  variant = "dark-premium",
  style,
  screenBackground = "#0D090C",
}) => {
  const isLightWire = variant === "light-wire";
  const isGlow = variant === "glow-orange";

  const borderColor = isLightWire
    ? "#1A1819"
    : isGlow
      ? "#F25C2A"
      : "rgba(255,255,255,0.16)";

  const outerShadow = isLightWire
    ? "0 30px 70px rgba(0, 0, 0, 0.14), 0 6px 18px rgba(0,0,0,0.08)"
    : isGlow
      ? "0 0 65px rgba(242, 92, 42, 0.42), 0 36px 90px rgba(0,0,0,0.68)"
      : "0 40px 95px rgba(0, 0, 0, 0.65), 0 0 40px rgba(242, 92, 42, 0.16)";

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 68,
        padding: isLightWire ? 11 : 14,
        background: isLightWire
          ? "#181718"
          : "linear-gradient(155deg, #2D262B 0%, #141013 55%, #261B1F 100%)",
        border: `2.5px solid ${borderColor}`,
        boxShadow: outerShadow,
        position: "relative",
        boxSizing: "border-box",
        ...style,
      }}
    >
      {/* Screen */}
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 55,
          overflow: "hidden",
          position: "relative",
          background: screenBackground,
        }}
      >
        {children}

        {/* Dynamic Island */}
        <div
          style={{
            position: "absolute",
            top: 16,
            left: "50%",
            marginLeft: -64,
            width: 128,
            height: 30,
            borderRadius: 20,
            background: "#0B0A0C",
            zIndex: 50,
            boxShadow: "0 2px 6px rgba(0,0,0,0.35)",
          }}
        />
      </div>
    </div>
  );
};
