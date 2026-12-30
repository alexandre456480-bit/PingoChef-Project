import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadJetBrains } from "@remotion/google-fonts/JetBrainsMono";

const jakarta = loadJakarta("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"],
});

const caveat = loadCaveat("normal", {
  weights: ["700"],
  subsets: ["latin"],
});

const mono = loadJetBrains("normal", {
  weights: ["500", "700"],
  subsets: ["latin"],
});

export const FONTS = {
  sans: jakarta.fontFamily,
  hand: caveat.fontFamily,
  mono: mono.fontFamily,
} as const;
