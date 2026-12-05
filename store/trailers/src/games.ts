// One entry per game: footage, look and the five beats the captions tell.
export type Game = {
  id: string; footage: string; footageSec: number; logo: string; music: string;
  display: string; body: string; ink: string; accent: string; bg: [string, string];
  tagline: string; beats: { at: number; text: string }[]; platforms: string;
  /** The footage already has its own captions: show ours only beside it (wide). */
  ownCaptions?: boolean;
};
export const GAMES: Game[] = [
  {
    id: "skyrise", footage: "skyrise.mp4", footageSec: 23.8, logo: "skyrise-logo.png", music: "skyrise-music.wav",
    display: "Bungee", body: "Figtree", ink: "#2a1f5c", accent: "#ff7aa0", bg: ["#9fd3ff", "#ffd7a8"],
    tagline: "Stack floors. Touch the sky.",
    beats: [{ at: 3, text: "Meet Zephyr the swift" }, { at: 5.5, text: "Tap to drop each floor" }, { at: 9.5, text: "Race past real landmarks" }, { at: 14, text: "Climb through the Jet Stream" }, { at: 19, text: "All the way to the stars" }],
    platforms: "iPhone · iPad · Android",
  },
  {
    id: "buildaroo", footage: "buildaroo.mp4", footageSec: 21.7, logo: "buildaroo-logo.png", music: "buildaroo-music.wav",
    display: "Bungee", body: "Figtree", ink: "#2a1f5c", accent: "#8a5cff", bg: ["#b9a6ff", "#ffc9a8"],
    tagline: "Grow a town from one café",
    beats: [{ at: 2.6, text: "One tap starts your town" }, { at: 5.3, text: "Watch it grow" }, { at: 7.5, text: "Open new districts" }, { at: 12, text: "Big town events" }, { at: 13.6, text: "Collect postcards" }, { at: 16.4, text: "Win the weekly contest" }, { at: 18.6, text: "A parade for your capital" }, { at: 23, text: "Then a new island" }],
    ownCaptions: true,
    platforms: "iPhone · iPad · Android",
  },
  {
    id: "lumen-rush", footage: "lumen-rush.mp4", footageSec: 25.466, logo: "lumen-rush-logo.png", music: "lumen-rush-music.wav",
    display: "Inter", body: "Inter", ink: "#ffffff", accent: "#7ee8ff", bg: ["#120b2e", "#3b1d5e"],
    tagline: "Swing through a city of light",
    beats: [{ at: 3, text: "The city has gone dark" }, { at: 6, text: "Hold to swing. Let go to fly." }, { at: 10.5, text: "Chain swings, build your flow" }, { at: 18.8, text: "Light their window by dawn" }, { at: 22.5, text: "60 stages. 6 bosses." }],
    platforms: "iPhone · Android · Web",
  },
];
export const FPS = 30, LEN = 30, INTRO = 2.6, OUTRO = 25.4;
