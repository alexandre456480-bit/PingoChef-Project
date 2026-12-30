export const PINGO_VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 1320, // 44.0s (narration ends cleanly at 42.37s + 1.6s hold)
} as const;

export const PINGO_COLORS = {
  black: "#08080B",
  darkBg: "#0D090C",
  darkCard: "#171116",
  cream: "#F7F3EC",
  creamWarm: "#EFE7DC",
  white: "#FFFFFF",
  ink: "#121012",
  inkMuted: "#6B6467",
  burgundy: "#6E1423",
  burgundyBright: "#9B1C31",
  burgundyDeep: "#2A060D",
  orange: "#F25C2A",
  orangeBright: "#FF7838",
  gold: "#F5B841",
  neonPink: "#F43F94",
  neonCyan: "#38E8FF",
} as const;

// Exact frame boundaries synced to narration speech analysis @ 30fps
export const TIMING = {
  scene1Start: 0,
  scene1End: 61,       // 0.00s -> 2.03s ("Por que tem cardápio que dá fome...")
  scene2Start: 61,
  scene2End: 273,      // 2.03s -> 9.10s ("e o seu dá preguiça? ... dá zoom, arrasta, se perde e desiste.")
  scene3Start: 273,
  scene3End: 368,      // 9.10s -> 12.27s ("Ele não achou caro. Ele nem chegou a sentir vontade.")
  scene4Start: 368,
  scene4End: 536,      // 12.27s -> 17.87s ("Aí muita gente escreve 'delicioso'... lendo um texto.")
  scene5Start: 536,
  scene5End: 868,      // 17.87s -> 28.93s ("Agora... vitrine intuitiva... de cara... mais curtidos... come com os olhos.")
  scene6Start: 868,
  scene6End: 972,      // 28.93s -> 32.40s ("Com a identidade da sua marca, e não a mesma cara de todo mundo.")
  scene7Start: 972,
  scene7End: 1072,     // 32.40s -> 35.73s ("E você atualiza tudo na hora, sem depender de ninguém.")
  scene8Start: 1072,
  scene8End: 1320,     // 35.73s -> 44.00s ("Seu produto já é bom... Segue o PingoChef e comenta o seu nicho...")
} as const;
