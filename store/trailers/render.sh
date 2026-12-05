#!/bin/bash
# Renders all six trailers into out/. Set CHROME to a Chrome/Chromium binary if Remotion can't download its own.
cd "$(dirname "$0")"
for c in skyrise-vertical skyrise-wide buildaroo-vertical buildaroo-wide lumen-rush-vertical lumen-rush-wide; do
  npx remotion render src/index.ts $c out/$c.mp4 ${CHROME:+--browser-executable=$CHROME} --codec=h264 --crf=20
done
