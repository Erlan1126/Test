# Continue with Google, version 3 (Design, Dec 24 2026)
Goes in one commit ON TOP of 13b4fd1b, together with the Google ids. 13b4fd1b itself stays as it is.
Already in 13b4fd1b (app.css section 93): Google Sans Medium with only the letters it needs, open font license beside it.
## For Coding
1. Append google-3.css after section 93. It replaces the 19 px logo and the fixed gaps.
2. index.html: replace the whole symbol `i-google` with the one line in google-symbol.html. It holds google-g.png (120 px), Google's official G, for light and dark. Don't ship the older 54 px one or Google's SVG itself.
## Values at normal text (17 px)
| | iPhone | Android | Google's own button |
|---|---|---|---|
| G | 24.3 px | 24.3 px | 20 beside 14 px text |
| gap G to words | 14.6 px | 12.1 px | 12 and 10 |
Apple's button: same logo size, text, color and height. Its label moves about 4 px so both labels start on the same line.
At large text everything grows together and stays on one line. Before, the label broke in two at large text.
## Checked in the app from 13b4fd1b
Sign up and Log in, light and dark, iPhone and Android, widths 393, 375 and 320, plus text at 150% on 393, 360 and 320. No button got taller at normal text and nothing below moved: Create account stays at the same place on the small iPhone (552 to 596 of 667).
Not checked: a real phone, Safari's engine, the largest accessibility sizes above 150%.
Even scaling is our reading of Google's page, not a sentence on it (see google-sdk-logo/README.md).
## The official G (Dec 24, 9 PM ET)
Drawn from Google's own file (iOS/SVG/Light, Show text=No, Shape=Pill) with only the button shape around it removed: same outline, colors and 20 by 20 square. Light and Dark hold the same G, pixel for pixel. Against Google's 4x PNG the average difference is about 1 of 255, at the edges. All 24 picture runs were done again with it (official-g.png); now-new.png, all-screens.png and large-text.png still show the older 54 px G.
### Google's rules
Platform opened developers.google.com/identity/branding-guidelines on Dec 24, 9 PM ET (the page is blocked for Design). What it says, by Platform's reading:
- The G from the download may be used in our own button: yes.
- The button may be scaled if its proportions stay and the logo isn't stretched. Two other lines speak of a fixed logo size and padding. Ours keeps Google's ratio (17 to 24.3, theirs 14 to 20); that this keeps to them is our reading, not a sentence on the page.
- The page contradicts itself on a white background for the G. The dark button is fine if its colors are Google's.
- Colors compared, in the code and in the pictures, iPhone and Android, all the same as Google's: light fill #FFFFFF, 1 px inside line #747775, text #1F1F1F; dark fill #131314, line #8E918F, text #E3E3E3. Font Google Sans Medium.
- About as prominent as Apple's: same width, height and text size.
- Platform found no trace of Google's web sign-in library in the app or server code. Coding confirms it for the final build.
