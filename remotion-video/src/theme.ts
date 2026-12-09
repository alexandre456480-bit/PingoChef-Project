export const VIDEO_CONFIG = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 1245, // ~41.5s @ 30fps
} as const;

export const THEME = {
  colors: {
    // Base editorial surfaces
    ivory: "#FAF6F0",
    cream: "#F4ECE1",
    champagne: "#EADBC6",
    blush: "#E8CFC8",
    blushDeep: "#D8B0A7",
    paperWhite: "#FFFFFF",

    // Brand Burgundy & Wine spectrum
    burgundy: "#7A1226",
    burgundyDeep: "#4E0916",
    burgundyDark: "#24040B",
    burgundyNight: "#140308",
    crimsonAccent: "#9E1B32",

    // Atelier Metallic Gold spectrum
    gold: "#C89D54",
    goldLight: "#EAD196",
    goldBright: "#F6E5B8",
    goldDark: "#8D6728",
    goldMuted: "#E8D7B9",

    // Ink & Neutral text
    ink: "#1E1416",
    inkMuted: "#6B565A",
    inkSoft: "#9A8488",
    white: "#FFFFFF",
    whiteGlass: "rgba(255, 255, 255, 0.86)",
    whiteGlassBorder: "rgba(255, 255, 255, 0.92)",
    darkGlass: "rgba(32, 7, 14, 0.72)",
    darkGlassBorder: "rgba(234, 209, 150, 0.24)",
  },

  shadows: {
    card: "0 24px 60px -12px rgba(78, 9, 22, 0.14), 0 4px 18px rgba(78, 9, 22, 0.06)",
    cardDeep:
      "0 36px 90px -15px rgba(36, 4, 11, 0.28), 0 8px 24px rgba(36, 4, 11, 0.12)",
    pill: "0 14px 34px -6px rgba(78, 9, 22, 0.16), 0 2px 8px rgba(0, 0, 0, 0.05)",
    goldGlow:
      "0 0 42px rgba(200, 157, 84, 0.35), 0 18px 40px rgba(20, 3, 8, 0.45)",
  },

  radii: {
    cardLg: 38,
    cardMd: 28,
    cardSm: 22,
    pill: 9999,
  },

  springPresets: {
    snappy: { damping: 16, stiffness: 220, mass: 0.75 },
    luxury: { damping: 20, stiffness: 130, mass: 0.95 },
    soft: { damping: 24, stiffness: 95, mass: 1.1 },
    bouncy: { damping: 12, stiffness: 260, mass: 0.7 },
  },
} as const;

export const SCENES = {
  problem: { start: 0, duration: 142 },       // 0.0s -> 4.73s
  process: { start: 132, duration: 192 },    // 4.4s -> 10.8s
  fabric: { start: 314, duration: 138 },     // 10.46s -> 15.06s
  precision: { start: 442, duration: 96 },   // 14.73s -> 17.93s
  orbit: { start: 528, duration: 202 },      // 17.6s -> 24.33s
  antiPattern: { start: 720, duration: 205 },// 24.0s -> 30.83s
  cta: { start: 915, duration: 165 },        // 30.5s -> 36.0s
  finale: { start: 1070, duration: 175 },    // 35.66s -> 41.5s
} as const;
