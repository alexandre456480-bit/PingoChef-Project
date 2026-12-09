import { Easing, interpolate, spring } from "remotion";
import { THEME } from "../theme";

export type SpringPresetName = keyof typeof THEME.springPresets;

export const clamp = (
  value: number,
  inputRange: readonly [number, number],
  outputRange: readonly [number, number],
  easing?: (t: number) => number
): number => {
  return interpolate(value, [...inputRange], [...outputRange], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
};

export const multiClamp = (
  value: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  easing?: (t: number) => number
): number => {
  return interpolate(value, [...inputRange], [...outputRange], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
};

export const easeOutExpo = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOutCubic = Easing.bezier(0.65, 0, 0.35, 1);
export const easeSnappy = Easing.bezier(0.22, 1, 0.36, 1);

export const springValue = (
  frame: number,
  fps: number,
  delay = 0,
  preset: SpringPresetName = "luxury",
  durationInFrames?: number
): number => {
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: THEME.springPresets[preset],
    durationInFrames,
  });
};

export const typedText = (
  text: string,
  frame: number,
  startFrame: number,
  charsPerFrame = 1.15
): { visibleText: string; isTyping: boolean; isDone: boolean } => {
  const elapsed = Math.max(0, frame - startFrame);
  const count = Math.min(text.length, Math.floor(elapsed * charsPerFrame));
  return {
    visibleText: text.slice(0, count),
    isTyping: elapsed > 0 && count < text.length,
    isDone: count >= text.length,
  };
};

export const caretOpacity = (frame: number, active: boolean): number => {
  if (!active) return 0;
  return Math.sin(frame * 0.38) > -0.15 ? 1 : 0.15;
};

export interface Waypoint {
  frame: number;
  x: number;
  y: number;
  clickAt?: boolean;
}

export const evaluateCursorPath = (
  frame: number,
  waypoints: readonly Waypoint[]
): { x: number; y: number; clickProgress: number; scale: number } => {
  if (waypoints.length === 0) {
    return { x: 540, y: 960, clickProgress: 0, scale: 1 };
  }
  if (waypoints.length === 1) {
    return {
      x: waypoints[0].x,
      y: waypoints[0].y,
      clickProgress: 0,
      scale: 1,
    };
  }

  let x = waypoints[0].x;
  let y = waypoints[0].y;

  if (frame >= waypoints[waypoints.length - 1].frame) {
    const last = waypoints[waypoints.length - 1];
    x = last.x;
    y = last.y;
  } else {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      if (frame >= a.frame && frame <= b.frame) {
        const t = clamp(frame, [a.frame, b.frame], [0, 1], easeInOutCubic);
        // Subtle arc offset on fast travel so cursor moves organically like a hand
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const arc = Math.sin(t * Math.PI) * Math.min(36, dist * 0.08);
        x = a.x + (b.x - a.x) * t;
        y = a.y + (b.y - a.y) * t - arc;
        break;
      }
    }
  }

  let clickProgress = 0;
  let scale = 1;
  for (const wp of waypoints) {
    if (!wp.clickAt) continue;
    const dt = frame - wp.frame;
    if (dt >= 0 && dt <= 16) {
      clickProgress = clamp(dt, [0, 16], [0, 1], easeOutExpo);
      if (dt <= 4) {
        scale = clamp(dt, [0, 4], [1, 0.8]);
      } else {
        scale = clamp(dt, [4, 12], [0.8, 1], easeOutExpo);
      }
      break;
    }
  }

  return { x, y, clickProgress, scale };
};
