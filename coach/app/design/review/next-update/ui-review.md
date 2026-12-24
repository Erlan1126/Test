# Is the UI great? Design's part (Dec 24 2026)

**Short answer: not all of it yet.** The heart of the app is great: Today's first screen, logging, reminders, sharing. The first minutes are not: the account screens and the Pro page look like a plainer app. Those are also the screens where people decide to stay or pay.

Commit 6117f57, iPhone size 393 x 852, light and dark, at rest and scrolled. 41 pop-ups per mode, the four tabs, welcome, account, setup and the Pro page. I judged the pictures as if someone else had made them. I designed much of this, so weigh that.

**Compared with** App Store pictures of Oura 7.36.0, Apple Health 3.0, Apple Fitness 8.6, Apple Weather 2.8 and Things 3.26. These are store pictures, so they show those apps at their best. What they do that we don't yet: one card shape and spacing everywhere, one big thing per screen, and your own data near the top.

## The problems, by how soon a person notices

| # | When | Where | What they see | Fix | Size | Kind |
|---|---|---|---|---|---|---|
| 1 | First minute | Create account, Log in | Flat beige or black between a beautiful Welcome and the sky setup. Looks like another app. | Same sky as setup, glass fields. Drawn. | Small | Look change |
| 2 | First minute | Pro page after the first meal | A plain white or dark sheet with a row of nearly empty boxes. The page that asks for money has the least of our look. | Sunrise at the top, glass cards, one light row for the week. Prices and trial words unchanged. Drawn. | Medium | Look change |
| 3 | First minute | Today, after the first meal | "Where did you hear about us" and "Meet your AI coach" push your own meals 1.4 screens down. | Both go below Quick add. Meals starts at 734 instead of 1191. Greeting, sky and ring untouched. Drawn. | Small | Look change |
| 4 | First minute | Setup steps | The horizon runs right under the title, the sun jumps on every step, and the lower half is empty. | Hold the sun and horizon still across steps. | Medium | Look change |
| 5 | First minute | Welcome, dark | A stray smudge of light behind the headline. | Keep the light off the text. | Small | Clear fault |
| 6 | First minute | AI permission, AI and privacy | Solid sheets; the others are glass. | Same glass, answer buttons still always visible. | Small | Look change |
| 7 | First week | Four pop-ups | Things touch: the steady range boxes and "Save range"; the photo and "Delete photo"; "How this works" and the text above; Smaller / About that / Bigger and the numbers. | 12 to 16 px between them. | Small | Clear fault |
| 8 | First week | Strength, dark | "Remove" is a cramped red box; in light it is plain text. | Plain text in both. | Small | Clear fault |
| 9 | First week | Several | Lonely words: "Dec / 29.", "7 weigh- / ins", "6- / digit", "to eat". | Keep the pairs together. | Small | Clear fault |
| 10 | First week | Quick add, lists | Solid white tiles on glass in light; greenish tiles beside warm brown in dark. | One tile colour made from the card's glass. | Small | Look change |
| 11 | First week | Progress | About 5.5 screens long. Protein is told three times and the Monday note is also on Today. | One protein card; the note in one place. | Medium | Look change |
| 12 | First week | Pop-ups | Some close with an X on top, some with Cancel below. Long ones without an X let text run under the top edge. | One rule: X on top, always there. | Medium | Look change |
| 13 | First week | Coach, first open | A small note sits tight under the intro, in three text sizes. | More room, two sizes. | Small | Clear fault |
| 14 | Rarely | Barcode warning, survey, chips, chevrons, disabled buttons | Odd indent; last box about 6 px from the button; uneven chip gaps; very pale arrows; muddy grey buttons. | Tidy up in one pass. | Small | Clear fault |

The bottom menu and Coach's box (rows 35 and 36) are already drawn in ../glass-bar/ and are not repeated here.

## Every screen

| Screen | Verdict | Why |
|---|---|---|
| Welcome | Fine | Lovely in light; the dark smudge spoils it (5). |
| Create account, Log in | Not good enough | None of our look (1). |
| Reset password, code | Fine | Clear, but plain like the page behind. |
| Setup: medicine, weight, protein, reminders | Fine | Clear and calm; the horizon and sun move about (4). |
| Pro page | Not good enough | Clear prices, but plain (2). |
| Today, first screen | Great | One big number, one mood, nothing extra. |
| Today, scrolled, early days | Not good enough | Your meals come after our questions (3). |
| Log a meal | Great | Every way to log, one glance. |
| Search foods, describe a meal, amount, edit meal | Fine | Easy to use; plain fields and tiles. |
| Photo result | Fine | Good numbers; chips touch the card (7). |
| Barcode result, not found | Fine | Helpful; warning row is off (14). |
| Log your shot | Great | Clear choices, calm. |
| Weigh-in | Fine | Does its job. |
| Strength, guided session, done | Fine | Clear; "Remove" and chip gaps (8, 14). |
| Meal ideas | Fine | Useful, reads as a long list. |
| Milestone | Great | Short and warm. |
| Keep it off, plan, steady range | Fine | Good content; the range boxes touch (7). |
| Three-day survey | Fine | Long; last box is tight (14). |
| Coach | Fine | Good bubble; cramped start (13). |
| Progress | Fine | Good charts, too long (11). |
| Progress photos, before and now | Fine | Delete touches the photo (7). |
| How levels work | Fine | Clear, plain. |
| Doctor summary | Great | Looks like something you would hand over. |
| Share my week | Great | The best-looking thing we make. |
| You | Great | Tidy, everything findable. |
| Edit plan, dose schedule, how protein is picked | Fine | Clear; close buttons differ (12). |
| Food preferences, Monday notes, Apple Health, Account, Help | Fine | Clear, nothing special. |
| Reminders | Great | Each one says when and why. |
| AI permission, AI and privacy | Fine | Honest words; solid sheets (6). |

## Top three, drawn
- top-1-account.png, top-2-pro.png, top-3-today-light.png, top-3-today-dark.png
- Drawing code, not app code: top-three-drawing.css and top-three-drawing.spec.ts.txt (it also shows the small scene.js and app.js changes).
- Pro page notes. It was solid on purpose, so the fixed button could hide the text under it; the drawing keeps that part solid. The coloured dot replaces the tiny "Note", "Shot" and "Gentle" words in the week row; the lines under it say the same for the days they list. The two dates no longer split. The preview here is from someone with no shot logged; one with a shot was not drawn.

## Not checked
- A real iPhone or Safari's engine. These are test browser pictures.
- Small and large iPhones, big text, Android.
- Other times of day: the sky was the late afternoon one.
- Reading contrast on the three drawings was judged by eye, not measured. Coding should measure it if they are picked.
- Tapped, typing, empty, loading, error, offline and Samsung states are QA's part.
- Movement: only still pictures.
