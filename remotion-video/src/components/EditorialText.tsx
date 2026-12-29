import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadSans } from "@remotion/google-fonts/PlusJakartaSans";
import { THEME } from "../theme";
import { clamp, easeOutExpo, springValue } from "../lib/motion";

const serif = loadSerif("italic", {
  weights: ["600", "700"],
  subsets: ["latin"],
});

const sans = loadSans("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

export const FONT_SERIF = serif.fontFamily;
export const FONT_SANS = sans.fontFamily;

export interface WordSegment {
  text: string;
  accent?: boolean;
  serifItalic?: boolean;
}

export const MaskedHeadline: React.FC<{
  segments: readonly WordSegment[];
  startFrame?: number;
  stagger?: number;
  fontSize?: number;
  color?: string;
  accentColor?: string;
  align?: "center" | "left";
  lineHeight?: number;
}> = ({
  segments,
  startFrame = 0,
  stagger = 4,
  fontSize = 62,
  color = THEME.colors.ink,
  accentColor = THEME.colors.burgundy,
  align = "center",
  lineHeight = 1.15,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Split segments into individual words while preserving styling
  const words: Array<{
    word: string;
    accent?: boolean;
    serifItalic?: boolean;
  }> = [];
  for (const seg of segments) {
    for (const w of seg.text.split(" ")) {
      if (w.length > 0) {
        words.push({
          word: w,
          accent: seg.accent,
          serifItalic: seg.serifItalic,
        });
      }
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: fontSize * 0.28,
        rowGap: fontSize * 0.08,
        fontFamily: FONT_SANS,
        fontSize,
        fontWeight: 700,
        lineHeight,
        letterSpacing: "-0.025em",
      }}
    >
      {words.map((item, idx) => {
        const delay = startFrame + idx * stagger;
        const p = springValue(frame, fps, delay, "luxury");
        const y = (1 - p) * 60;
        const op = clamp(frame, [delay, delay + 7], [0, 1], easeOutExpo);

        return (
          <span
            key={`${item.word}-${idx}`}
            style={{
              display: "inline-block",
              overflow: "hidden",
              paddingBottom: 6,
              marginBottom: -6,
            }}
          >
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${y}px)`,
                opacity: op,
                color: item.accent ? accentColor : color,
                fontFamily: item.serifItalic ? FONT_SERIF : FONT_SANS,
                fontStyle: item.serifItalic ? "italic" : "normal",
                fontWeight: item.serifItalic ? 700 : 700,
                fontSize: item.serifItalic ? fontSize * 1.12 : fontSize,
              }}
            >
              {item.word}
            </span>
          </span>
        );
      })}
    </div>
  );
};
