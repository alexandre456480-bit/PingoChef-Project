import React from "react";
import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { TIMING } from "./constants";
import { Scene1Opening } from "./scenes/Scene1Opening";
import { Scene2PdfPain } from "./scenes/Scene2PdfPain";
import { Scene3Realization } from "./scenes/Scene3Realization";
import { Scene4Delicioso } from "./scenes/Scene4Delicioso";
import { Scene5RevealAndDesire } from "./scenes/Scene5RevealAndDesire";
import { Scene6BrandIdentity } from "./scenes/Scene6BrandIdentity";
import { Scene7AutonomyPanel } from "./scenes/Scene7AutonomyPanel";
import { Scene8ClosingCTA } from "./scenes/Scene8ClosingCTA";

export const PingoChefVitrine: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#08080B" }}>
      {/* ==================== VISUAL SCENES ==================== */}
      <Sequence
        name="01 - Abertura Burger"
        from={TIMING.scene1Start}
        durationInFrames={TIMING.scene1End - TIMING.scene1Start}
      >
        <Scene1Opening />
      </Sequence>

      <Sequence
        name="02 - Dor do PDF"
        from={TIMING.scene2Start}
        durationInFrames={TIMING.scene2End - TIMING.scene2Start}
      >
        <Scene2PdfPain />
      </Sequence>

      <Sequence
        name="03 - Nao Achou Caro"
        from={TIMING.scene3Start}
        durationInFrames={TIMING.scene3End - TIMING.scene3Start}
      >
        <Scene3Realization />
      </Sequence>

      <Sequence
        name="04 - Humor Delicioso"
        from={TIMING.scene4Start}
        durationInFrames={TIMING.scene4End - TIMING.scene4Start}
      >
        <Scene4Delicioso />
      </Sequence>

      <Sequence
        name="05 - Virada PingoChef"
        from={TIMING.scene5Start}
        durationInFrames={TIMING.scene5End - TIMING.scene5Start}
      >
        <Scene5RevealAndDesire />
      </Sequence>

      <Sequence
        name="06 - Identidade e Temas"
        from={TIMING.scene6Start}
        durationInFrames={TIMING.scene6End - TIMING.scene6Start}
      >
        <Scene6BrandIdentity />
      </Sequence>

      <Sequence
        name="07 - Painel e Autonomia"
        from={TIMING.scene7Start}
        durationInFrames={TIMING.scene7End - TIMING.scene7Start}
      >
        <Scene7AutonomyPanel />
      </Sequence>

      <Sequence
        name="08 - Fechamento e CTA"
        from={TIMING.scene8Start}
        durationInFrames={TIMING.scene8End - TIMING.scene8Start}
      >
        <Scene8ClosingCTA />
      </Sequence>

      {/* ==================== MASTER NARRATION ==================== */}
      <Audio src={staticFile("pingochef/narration.mp3")} volume={1.0} />

      {/* ==================== SUBTLE EDITORIAL GROOVE (Enters on PingoChef Reveal) ==================== */}
      <Sequence name="Music Bed" from={TIMING.scene5Start} durationInFrames={784}>
        <Audio src={staticFile("pingochef/sfx/bg-groove.wav")} volume={0.22} />
      </Sequence>

      {/* ==================== PRECISION SOUND DESIGN (SFX) ==================== */}
      {/* Burger layers snap together on "que dá fome" */}
      <Sequence from={28} durationInFrames={30}>
        <Audio src={staticFile("pingochef/sfx/whoosh.wav")} volume={0.32} />
      </Sequence>

      {/* Iris transition to PDF */}
      <Sequence from={61} durationInFrames={30}>
        <Audio src={staticFile("pingochef/sfx/page-turn.wav")} volume={0.32} />
      </Sequence>

      {/* Pinch zoom touch */}
      <Sequence from={154} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/mouse-click.wav")} volume={0.28} />
      </Sequence>

      {/* Drag swoosh */}
      <Sequence from={186} durationInFrames={24}>
        <Audio src={staticFile("pingochef/sfx/whoosh.wav")} volume={0.22} />
      </Sequence>

      {/* Sad give-up switch */}
      <Sequence from={244} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/switch.wav")} volume={0.28} />
      </Sequence>

      {/* "delicioso!!!" pen write */}
      <Sequence from={400} durationInFrames={25}>
        <Audio src={staticFile("pingochef/sfx/page-turn.wav")} volume={0.24} />
      </Sequence>

      {/* Orange reveal whip on "Agora..." */}
      <Sequence from={536} durationInFrames={30}>
        <Audio src={staticFile("pingochef/sfx/whip.wav")} volume={0.38} />
      </Sequence>

      {/* Category click "acha de cara" */}
      <Sequence from={726} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/mouse-click.wav")} volume={0.38} />
      </Sequence>

      {/* Heart like ding on "vê os mais curtidos" */}
      <Sequence from={788} durationInFrames={35}>
        <Audio src={staticFile("pingochef/sfx/ding.wav")} volume={0.26} />
      </Sequence>

      {/* Hero burger close-up punch "come com os olhos" */}
      <Sequence from={818} durationInFrames={30}>
        <Audio src={staticFile("pingochef/sfx/whoosh.wav")} volume={0.34} />
      </Sequence>

      {/* Theme switches (Oriental, Neon, Bistro) */}
      <Sequence from={894} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/shutter-modern.wav")} volume={0.24} />
      </Sequence>
      <Sequence from={920} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/shutter-modern.wav")} volume={0.24} />
      </Sequence>
      <Sequence from={946} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/shutter-modern.wav")} volume={0.24} />
      </Sequence>

      {/* Autonomy panel & QR pop */}
      <Sequence from={972} durationInFrames={22}>
        <Audio src={staticFile("pingochef/sfx/switch.wav")} volume={0.26} />
      </Sequence>
      <Sequence from={1026} durationInFrames={20}>
        <Audio src={staticFile("pingochef/sfx/mouse-click.wav")} volume={0.3} />
      </Sequence>

      {/* Final CTA reveal + Follow button click ding */}
      <Sequence from={1174} durationInFrames={28}>
        <Audio src={staticFile("pingochef/sfx/whoosh.wav")} volume={0.28} />
      </Sequence>
      <Sequence from={1208} durationInFrames={35}>
        <Audio src={staticFile("pingochef/sfx/ding.wav")} volume={0.32} />
      </Sequence>
    </AbsoluteFill>
  );
};
