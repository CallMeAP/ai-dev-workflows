# seasons

Year-round seasonal scenes above the prompt and behind the desktop chat, with the weather from
Grieskirchen. Commands: `/seasons on|off|next|list|weather|gallery|preview <scene> <weather>`.

## Desktop wallpaper (GNOME)

A user timer sets the GNOME wallpaper (`picture-uri` and `picture-uri-dark`) to the scene the
calendar picks now, every 30 minutes and at login. It uses the single-screen files in
`~/Pictures/wallpapers/seasonal/wqhd/`, not the panoramas. `/seasons next` and a pinned scene only
change the session, not the wallpaper.

- Script: `desktop/gnome-wallpaper.sh` (bundles `hooks/desktop.ts` into
  `~/.cache/seasons-wallpaper/` when a hooks file changed, then runs `desktop/scene-now.mjs`).
- Units: `~/.config/systemd/user/seasons-wallpaper.service` and `seasons-wallpaper.timer`.
- Run once now: `systemctl --user start seasons-wallpaper.service`
- Log: `journalctl --user -u seasons-wallpaper.service`

Turn it off:

```bash
systemctl --user disable --now seasons-wallpaper.timer
```

Then set your old wallpaper again, for example the one saved before the timer was installed:

```bash
gsettings set org.gnome.desktop.background picture-uri 'file:///usr/share/backgrounds/Fuwafuwa_nanbatto_san_by_amaral-light.png'
gsettings set org.gnome.desktop.background picture-uri-dark 'file:///usr/share/backgrounds/Fuwafuwa_nanbatto_san_by_amaral-dark.png'
```

Turn it on again: `systemctl --user enable --now seasons-wallpaper.timer`
