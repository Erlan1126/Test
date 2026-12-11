# 01 Onboarding: welcome, sign up, log in, setup

## Welcome (`welcome()`)

Layout `section.hero` (full height, content top, actions pinned to the bottom with `.cta`):

1. App mark, 56px (`design/app-icon.svg` inline as an `<svg class="mark">`, or the rendered PNG at 3x).
2. h1: **Keep the muscle. Keep the results.**
3. `p.muted` (17): "A calm meal coach for GLP-1 medicines. Protein, strength and your dose week, in one place."
4. `ul.features`, three rows, each `<li><svg class="i"><use href="icons.svg#i-NAME"/></svg><span>…</span></li>`:
   - `camera`: "Photograph a meal and see the protein in seconds"
   - `utensils`: "Easy protein for low-appetite days, in one tap"
   - `calendar`: "Your dose, weight and strength, tracked together"
5. `.cta`: primary `button.big` **Get started**; under it centered `button.link` **I already have an account**.
6. `.legal.center`: "Not medical advice. Follow your doctor's plan."

No mascot, no bullet leaves. SE: everything above the fold, `.cta` must not overlap the list (list rows wrap).

## Create account / Log in (`authForm`)

1. Back text button with chevron (00-shell).
2. h1 **Create your account** / **Welcome back**.
3. Sign up only, `p.muted`: "Your log is saved to your account, so it moves with you to a new phone."
4. Fields (labels above, 13/500 grey): First name, Email, Password. Password helper under the field, footnote grey: "At least 8 characters."
5. `.err` under fields (hidden when empty).
6. Primary `button.big` **Create account** / **Log in**. While submitting: disabled and the label becomes "Creating account…" / "Logging in…".
7. Sign up legal line: "By continuing you agree to the Terms and Privacy Policy." Links in accent.

## Setup (`setup(step)`) — four steps

Shared: `.steps` progress (4 segments, 4px, accent for done/current) at the top, then back link from step 2. No Sprout. Primary button pinned at the end of the form, `button.big`, label **Continue** (steps 1-2), **Use this goal** (3), **Turn on reminders** (4).

### Step 1: medicine
- h1 **Which medicine are you on?**
- muted: "Sately adjusts to it: a weekly shot or a daily pill, and when to eat."
- Medicine select; "Where are you with it?" `.seg` (Taking it / Tapering / Stopped).

### Step 2: weight
- h1 **Where are you now?**
- muted: "In pounds. Your goal weight sets your protein target."
- Two fields in `.row`: Current weight, Goal weight. Placeholders `212`, `170` (no "e.g.").
- Text button **Skip for now** under the primary.

### Step 3: protein goal
- h1 **Your protein goal**
- `.card.result`: numeral `.num` "110" with `small` "g a day"; under it footnote grey: "1.4 g per kg of your 170 lb goal, about 37 g a meal." Then a footnote grey paragraph: "On GLP-1 medicines up to a quarter of weight lost can be muscle. Protein and strength work help keep it." Then `button.link.small` **How this is calculated**.
- Field "Daily protein (grams)" prefilled. Helper: "Your doctor or dietitian may suggest a different number. Use theirs."

### Step 4: reminders
- h1 **Reminders, only when useful**
- `.card` with three `.toggle` rows: "Shot day reminder" (or "Daily pill reminder"), "Afternoon protein check", "Monday weigh-in". Each row's secondary text in footnote grey under the label: "9 AM", "4 PM", "8 AM".
- Primary **Turn on reminders**; text button **Not now**.

Transitions between steps: content fade only (screen fade token). Haptic `selectionChanged()` on Continue.
