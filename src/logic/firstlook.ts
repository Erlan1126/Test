/** Whether the player's first building wears its "Your first building!" caption right now.
 *  It belongs to the first look at the town: later close-ups (the neighbor's daily hello, the
 *  terrace or a project opening) show the block without it.
 *  (Not in a quick start's first steps: the one thing to read there is the Coffee Cart.) */
export function starterCaption(o: { framing: boolean; firstLook: boolean; quick: boolean; tips: number }): boolean {
  return o.framing && o.firstLook && !(o.quick && o.tips < 3);
}
