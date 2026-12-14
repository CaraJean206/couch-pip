# Changelog

All versions of Couch PiP, newest first. Every version was tested on a Steam
Machine before the next one was made.

## 0.10.0: Who's watching? Easy sign-in for the whole family

- Signing in now opens **Who's watching?**. Everyone who has signed in once
  stays on it, and switching to them is one tap with no password.
- Jellyfin's own user list shows up, so nobody types a user name. (Jellyfin
  hides new users from this list by default: untick **Hide this user from
  login screens** for each person in the Jellyfin dashboard.)
- **Sign in with your phone…** shows a QR code. The phone opens a small
  sign-in page served by the Steam Machine on the home network, where the
  password is typed on the phone's keyboard. The page closes after a sign-in,
  after 10 minutes or after 10 wrong passwords.
- The same screen shows a **Quick Connect** code for anyone already signed in
  to a Jellyfin app, or says that Quick Connect is switched off on the server.
- **Sign out** is now **Switch person…**: it keeps the person on the list.
  **Remove someone…** takes them off and tells Jellyfin to forget the key.
- Whoever was signed in before this update is added to the list automatically.

## 0.9.4: Jellyfin play reporting you can see

- The Jellyfin now-playing card shows **Told Jellyfin:** with the server's last
  answer to what's playing, in red if the server refused it.
- Reports no longer ask the browser to send them in the background, except the
  last one when the picture closes (browsers limit those).
- A video that ends is reported as stopped once, not twice.

## 0.9.3: Jellyfin volume and boost

- The volume buttons (in the picture's controls and the remote's L2 / R2) now
  work on Jellyfin movies and shows.
- The Jellyfin section's now-playing card has its own volume buttons and shows
  the level.
- Volume can go past 100%, up to 300%, for quiet movies (Jellyfin's stereo
  mixes of 5.1 sound are often low). Peaks are caught so loud scenes don't
  crackle. The level is remembered between plays.

## 0.9.2: The picture shows over games again

- Fixed the picture only showing while the Quick Access Menu was open (the
  sound played, but the game covered the video). Newer Steam builds hide the
  part of Steam that Couch PiP used to keep its layer over the game, so it now
  asks Steam's main window directly, and only falls back to the old way on
  older Steam builds.
- **Diagnostics** shows an **Over games** line saying which way was used.

## 0.9.1: Music visualizer and music player removed

- Removed the **Music visualizer** and the **Music player** strip. The music
  player hid the website on purpose, which made the picture look like it had
  disappeared while the sound kept playing.
- Music is no longer in Couch PiP's Jellyfin section (or its search); use
  Couch Tunes for music. Movies, TV shows and Watch together stay.

## 0.9.0: Updates from Forgejo

- Updates now come from a Forgejo server instead of GitHub. The new
  **Updates** section shows the version, an **Update** button when one is
  ready, **Check for updates**, **Update automatically** and
  **Forgejo server…** (address and owner, shared with the other plugins).
- With **Update automatically** on, Decky's install prompt opens by itself
  when a new version is found, but never while a game is running.

## 0.8.0: Watch together

- **Watch together…** in the Jellyfin section uses Jellyfin's SyncPlay: start
  a group (or join one), and everyone in it watches the same movie, episode or
  song at the same moment.
- Anyone in the group can pause, play, skip ahead or back, or pick something
  new, and it happens for everyone. The Quick Access Menu's playback buttons
  and **Pick a movie / show for everyone…** both go through the group.
- Friends join from their own Jellyfin app or website (SyncPlay, the
  two-people icon) with their own Jellyfin account. Players stay in step: small
  drifts are evened out by speeding up or slowing down a touch, big ones by
  jumping.
- The panel shows who's in the group and when someone joins or leaves.

## 0.7.0: Jellyfin built in

- New **Jellyfin** section in the panel. **Set up Jellyfin…** asks for your
  server address, user name and password once (the password isn't saved).
- **Music…**: recently added albums, albums, artists, playlists, search, and
  **Shuffle all music**. Picking a song plays it and the rest of its album or
  playlist in the slim music player, without showing the Jellyfin website.
- **Movies…** and **TV shows…**: continue watching, recently added, next up,
  all movies and shows (show, season, episode), and search. They play as normal
  video in the picture. Episodes continue with the rest of the season.
- **Resume or start over** for anything you stopped partway, and Jellyfin is
  told what you play, so Continue watching, Next up and watched marks stay right
  on your other devices.
- **Now playing** in the panel: song or episode, time, previous, play/pause,
  next and stop.
- Files Steam's browser can't play as they are are converted by your server and
  played through the bundled hls.js.

## 0.6.0: Music player

- **Music player** (replaces "Visualizer only"): hides the website and shows a
  slim see-through Catppuccin player along the bottom of the picture: album
  art, song, artist and album, a progress line, the moving bars and a
  play/pause button. It grows and shrinks with the picture.
- The Quick Access Menu's play/pause, skip and volume buttons now also work
  for music (Jellyfin plays songs in an audio element, not a video).

## 0.5.0: Music visualizer

- New **Music visualizer** section: spectrum bars in Catppuccin colors move
  with whatever the page plays, for example a Jellyfin music library or
  YouTube. A **Visualizer height** slider sets how tall they are.
- **Visualizer only** hides the website and its background, so just the bars
  and the song title float over your game. Turn it off to use the remote.
  (Became the Music player in 0.6.0.)
- Only sound from the site itself is used (Jellyfin's own web player, YouTube);
  media streamed from another address is left alone, so it never goes quiet.
- Not available in Safe mode, which doesn't change pages.

## 0.4.11: Controller no longer gets stuck in the picture

- After using the remote to click in a page (for example to start a video),
  Steam kept sending the controller to the picture. Steam's menus and other
  plugins stopped responding, and B couldn't back out. The picture now hands
  the controller back to Steam whenever the remote isn't open.
- Each release is also saved as `releases/couch-pip-<version>.zip`.

## 0.4.10: Volume stays where you set it

- The volume kept jumping back to 90%. Couch PiP set the volume on the video
  itself, and sites like YouTube re-apply their own saved volume whenever
  something changes (next video, ads, audio device changes). Now YouTube is
  told the new volume directly, Couch PiP remembers your level (also across
  restarts) and puts it back if the site changes it on its own. Changing it
  with the site's own volume slider still works and becomes the new level.

## 0.4.9: YouTube only, sign-in and paid-service notes

- The built-in list is now just YouTube. Plex, Twitch, Philo, Paramount+ and
  HBO Max were removed; any site can still be saved with **+ Add a site…**.
- README: new **Please read: sign-ins and paid services** section (third-party
  sign-in pop-ups can crash Steam in Game Mode; paid services may not play on
  SteamOS) and a **Diagnostics** section explaining every diagnostic tool.

## 0.4.8: Streaming list and DRM check

- New built-in list: YouTube, Twitch, Philo, Paramount+ (Showtime is part of
  Paramount+ now), HBO Max and Plex. Paid services are marked "may not play
  on SteamOS": they use copy protection (DRM) and don't officially support
  Linux.
- Diagnostics: **Check video protection (DRM)** shows whether Steam's browser
  can play copy-protected video at all.
- Peacock isn't listed: it blocks Linux.

## 0.4.7: Dark mode, transparency, Google sign-in fix

- **Google sign-in with two-step verification no longer gets stuck.** Google's
  "use your phone or security key" pop-up belongs to the browser, so the remote
  couldn't reach it. On Google's sign-in page, passkeys are now reported as
  unavailable, so Google offers its other sign-in methods. Two-step
  verification still applies. Contributed by
  [JKutac](https://github.com/JKutac) in pull request #1. Thank you!
- **Dark mode** (new **Look** section, on by default): sites that have a dark
  theme use it. **Force dark on every site** also darkens sites without one.
- **Transparency** slider: let your game show through the picture (0–70%).
- **Close picture** moved up, right under the playback buttons, so it's easier
  to find.
- Diagnostics: **Browser view functions** lists what Steam's browser view
  supports.
- Checked again at the Steam Deck's screen size (1280×800), plus 1440p and 4K.

## 0.4.6: Picture stays put when the menu closes

- While the Quick Access Menu was open, every position was squeezed into the
  space left of the menu, so the picture jumped right when the menu closed.
  Now the picture stays exactly where it will end up, and only slides aside
  (just far enough) if it would be under the menu.

## 0.4.5: Picture reaches the bottom of the screen

- The picture couldn't go lower than about the middle of the TV. The plugin
  kept the bottom 45% of the screen clear for Steam's on-screen keyboard
  whenever the keyboard was loaded, and on the Steam Machine it's loaded all the
  time, even when hidden. The picture is already hidden whenever you type, so
  that space is no longer reserved.

## 0.4.4: Position sliders cover the whole screen

- The left/right and up/down sliders now go from one edge of the screen to the
  other (0% = left or top, 100% = right or bottom). Before, they only nudged
  the picture a little way from the chosen grid spot, so it couldn't reach the
  bottom or the far side.
- Picking a grid spot moves the sliders to match. Checked at 1080p, 1440p and
  4K, including 4K with Steam's interface scaled up.

## 0.4.3

- Build fix: the bundled file no longer contains paths from the build machine,
  so anyone's rebuild matches the published file byte for byte (checked by the
  **Verify build** action).

## 0.4.2: Security hardening

- Only `http` and `https` addresses can be opened (no local files or other
  schemes), including in saved settings and bookmarks.
- The remote never connects to Steam's own pages (store, community, chat),
  which hold your Steam login.
- Updates are only accepted from this repository, pinned to an exact commit,
  with a SHA-256 fingerprint.
- Trackpad reading closes any receiver connection that isn't sending
  controller data within 3 seconds.
- The plugin log records only the site name, not full addresses.
- Size limits on data read from Steam's local DevTools port.
- Reproducible build with pinned tool versions, checked by a **Verify build**
  GitHub Action. New [SECURITY.md](SECURITY.md).

## 0.4.1: Cleanup and documentation

- New README, this changelog, and a [how it was made](docs/how-it-was-made.md)
  write-up.
- Licensing: the LICENSE file now names the original author and this project
  while keeping the original notices. Added `THIRD_PARTY_NOTICES.md` (also
  included in the plugin download).
- Replaced the original project's screenshots with a new banner image.
- Removed unused editor scripts from the original template.
- The remote's live input line now only shows when diagnostics are on.

## 0.4.0: Trackpads work on the Steam Controller (2026)

- Steam on the Steam Machine doesn't pass trackpad movement to plugins. While
  the remote is open, the plugin now reads the trackpads straight from the
  controller, using the report format documented in SDL.
- Right trackpad moves the cursor, left trackpad scrolls, right stick moves the
  cursor. No admin (root) permission needed.

## 0.3.7

- Switch on Steam's "analog input" messages while the remote is open. (Steam
  still didn't send trackpad data this way, which led to 0.4.0.)

## 0.3.6

- Fixed the trackpad cursor and clicks on YouTube. YouTube blocks scripts from
  inserting raw HTML, and the cursor was drawn that way.
- Diagnostics: list Steam's controller functions and the controller devices
  the system sees.

## 0.3.5

- Look for Steam's controller functions in more places, since newer Steam
  builds don't put them where plugins usually look.
- Also listen to Steam's analog input channel for trackpads and sticks.

## 0.3.4

- The remote's button guide no longer runs off the bottom of a TV. The
  browser view is now sized to end just above the guide.

## 0.3.3

- Listen for the trackpads in every way Steam might send them, and show a
  live line of what arrives, to find out why they didn't respond.

## 0.3.2: Fixed the blank picture

- Filling the window right as a video started left Steam's view blank. Auto
  fill now waits for about 3 seconds of steady playback.
- When the picture changes size, the fill is redone so it draws correctly.

## 0.3.1

- Kept a nearly invisible layer over a filled video so the browser keeps
  drawing it.
- Diagnostics: **Snapshot page** (what the browser is drawing) and **Safe
  mode** (no changes to web pages).
- Fill / full page button in the Quick Access Menu.

## 0.3.0: Fine tuning and self-update

- Fixed the filled player landing off-screen on some sites, which looked like
  a black picture. If a site can't be filled, the page is left as it was.
- Size slider from 10% to 80% of the screen, plus left/right and up/down
  fine-tune sliders.
- Self-update: checks GitHub for new versions, shows a notification and an
  **Update** button that uses Decky's install prompt.
- Diagnostics: **Check video fill**.

## 0.2.0: Positions, fill window, trackpads

- 3×3 position grid: corners, middle of each side, top, bottom and center.
- No scrollbars on web pages. When a video plays, the player fills the
  picture; the sites' own fullscreen buttons do the same.
- First version of trackpad support in the remote.

## 0.1.0: First Couch PiP version

Forked from Picture in Picture 1.0.0 by Ross Squires.

- Sized from Steam's real screen size instead of the Steam Deck's, so it fits
  1080p, 1440p and 4K TVs. Four sizes and edge spacings.
- Controller remote: move a highlight with the D-pad, click with A, type with
  Y, plus play/pause, seek, volume and browser back.
- Playback buttons in the Quick Access Menu.
- Built-in site shortcuts and saved bookmarks for home servers.
- Diagnostics panel.

## Picture in Picture 1.0.0 (original project)

By Ross Squires, <https://github.com/rossimo/decky-pip>. Showed a website over
the game in one of eight positions, with size and margin sliders and an
expand mode. Couch PiP is built on this.
