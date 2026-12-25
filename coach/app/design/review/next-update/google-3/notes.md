# Continue with Google, version 3 (Design, Dec 24 2026)
Goes in one commit ON TOP of 13b4fd1b, together with the Google ids. 13b4fd1b itself stays as it is.
Already in 13b4fd1b (app.css section 93): Google Sans Medium with only the letters it needs, open font license beside it.
## For Coding
1. Append google-3.css after section 93. It replaces the 19 px logo and the fixed gaps.
2. index.html: replace the symbol `i-google` with the gradient G from Google's official bundle (signin-assets.zip). NOT HERE YET: Platform saves it after Alejandro's yes. Do not ship the picture used in these drawings (54 px, from Google's iPhone sign-in code): it is too small for a 3x phone.
## Values at normal text (17 px)
| | iPhone | Android | Google's own button |
|---|---|---|---|
| G | 24.3 px | 24.3 px | 20 beside 14 px text |
| gap G to words | 14.6 px | 12.1 px | 12 and 10 |
Apple's button: same logo size, text, color and height. Its label moves about 4 px so both labels start on the same line.
At large text everything grows together and stays on one line. Before, the label broke in two at large text.
## Checked in the app from 13b4fd1b
Sign up and Log in, light and dark, iPhone and Android, widths 393, 375 and 320, plus text at 150% on 393, 360 and 320. No button got taller at normal text and nothing below moved: Create account stays at the same place on the small iPhone (552 to 596 of 667).
Not checked: a real phone, Safari's engine, the largest accessibility sizes above 150%, the official bundle's G.
Even scaling is our reading of Google's page, not a sentence on it (see google-sdk-logo/README.md).
