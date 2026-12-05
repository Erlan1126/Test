import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { GAMES, INTRO, LEN, OUTRO, type Game } from "./games";

loadFont({ family: "Bungee", url: staticFile("bungee.woff2") });
loadFont({ family: "Figtree", url: staticFile("figtree.woff2"), weight: "400 900" });
loadFont({ family: "Inter", url: staticFile("inter.woff2"), weight: "100 900" });

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);

export const Trailer = ({ gameId, wide }: { gameId: string; wide: boolean }) => {
  const g = GAMES.find(x => x.id === gameId)!;
  const { fps } = useVideoConfig();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${g.bg[0]}, ${g.bg[1]})`, fontFamily: g.body }}>
      <Sequence from={Math.round((INTRO - 0.6) * fps)} durationInFrames={Math.round((OUTRO - INTRO + 1.2) * fps)} name="Gameplay">
        <Gameplay g={g} wide={wide} />
      </Sequence>
      <Sequence durationInFrames={Math.round((INTRO + 0.2) * fps)} name="Intro"><Card g={g} wide={wide} intro /></Sequence>
      <Sequence from={Math.round(OUTRO * fps)} name="End card"><Card g={g} wide={wide} /></Sequence>
      <Audio src={staticFile(g.music)} volume={v => interpolate(v, [0, 10, (LEN - 1) * fps, LEN * fps], [0, 0.9, 0.9, 0], clamp)} />
      {/* (A tiny frame counter fade so the very first frame isn't a hard cut.) */}
      <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [0, 8], [1, 0], clamp), pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/** (OffthreadVideo, not @remotion/media Video: the latter tiled some frames of these previews.)
 *  The phone footage, its blurred copy filling the frame, and the caption beats. */
const Gameplay = ({ g, wide }: { g: Game; wide: boolean }) => {
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const f = useCurrentFrame();
  const span = (OUTRO - INTRO + 1.2);
  const rate = Math.min(1.15, Math.max(0.85, g.footageSec / span));
  const phoneH = wide ? height * 0.92 : height;
  const phoneW = phoneH * (886 / 1920);
  const fade = interpolate(f, [0, 0.6 * fps, durationInFrames - 0.6 * fps, durationInFrames], [0, 1, 1, 0], clamp);
  const t = f / fps + INTRO - 0.6;
  const beat = [...g.beats].reverse().find(b => t >= b.at);
  const beatF = beat ? (t - beat.at) * fps : 0;
  const next = beat ? g.beats[g.beats.indexOf(beat) + 1] : undefined;
  const beatEndF = next ? (next.at - beat!.at) * fps : 4 * fps;
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <OffthreadVideo src={staticFile(g.footage)} muted playbackRate={rate} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(40px) saturate(1.3) brightness(0.7)", scale: "1.2" }} />
      {wide && <AbsoluteFill style={{ background: g.id === "lumen-rush" ? "rgba(8,4,24,0.45)" : `linear-gradient(90deg, rgba(30,16,80,0.15), rgba(30,16,80,0.62) 55%)` }} />}
      <div style={{
        position: "absolute", height: phoneH, width: phoneW,
        left: wide ? width * 0.1 : (width - phoneW) / 2, top: (height - phoneH) / 2,
        borderRadius: wide ? 36 : 0, overflow: "hidden",
        boxShadow: wide ? "0 30px 80px rgba(0,0,0,0.45)" : "none",
        scale: String(interpolate(f, [0, 0.8 * fps], [1.04, 1], { ...clamp, easing: out })),
      }}>
        <OffthreadVideo src={staticFile(g.footage)} muted playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      {beat && (wide || !g.ownCaptions) && (
        <div style={{
          position: "absolute",
          ...(wide ? { left: width * 0.1 + phoneW + 90, right: 90, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center" }
                   : { left: 60, right: 60, top: height * 0.56, display: "flex", justifyContent: "center" }),
        }}>
          {wide && <Img src={staticFile(g.logo)} style={{ width: 460, marginBottom: 50, opacity: 0.95 }} />}
          <div style={{
            fontFamily: g.display, fontWeight: 800, fontSize: wide ? 78 : 66, lineHeight: 1.1,
            color: wide ? "#fff" : g.id === "lumen-rush" ? "#fff" : g.ink,
            background: wide ? "transparent" : g.id === "lumen-rush" ? "rgba(10,6,30,0.72)" : "rgba(255,255,255,0.92)",
            padding: wide ? 0 : "26px 40px", borderRadius: 34, textAlign: wide ? "left" : "center",
            textShadow: wide ? "0 4px 24px rgba(0,0,0,0.5)" : "none",
            boxShadow: wide ? "none" : `0 0 0 6px ${g.accent}55, 0 20px 50px rgba(0,0,0,0.3)`,
            letterSpacing: g.display === "Inter" ? "-0.02em" : "0",
            opacity: interpolate(beatF, [0, 8, beatEndF - 8, beatEndF], [0, 1, 1, 0], clamp),
            translate: interpolate(beatF, [0, 14], ["0px 40px", "0px 0px"], { ...clamp, easing: out }),
            scale: String(interpolate(beatF, [0, 14], [0.92, 1], { ...clamp, easing: Easing.spring({ damping: 14 }) })),
          }}>{beat.text}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Title card (intro) and end card. */
const Card = ({ g, wide, intro }: { g: Game; wide: boolean; intro?: boolean }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const f = useCurrentFrame();
  const dark = g.id === "lumen-rush";
  const sub = dark ? "rgba(255,255,255,0.85)" : g.ink;
  const leave = intro ? interpolate(f, [INTRO * fps - 10, INTRO * fps + 6], [1, 0], clamp) : 1;
  const enter = interpolate(f, [0, 12], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${g.bg[0]}, ${g.bg[1]})`, alignItems: "center", justifyContent: "center", gap: wide ? 34 : 50, opacity: Math.min(enter, leave), textAlign: "center" }}>
      <Img src={staticFile(g.logo)} style={{
        width: wide ? 900 : 900,
        scale: String(interpolate(f, [0, 22], [0.6, 1], { ...clamp, easing: Easing.spring({ damping: 11 }) })),
        filter: dark ? "drop-shadow(0 0 40px rgba(126,232,255,0.55))" : "drop-shadow(0 12px 30px rgba(60,30,120,0.35))",
      }} />
      <div style={{ fontFamily: g.body, fontWeight: 800, fontSize: wide ? 54 : 62, color: sub, opacity: interpolate(f, [10, 24], [0, 1], clamp), translate: interpolate(f, [10, 24], ["0px 24px", "0px 0px"], { ...clamp, easing: out }) }}>
        {intro ? g.tagline : "Coming 2027"}
      </div>
      {!intro && (
        <>
          <div style={{ fontFamily: g.body, fontWeight: 700, fontSize: wide ? 36 : 42, color: sub, opacity: interpolate(f, [18, 30], [0, 0.9], clamp) }}>{g.platforms}</div>
          <div style={{ position: "absolute", bottom: wide ? 60 : 140, fontFamily: g.body, fontWeight: 800, fontSize: wide ? 30 : 36, letterSpacing: "0.12em", textTransform: "uppercase", color: sub, opacity: interpolate(f, [26, 40, durationInFrames - 20, durationInFrames], [0, 0.85, 0.85, 0.85], clamp) }}>
            Big Bruce Studios · bigbrucestudios.com
          </div>
        </>
      )}
    </AbsoluteFill>
  );
};
