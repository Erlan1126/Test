# Sately micro-interaction playbook (Dec 13 2026)

Source reel: @charles.unemployed, "20 High Craft Transitions AI Won't Do Unless You Ask" (26 s, credits designer Jakub Antalik; 5.2K likes, 1.7K shares). Its CTA is "comment Graphics" to get the set, which is a lead magnet, so the reel shows each one for about 1 second only.

## The 20 in the reel
1 3D tilt · 2 Number pop-in · 3 Text state swaps · 4 Confetti burst · 5 Gooey plus reveal · 6 Icon swap · 7 Success check · 8 Avatar group hover · 9 Card stack hover · 10 Error state shake · 11 Input clear with dissolve · 12 Skeleton loader and reveal · 13 Text reveal · 14 Shimmer text · 15 Organic shimmer · 16 Dropdown menu morph · 17 Toast open/close · 18 Like button · 19 Learn more hover · 20 Checkbox check

## What the reel leaves out (the fuller set)
- Shared-element / hero transitions (a card that grows into its detail screen)
- Interruptible springs on drag and swipe (sheets, swipe to delete, pull to refresh)
- Press-down scale on every tappable item (about 0.97, roughly 100-160 ms)
- Scroll-linked effects (header shrinks, items ease in on scroll)
- Progress ring / goal fill that animates to its new value
- Staggered list entrance
- Empty to filled state transitions
- Haptics paired with visuals (success, selection, impact), used sparingly
- Reduce Motion fallbacks: crossfade instead of movement

## Rules (sources below)
- Ease-out by default, springs for anything you drag, keep UI motion under ~300 ms, and only subtle bounce.
- Don't animate actions people repeat 100+ times a day.
- Haptics: don't overuse them, or they lose meaning.
- Respect Reduce Motion: fewer, gentler animations, not zero.

## For Sately (SwiftUI, iOS 17+). Highest value first
| Sately moment | Pattern | SwiftUI |
|---|---|---|
| Protein / calorie totals change | Number pop-in | `.contentTransition(.numericText())` inside `withAnimation(.snappy)` |
| Daily goal ring fills | Ring fill + success check | animatable `trim`, then `.symbolEffect(.bounce)` on the checkmark + `.sensoryFeedback(.success)` |
| Meal logged | Toast open/close + check | spring-in toast, auto-dismiss |
| AI photo analysis loading | Skeleton + shimmer, then reveal | `.redacted(reason: .placeholder)` + shimmer mask, then crossfade |
| Coach typing or reply | Text reveal | staged opacity per word/line |
| Icons (favorite, usual meal, widget) | Icon swap / Like button | `.contentTransition(.symbolEffect(.replace))` |
| Wrong input / failed scan | Error shake | `keyframeAnimator` offset + `.sensoryFeedback(.error)` |
| Meal card opens to detail | Hero transition | `matchedGeometryEffect` / `.navigationTransition(.zoom)` |
| Tappable cards | Press scale | custom `ButtonStyle` with 0.97 scale |
| Weekly streak or first goal hit | Confetti burst | ONLY for real milestones, keep it calm (fits the minimal brand rule) |

Skip for Sately: 3D tilt, avatar group hover, learn more hover, card stack hover (these are hover/web patterns with no hover on iPhone), and gooey effects (playful; against the "not childish" rule).

## For Walter & Bruce
Not a UI app, but the same idea applies to Shorts captions and graphics: number pop-in for counts, text reveal / state swaps for captions, a short shake on punchlines. Make sure every on-screen element animates on purpose, not on a default.

## For marketing (the reel's own format)
"N things X won't do unless you ask" + a fast montage + a comment-keyword CTA gets very high shares (1.7K shares on 5.2K likes). Sately version: "7 protein mistakes on GLP-1 that your app won't tell you", slideshow, CTA "comment PROTEIN for the list". Instagram's comment-to-DM automation needs a tool (ManyChat etc.), so it needs his OK if it costs money.

## Sources
- Apple, ContentTransition: https://developer.apple.com/documentation/swiftui/contenttransition
- Apple, SwiftUI Animations: https://developer.apple.com/documentation/swiftui/animations
- Apple HIG, Playing haptics: https://developer.apple.com/design/human-interface-guidelines/playing-haptics
- Apple HIG, Feedback: https://developer.apple.com/design/human-interface-guidelines/feedback
- Emil Kowalski, Great animations: https://emilkowal.ski/ui/great-animations
- Emil Kowalski, Good vs great animations: https://emilkowal.ski/ui/good-vs-great-animations
- Emil Kowalski animation standards: https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md
