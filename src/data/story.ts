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

/** The level the story ends at (the last chapter done). */
export const LAST_HALL = HALL_TITLES.length - 1;

/** A finished island's lasting bonus: every business earns this much more for each island
 *  completed (added, not compounded: +25%, +50%, +75%...). */
export const ISLAND_BONUS = 0.25;
