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
Google's page is blocked here, so this is a search tool's summary of developers.google.com/identity/branding-guidelines, not the page itself:
- Custom buttons are allowed if they follow its size, text, color, font, padding and logo rules. The G must be the standard full-color gradient one, never recolored, stretched or outdated.
- NOT SETTLED: nothing found says in words that the G may be cut out of the downloaded button.
- NOT SETTLED: the summary says the G's size can't be changed and that it sits on white. Ours grows with the whole button (20 to 14 px text, the same ratio), and Google's own Dark file puts the G straight on the dark button.
- The web sign-in pages say a self-made button isn't supported with Google's web library. That matters only if the app uses that library.
Someone who can open the page should read the custom button part before the build.
