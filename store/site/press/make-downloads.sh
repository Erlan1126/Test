#!/usr/bin/env bash
# Builds the press kit's big downloads from the store/ folder: one ZIP per game (logo, icon,
# store banner, full-size iPhone screenshots) and a full-size trailer per game. They stay out
# of git (see .gitignore); run this before uploading the site. Trailers are capped at 4.5 Mb/s
# so every file stays under Cloudflare Pages' 25 MB limit.
#   bash store/site/press/make-downloads.sh        (needs zip and ffmpeg)
set -euo pipefail
cd "$(dirname "$0")"
STORE=../..
for g in skyrise buildaroo lumen-rush; do
  tmp=$(mktemp -d); d="$tmp/$g-press-kit"; mkdir -p "$d/screenshots"
  cp "$STORE/$g/app-store-6.9/"*.png "$d/screenshots/"
  cp "$STORE/$g/play-icon-512.png" "$d/icon-512.png"
  cp "$STORE/$g/feature-graphic.png" "$d/banner-1024x500.png"
  for f in "$STORE/$g/"logo*.png; do cp "$f" "$d/"; done
  printf '%s press kit, Big Bruce Studios. Real gameplay captures. Free to use in coverage of the game.\nhttps://www.bigbrucestudios.com/press/\n' "$g" > "$d/README.txt"
  rm -f "$g-press-kit.zip"; (cd "$tmp" && zip -qr - "$g-press-kit") > "$g-press-kit.zip"; rm -rf "$tmp"
  src=$(ls "$STORE/$g/"*preview-886x1920.mp4 | head -1)
  ffmpeg -v error -y -i "$src" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 21 -maxrate 4500k -bufsize 9000k -preset slow -an -movflags +faststart "$g/trailer-886x1920.mp4"
  echo "$g: $(du -h "$g-press-kit.zip" | cut -f1) zip, $(du -h "$g/trailer-886x1920.mp4" | cut -f1) trailer"
done
