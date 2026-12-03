// Each new island has its own look (Buildaroo). The first island is the green meadow it has
// always been; every island after it takes the next look in a fixed cycle: snowy peaks, a
// red-rock canyon, a tropical jungle, an autumn forest, then round again with a new name and
// a few colours changed. All of it is colours, tree swaps and a couple of small props: no
// new heavy models (render3d/bizcity.ts reads it).
//
// Each look also has a small twist: the first business (the Coffee Cart) sells something
// that suits the island (hot cocoa in the snow, lemonade in the canyon...), a signature
// spot stands in the City Hall's square, and Mayor Pip has a few lines of his own for it.
// None of it touches the economy: an island plays exactly as fast as the first.
import type { TreeKind } from "../render3d/trees";

export type IsleId = "frost" | "canyon" | "jungle" | "autumn";

/** What falls through the air on an island (drawn over the town; none in Smooth graphics). */
export type IsleFall = "" | "snow" | "leaves" | "dust" | "pollen";

/** An island's colours (also the parts a repeat round can change). */
export interface IslePalette {
  /** The lawn's colour (its texture is made from it), and the two park-lawn tints over it. */
  lawn: string;
  grass: [string, string];
  /** The rock under the island, its earth, the little floating islands' leaves and trunks. */
  rock: string;
  dirt: string;
  leaf: string;
  trunk: string;
  /** What the water is tinted toward (ponds, the lake, the sea), and the beach sand. */
  water: string;
  sand: string;
  /** Mixed into the sky (top, bottom) and how much; the sunlight's tint. */
  sky: [number, number, number];
  skyK: number;
  sun: [number, number, number];
  /** Trees swapped for the island's own: each kind becomes one of these (picked by seed). */
  trees: Partial<Record<TreeKind, TreeKind[]>>;
}

export interface IsleLook extends IslePalette {
  id: IsleId;
  /** Its names, one per round of the cycle (translation keys). */
  names: string[];
  icon: string;
  /** The lawn's texture: grass, fine grains of snow or sand, or lush grass with drifts of beach sand. */
  ground: "grass" | "snow" | "sand" | "tropic";
  /** Snow lying on roofs and lawns all the time (0 to 1). */
  snow: number;
  fall: IsleFall;
  /** The first business's name on this island (its first stage only). */
  skin: { biz: string; name: string };
  /** What's special here, for the offer card (translation key). */
  tag: string;
  /** Pip's hello on the island's first day (City Hall level 1). */
  hello: string;
  /** A line Pip adds to some chapters' introductions (chapter index → line). */
  lines: Record<number, string>;
  /** Odd rounds of the cycle change a few colours, so a repeat isn't the same island. */
  alt: Partial<IslePalette>;
}

export const ISLES: IsleLook[] = [
  {
    id: "frost", names: ["Frostpeak Island", "Snowcap Island", "Glacier Island"], icon: "❄️", ground: "snow", snow: 0.6, fall: "snow",
    lawn: "#e9f0f7", grass: ["#eef2f7", "#e3e9f1"], rock: "#6f7f99", dirt: "#8a96a8", leaf: "#2f6b4f", trunk: "#6b4a33",
    water: "#8fd0e6", sand: "#e8eef4", sky: [205, 226, 255], skyK: 0.32, sun: [0.9, 0.95, 1.05],
    trees: { oak: ["pine", "pine", "birch"], maple: ["pine"], apple: ["birch"], cherry: ["birch"], palm: ["pine"], cypress: ["pine", "cypress"] },
    skin: { biz: "coffee", name: "Cocoa Stand" },
    tag: "Snowy pines, hot cocoa and a skating pond",
    hello: "Brrr, a snowy island! I packed my warmest hat. Here our first cart sells hot cocoa.",
    lines: {
      0: "Out here the Cocoa Stand is the busiest spot in town. Nobody says no to cocoa in the snow!",
      2: "Snow on every roof and a light in every window. Cozy, isn't it?",
      4: "The harbor's icy at the edges. The ferry captain wears two scarves!",
      6: "Our skyline looks dusted with sugar. Let's make it taller!",
      9: "From up here the whole island sparkles like a snow globe.",
    },
    alt: { lawn: "#e4eef8", water: "#7cc4e8", sky: [190, 214, 255], trees: { oak: ["birch", "pine"], maple: ["pine", "birch"], apple: ["birch"], cherry: ["pine"], palm: ["pine"], cypress: ["cypress"] } },
  },
  {
    id: "canyon", names: ["Sunrock Canyon", "Red Mesa Island", "Dune Island"], icon: "🌵", ground: "sand", snow: 0, fall: "dust",
    lawn: "#e6c48e", grass: ["#f2e2c8", "#ead8ba"], rock: "#b0603a", dirt: "#c47e4a", leaf: "#5a9a4a", trunk: "#a0703c",
    water: "#3fd0c8", sand: "#f0c890", sky: [255, 206, 150], skyK: 0.28, sun: [1.06, 0.96, 0.84],
    trees: { oak: ["cactus", "palm", "cactus"], maple: ["cactus"], apple: ["palm"], cherry: ["cactus"], birch: ["palm"], pine: ["cactus"], cypress: ["cypress", "cactus"] },
    skin: { biz: "coffee", name: "Lemonade Stand" },
    tag: "Red rocks, cacti and a cool oasis",
    hello: "Sunshine, red rocks and cactus flowers! Here our first cart sells ice-cold lemonade.",
    lines: {
      0: "In this heat the Lemonade Stand is a gold mine. Let's keep it pouring!",
      2: "The canyon echoes every tram bell. Ding ding ding ding!",
      4: "A harbor in the desert? Our oasis says yes!",
      6: "Shade is precious here. Every tower gets a big, cool lobby.",
      9: "The sunset paints the canyon walls gold. The best view in the sky!",
    },
    alt: { lawn: "#f0d6a4", rock: "#c27a48", sand: "#f6dcae", sky: [255, 220, 170], trees: { oak: ["palm", "cactus"], maple: ["cactus", "palm"], apple: ["cactus"], cherry: ["palm"], birch: ["cactus"], pine: ["cactus"], cypress: ["cactus"] } },
  },
  {
    // (Tropical, and clearly not the meadow: teal-green grass with drifts of white beach sand,
    // palms nearly everywhere, dark volcanic rock, warm turquoise water and a warm sun.)
    id: "jungle", names: ["Palm Jungle Island", "Parrot Cove", "Emerald Island"], icon: "🌴", ground: "tropic", snow: 0, fall: "pollen",
    lawn: "#22b893", grass: ["#f2fff6", "#e2f6ea"], rock: "#3a4442", dirt: "#9a7448", leaf: "#14b866", trunk: "#8a6236",
    water: "#14e0d0", sand: "#fff0c4", sky: [120, 236, 236], skyK: 0.34, sun: [1.08, 1.0, 0.86],
    trees: { birch: ["palm"], pine: ["palm"], cypress: ["palm"], maple: ["palm"], cherry: ["palm", "apple"], oak: ["palm", "palm", "apple"], apple: ["palm"], aspen: ["palm"] },
    skin: { biz: "coffee", name: "Coconut Cart" },
    tag: "Palms, parrots and fresh coconuts",
    hello: "Palm trees, parrots and warm rain! Here our first cart sells fresh coconuts.",
    lines: {
      0: "Cold, sweet coconut water: the Coconut Cart has a line already!",
      2: "A parrot keeps repeating my speeches. He gets more applause than I do.",
      4: "The jungle grows fast, but our town grows faster!",
      6: "Vines on the towers? Let's call them green roofs. Very modern!",
      9: "High above the treetops, the whole jungle hums at night.",
    },
    alt: { lawn: "#2aa880", water: "#1ed0e0", leaf: "#1fa058", sand: "#ffe8b4", sky: [140, 226, 246], trees: { birch: ["palm"], pine: ["palm"], cypress: ["palm"], maple: ["palm", "apple"], cherry: ["palm"], oak: ["palm", "palm", "apple"], apple: ["palm"], aspen: ["palm"] } },
  },
  {
    id: "autumn", names: ["Maplewood Island", "Harvest Island", "Amber Hollow"], icon: "🍁", ground: "grass", snow: 0, fall: "leaves",
    lawn: "#a8a24a", grass: ["#d8d0a8", "#d0c69c"], rock: "#7a6a5a", dirt: "#8a5a3a", leaf: "#d0602a", trunk: "#5a3a24",
    water: "#4a90b8", sand: "#e8d2a0", sky: [255, 208, 150], skyK: 0.24, sun: [1.05, 0.95, 0.82],
    trees: { oak: ["maple", "aspen", "maple"], apple: ["aspen"], cherry: ["maple"], birch: ["aspen"], palm: ["maple"] },
    skin: { biz: "coffee", name: "Cider Cart" },
    tag: "Red maples, warm cider and a harvest stand",
    hello: "Red and gold leaves everywhere! I brought a rake, a big scarf and a cart of warm apple cider.",
    lines: {
      0: "Warm cider and crunchy leaves: the Cider Cart smells like autumn!",
      2: "Kids jump in leaf piles all day. I may have joined them. Twice.",
      4: "Harvest boats are coming in with pumpkins as big as trams!",
      6: "Our maples turn the whole skyline orange at sunset.",
      9: "Even the clouds look cozy this time of year.",
    },
    alt: { lawn: "#b8a850", leaf: "#e0a030", sky: [255, 220, 160], trees: { oak: ["aspen", "maple"], apple: ["maple"], cherry: ["aspen"], birch: ["aspen"], palm: ["aspen"] } },
  },
];

/** An island's look as it is drawn: the look with its round's colours. */
export interface IsleNow extends IsleLook {
  /** Which time round the cycle (0 the first). */
  round: number;
  /** Its name this round (a translation key). */
  name: string;
}

/** The look of island number `n` (1 is the first island: the meadow, no look). */
export function isleFor(n: number): IsleNow | null {
  const k = Math.floor(n) - 2;
  if (!(k >= 0)) return null;
  const base = ISLES[k % ISLES.length], round = Math.floor(k / ISLES.length);
  const look: IsleNow = { ...base, round, name: base.names[round % base.names.length] };
  return round % 2 ? { ...look, ...base.alt, round, name: look.name } : look;
}

/** Every string the islands bring (for the translation tests). */
export const ISLE_STRINGS: string[] = ISLES.flatMap(l => [...l.names, l.skin.name, l.tag, l.hello, ...Object.values(l.lines)]);

// ---- The first business's name on this island (set by the app from the save; stageName
// reads it). Null on the first island, so nothing changes there. ----
let skin: IsleLook["skin"] | null = null;
export function setIsleSkin(s: IsleLook["skin"] | null): void { skin = s; }
/** This island's name for a business's first stage, or "". */
export const isleSkinName = (biz: string, stage: number): string => (skin && stage <= 0 && skin.biz === biz ? skin.name : "");
