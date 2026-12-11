#!/usr/bin/env bash
# Sets the GNOME wallpaper (light and dark) to the seasons scene now, from the
# single-screen files in ~/Pictures/wallpapers/seasonal/wqhd/.
# The user timer seasons-wallpaper.timer runs it every 30 minutes and at login.
# Turn it off: systemctl --user disable --now seasons-wallpaper.timer
set -euo pipefail

MOD="$(cd "$(dirname "$0")/.." && pwd)"
DIR="${SEASONS_WALLPAPERS:-$HOME/Pictures/wallpapers/seasonal/wqhd}"
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/seasons-wallpaper"

# systemd starts this without the login shell's PATH, where only the old
# system node (no npx) is: take nvm's default node when there is one.
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  export NVM_DIR="$HOME/.nvm"
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh" >/dev/null
fi
mkdir -p "$CACHE"

# Bundles the mod's calendar code (hooks/desktop.ts) again when a hooks file changed.
if [ ! -s "$CACHE/scene.mjs" ] || [ -n "$(find "$MOD/hooks" -name '*.ts*' ! -name '*.test.*' -newer "$CACHE/scene.mjs" -print -quit)" ]; then
  printf "export { desktopScene, wallpaperFile } from '%s/hooks/desktop'\nexport { cachePath, getWeather } from '%s/hooks/weather'\nexport { eventsPath } from '%s/hooks/events'\n" \
    "$MOD" "$MOD" "$MOD" > "$CACHE/entry.ts"
  if npx -y esbuild@0.24.0 "$CACHE/entry.ts" --bundle --platform=node --format=esm --jsx-factory=h --external:claude-code \
      --log-level=warning --outfile="$CACHE/scene.tmp.mjs"; then
    mv "$CACHE/scene.tmp.mjs" "$CACHE/scene.mjs"
  else
    echo "seasons wallpaper: bundling failed, using the last bundle" >&2
  fi
fi

file="$(node "$MOD/desktop/scene-now.mjs" "$CACHE/scene.mjs" "$DIR")"
uri="file://$file"
for key in picture-uri picture-uri-dark; do
  if [ "$(gsettings get org.gnome.desktop.background "$key")" != "'$uri'" ]; then
    gsettings set org.gnome.desktop.background "$key" "$uri"
  fi
done
echo "seasons wallpaper: $file"
