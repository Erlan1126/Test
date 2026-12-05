#!/bin/bash
# Copies the footage, logos and fonts this project uses into public/ and makes the music beds.
set -e
cd "$(dirname "$0")"; R=../..; mkdir -p public out
cp $R/store/skyrise/app-preview-886x1920.mp4 public/skyrise.mp4
cp $R/store/buildaroo/v2/preview-886x1920.mp4 public/buildaroo.mp4
cp $R/store/lumen-rush/app-preview-886x1920.mp4 public/lumen-rush.mp4
cp $R/store/skyrise/logo.png public/skyrise-logo.png
cp $R/store/buildaroo/logo.png public/buildaroo-logo.png
cp $R/store/lumen-rush/logo-light.png public/lumen-rush-logo.png
cp $R/public/fonts/bungee.woff2 $R/public/fonts/figtree.woff2 public/
# Lumen Rush's Inter lives on main (echo/fonts/inter-latin.woff2): copy it in as public/inter.woff2.
[ -f public/inter.woff2 ] || git -C $R show origin/main:echo/fonts/inter-latin.woff2 > public/inter.woff2
python3 tools/music.py 30
