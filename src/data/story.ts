// Buildaroo's story, one City Hall level at a time: what the town is called at each level
// (shown on the level-up card, the home strip and the City Hall's banner), and the short,
// warm line Mayor Pip says when the town reaches it. Kept short on purpose: one or two
// lines, read in a second, over a celebration. (Skyrise has its own chapters and no City Hall.)

/** The town's title at each City Hall level (index = level; 0 is unused). */
export const HALL_TITLES = [
  "Hamlet",
  "Hamlet",
  "Little Village",
  "Tram Town",
  "Bright City",
  "Big City",
  "Harbor City",
  "Garden City",
  "Business Capital",
  "Cloud Kingdom",
  "Crystal City",
  "Capital of the Sky",
] as const;

/** What Mayor Pip says on reaching each City Hall level (index = level). Level 1 is what he
 *  says on a new island's first day. {city} is the town's name. */
export const HALL_BEATS = [
  "",
  "A new island, a fresh start! I packed my best hat and my biggest ideas.",
  "Hear that? Our first market day! And it all began with one little coffee cart.",
  "Ding ding! The tram is running. Our neighbor already has a favorite window seat.",
  "Look at those lights! People sail over from other islands just to see our streets.",
  "Airships over {city}! I waved at every single one. My arm is tired, but happy.",
  "Smell that sea air? Ferry horns, fresh fish and a lighthouse that's all ours.",
  "Families are moving in! I counted three picnics and one very proud duck.",
  "What a skyline! Banks, towers, a stock exchange. I bought a taller hat for it.",
  "A kingdom on the clouds! I held on to my hat the whole way up.",
  "The spire shines to the horizon. Ships steer by our light now!",
  "We did it: the capital of the sky! Thank you, builder. Shall we celebrate?",
] as const;

/** What the first neighbor (the one from the Coffee Cart's terrace) says at each City Hall
 *  level (index = level): their own small story beside Pip's, from a first bouquet to a shop
 *  of their own to the capital's party. Shown on the level-up card. Levels 1 and 2 are the
 *  terrace and the market, which the town itself shows. */
export const NEIGHBOR_BEATS = [
  "",
  "",
  "I bought my first bouquet at the market today. My table has never looked better.",
  "I rode the tram all the way round, twice. Same window seat both times.",
  "Guess what? I'm opening a little shop of my own. Right by the café, of course.",
  "My shop sold out before lunch. The airship visitors love a souvenir.",
  "I took my coffee down to the harbor this morning. Same cup, new view.",
  "My sister moved to Garden Hills! Sunday picnics at the lake from now on.",
  "A bank downtown asked to sell my shop's jam. I said only if the café gets it first.",
  "I can see my old café table from the cloud palace. It still has my flowers on it.",
  "The spire lights my shop window at night. I stay open late just to watch it.",
  "Remember when this was one coffee cart and two folding chairs? I saved you a seat.",
] as const;

/** The level the story ends at (the last chapter done). */
export const LAST_HALL = HALL_TITLES.length - 1;

/** A finished island's lasting bonus: every business earns this much more for each island
 *  completed (added, not compounded: +25%, +50%, +75%...). */
export const ISLAND_BONUS = 0.25;
