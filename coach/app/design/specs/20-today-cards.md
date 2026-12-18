# Spec 20: Today shows only cards with something to say (1.0.1)

Status: Design, Dec 14 2026. Source: audit #12 ("Today is long, about 14 cards"), narrowed by the Codex review to empty info cards only. No new feature, no new card, no reordering.

## Rule
An **info card** (one that tells, not one that takes an action) renders only when it has real content for the day shown. It never renders as a placeholder, a zero, or "nothing yet". Action surfaces stay where they are: the ring card, Meals (with its first-meal empty state, the one placeholder we keep, because it is the main action), the strength and weigh-in tiles, Side effects (collapsed), and the camera button.

## Audit against the current Today (Coding head, app.js render of `today()`)
| Card | Shows when | Empty case possible? | Change |
|---|---|---|---|
| Meet your AI coach (`meetCard`) | Today, until the first chat or dismiss | No | none |
| Sync note | Offline, or items waiting | No | none |
| Free checks line | Free users only | No | none |
| Today's focus (`focusCard`) | A focus exists | No | none |
| Monday note (`noteCard`) | `showNote` (note ready) | No | none |
| Shot week (`swCard`) | Shot week only | No | none |
| Setup checklist | Until finished or hidden; "You're set up" once, after all done | No | none |
| Easy protein (`easy`) | Always on Today | It's an action list (one-tap logs), not an info card | none |
| Your usuals (`usualCard`) | The person has usuals | No | none |
| Water and fiber (`goalsCard`) | Always | Shows 0 of goal, which is a real state with + buttons | none |
| Dose (`doseCard`) | Not stopped | Always has a next date | none |
| Keep it off (`keepCard`) | Off medicine or goal reached | No | none |

**Result:** Today already follows the rule. Its length comes from real content on a full demo day, not from empty cards. Audit #12 closes with **no app.js change** in 1.0.1.

## Guard for later
Any new Today card must state its "shows when" condition in its spec. A card that can only say "nothing yet" is not added. Design review renders Today on a first-day account (empty) and on a full day, at all four times of day (L50).
