#!/bin/bash
# Render the scene SVGs to PNG with headless Chromium, cropped to 1600x900.
S=$1
cd $S && node --experimental-strip-types --no-warnings render.mjs $S || exit 1
for f in 20 80; do
  timeout 60 ~/.cache/ms-playwright/chromium-1140/chrome-linux/chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-prefers-reduced-motion --window-size=1600,1100 --screenshot=$S/raw-$f.png file://$S/still-$f.html >/dev/null 2>&1
  python3 -c "from PIL import Image; Image.open('$S/raw-$f.png').crop((0,0,1600,900)).save('$S/night-scene-$f.png')"
done
