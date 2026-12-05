# Doom Port for Scriptable on iOS

An unofficial port of the classic DOOM engine for the
[Scriptable](https://scriptable.app/) app on iPhone and iPad. It runs
[Chocolate Doom](https://www.chocolate-doom.org/) compiled to WebAssembly,
with on-screen handheld controls, and comes with
**[Freedoom: Phase 1](https://freedoom.github.io/)**: a complete, free game
of 36 levels with all-new art, sound and music. Everything runs offline,
inside a single Scriptable script.

![Graphite Signal skin, portrait and landscape](docs/preview.png)

> **Unofficial fan project.** This project is not affiliated with, endorsed by,
> or sponsored by id Software, ZeniMax Media, Bethesda Softworks or Microsoft.
> DOOM is a registered trademark of its owner, and the name is used here only to
> describe which engine the port runs. No commercial game data is included.

## What's included

| Part | What it is | License |
|---|---|---|
| Launcher + page (`src/`) | Scriptable launcher, touch controls, saves, options menu | GPL-2.0-or-later |
| Engine (`engine/doom.wasm`) | Chocolate Doom → cloudflare/doom-wasm → doom-wasm-pwa build | GPL-2.0 |
| Game data | Freedoom Phase 1 `freedoom1.wad` v0.13.0 (downloaded at build time) | BSD-3-Clause |
| Skin (`src/assets/skins/`) | "Graphite Signal", an original SVG skin built by `tools/make_skin.py` | CC0-1.0 |
| Libraries | fflate 0.8.2, Emscripten runtime, SDL2, SDL2_mixer, libogg/libvorbis | MIT, MIT/UIUC, zlib, zlib, BSD-3-Clause |

The full credits are in [NOTICE.md](NOTICE.md), and the license texts are in [third_party/licenses/](third_party/licenses/).

## Install

1. Install **Scriptable** from the App Store (free).
2. Download `doom-port-for-scriptable-ios.scriptable` from the
   [latest release](../../releases/latest). You can check the file against its `.sha256`.
3. In the Files app, tap the file and share it to Scriptable (or open it from the
   share sheet with **Scriptable**). It appears in Scriptable as **Doom Port for Scriptable (Freedoom)**.
4. Run it. On the first launch you choose the game data:
   **Play Freedoom**, or **Pick my own WAD file…** (see below).

The script is about 15 MB, because the game is inside it. Opening it in the Scriptable
editor is slow. Run it from the script list instead.

**Home Screen widget (optional):** add a Scriptable widget and pick this script.
The widget shows when you last saved, and tapping it starts the game. The game itself
always runs in the app.

## Play the original DOOM with your own copy

Freedoom is bundled because it's free to share. If you **own** DOOM, The
Ultimate DOOM or DOOM II, you can play it with this port by supplying the game
file (the *IWAD*) from your own purchase. This project never includes, links to or
helps find commercial game files. Buy the game from an official store:

- Steam: [DOOM + DOOM II](https://store.steampowered.com/app/2280/) · [DOOM II](https://store.steampowered.com/app/2300/)
- GOG: [DOOM + DOOM II](https://www.gog.com/en/game/doom_doom_ii)

You need the classic DOS-format IWAD, such as `DOOM.WAD` (The Ultimate DOOM) or
`DOOM2.WAD`. The 2024 *DOOM + DOOM II* release keeps the classic files in a separate
folder from its enhanced re-release files. If one file is rejected, try the other.

### Option A: load it at runtime (recommended)

1. Copy your `DOOM.WAD` or `DOOM2.WAD` to iCloud Drive or *On My iPhone*.
2. Run the script. On the first launch, choose **Pick my own WAD file…** and select it.
   To switch later, open **OPT → GAME DATA → CHOOSE GAME DATA ON NEXT LAUNCH**,
   close the game, and run the script again.
3. The file is copied to *Files › On My iPhone › Scriptable › DoomPocket/user.wad*
   and loaded from there on each launch. It never leaves your device. If it can't be
   used, the game tells you why and starts Freedoom instead.

### Option B: build a personal copy

```sh
python3 tools/build.py --wad /path/to/your/DOOM.WAD
# -> personal/doom-port-personal.scriptable  (git-ignored)
```

> ⚠️ **A personal build that contains a commercial WAD is for your own devices only.**
> Don't share it, upload it, attach it to a GitHub release or issue, or send it to
> anyone. The repository's `.gitignore` excludes `*.wad`, `personal/` and `release/`
> so these files don't get committed by accident.

DOOM II-format IWADs work, with a simpler options menu (warp lists `MAP01`–`MAP32`).
PWAD mods are not supported.

## Controls

**Pad layout** (default)

| Control | Action |
|---|---|
| D-pad (drag) | Move and turn. With **X STRAFE** on, left/right strafe |
| **A** | Fire. In menus: confirm |
| **B** | Use / open doors. In menus: back |
| **X** | Toggle strafe mode for the D-pad |
| **Y** | Toggle always-run |
| **L1 / L2**, **R1 / R2** | Strafe left / right |
| **WPN- / WPN+** | Previous / next weapon |
| **MENU** | Game menu (new game, save, load, sound) |
| **MAP** | Automap |
| **OPT** | Options: game menu, cheats, warp, music, game data |
| **KEYBOARD** | Switch to the keyboard layout |

**Keyboard layout:** a DOS-style keyboard with WASD/arrow keys, Ctrl (fire),
Space (use), Shift (run), Alt/Z (strafe), 1–7 (weapons), Tab (map), F2 (save),
F3 (load) and Esc (menu). **PAD** switches back.

Pressed buttons light up orange, toggles that are on (Strafe, Run) glow teal,
and the D-pad shows which direction is held. It works in portrait and landscape.
Tip: the ring/silent switch can mute the sound on some iOS versions.

## Saves

Use the in-game **Save Game** menu (six slots). The launcher keeps two
alternating copies in Scriptable's local Documents folder:

- `Documents/DoomPocket/save-a.json`
- `Documents/DoomPocket/save-b.json`

(In Files, look under *On My iPhone › Scriptable › DoomPocket*.) Saves are written
about once a second while you play, and again when you close the game. They are
**not** synced through iCloud. Copy the folder yourself to back them up. Saves are
tracked per WAD, so Freedoom saves and your own WAD's saves don't mix.

## Privacy and security

- Fully offline: the page's Content-Security-Policy blocks all network access
  (`default-src 'none'; connect-src 'none'`), and the launcher never makes web requests.
- No analytics, tracking, accounts or ads.
- Files the script touches: `Documents/DoomPocket/` (saves, `settings.json`, optional
  `user.wad`) and one temporary HTML file that it deletes on exit.

See [SECURITY.md](SECURITY.md).

## Building from source

Requirements: Python 3.8+. Only the build downloads anything: the official Freedoom
release from GitHub, which is checked against its pinned SHA-256.

```sh
python3 tools/build.py            # -> release/doom-port-for-scriptable-ios.scriptable (+ .sha256)
python3 tools/verify.py           # checks the engine pin, that the WAD is Freedoom only, the CSP, and that the skin is SVG
npm i && npm run smoke            # optional: boots it in headless Chrome, writes screenshots
node tools/launcher_harness.js release/doom-port-for-scriptable-ios.scriptable /tmp/h app 0   # launcher under a Scriptable mock
python3 tools/make_skin.py        # regenerate the SVG skin
python3 tools/derive_engine.py --check   # reproduce engine/doom.wasm from the upstream CI build
```

The `.scriptable` build is published as a **GitHub Release asset** with a SHA-256
checksum. It is not committed to the repository.

### How it fits together

```
src/launcher.js      Scriptable side: saves, game-data picker, WebView, widget
src/shell.html       page template (CSP, layout)          ┐
src/page/*           styles, controls, in-page controller  ├─ tools/build.py ─▶ .scriptable
src/assets/skins/*   SVG skin                               │   (page stored in a trailing
src/vendor/*         fflate, Emscripten glue                │    comment of the script)
engine/doom.wasm     engine binary (see engine/README.md)  ┘
```

## Credits

The original DOOM engine source code release is by **id Software**. The engine is
**Chocolate Doom** (Simon Howard and contributors), the WebAssembly port is by
**Cloudflare**, and the PWA build is by **Saketh-Chandra**. **Freedoom** is by the
Freedoom project contributors. fflate is by Arjun Barrett. Built with Emscripten,
SDL2 and SDL2_mixer. The full list is in [NOTICE.md](NOTICE.md).

## License

GPL-2.0-or-later for this project's code (see [LICENSE](LICENSE)). Bundled
components keep their own licenses (see NOTICE.md). The skin art is CC0-1.0.
