# Notices and credits

Doom Port for Scriptable is an **unofficial** fan project. It is not affiliated
with, endorsed by, or sponsored by id Software, ZeniMax Media, Bethesda Softworks
or Microsoft. "DOOM" is a trademark of its owner and is used only to describe
the engine. **No commercial game data, artwork, logos or music are included.**

## This project

- Launcher, page and tools: Copyright © 2026 the Doom Port for Scriptable contributors.
  Licensed under the GNU General Public License, version 2 or (at your option) any
  later version. Full text: [LICENSE](LICENSE).
- "Graphite Signal" skin (`src/assets/skins/*.svg`): original SVG art produced by
  `tools/make_skin.py`, dedicated to the public domain under CC0-1.0. See
  [ART-LICENSE.md](src/assets/skins/ART-LICENSE.md).

## Engine (in `engine/doom.wasm` and `src/vendor/websockets-doom.js`)

| Component | Copyright / authors | License | Text |
|---|---|---|---|
| DOOM source code release (1997, GPL re-release 1999) | id Software | GPL-2.0-or-later | `LICENSE` |
| Chocolate Doom | Simon Howard, James Haley, Samuel Villarreal, Fabian Greffrath, Jonathan Dowland, Alexey Khokholov and contributors | GPL-2.0-or-later | `third_party/licenses/chocolate-doom-COPYING.md` |
| doom-wasm (WebAssembly + WebSockets port, incl. `net_websockets.c`) | Cloudflare, Inc. | GPL-2.0 | same |
| doom-wasm-pwa (build used here, commit `d4022a2`) | Saketh-Chandra | GPL-2.0 | same |
| Emscripten runtime and libc | Emscripten authors | MIT / University of Illinois NCSA | `third_party/licenses/emscripten-MIT-UIUC.txt` |
| SDL2 2.24.2 (Emscripten port) | Sam Lantinga and contributors | zlib | `third_party/licenses/SDL2-zlib.txt` |
| SDL2_mixer (Emscripten port) | Sam Lantinga and contributors | zlib | `third_party/licenses/SDL_mixer-zlib.txt` |
| SDL2_net (Emscripten port) | Sam Lantinga and contributors | zlib | (same terms as SDL2) |
| libogg / libvorbis (Ogg Vorbis music support used by SDL2_mixer) | Xiph.Org Foundation | BSD-3-Clause | `third_party/licenses/libogg-BSD-3-Clause.txt`, `libvorbis-BSD-3-Clause.txt` |

The corresponding source for the engine binary is in
`engine/source/doom-wasm-pwa-d4022a2.tar.gz`, plus the one local change in
`engine/patches/`. See [engine/README.md](engine/README.md) for how the binary
is reproduced byte for byte from the upstream build.

Codec note: the binary includes strings such as "FLAC support not available"
and "OPUS support not available", so those decoders were probably left out of
this build. The Ogg Vorbis decoder (libvorbis/libogg) appears to be present.
This has not been confirmed from the original build log.

## Page libraries (in `src/vendor/`)

| Component | Copyright | License | Text |
|---|---|---|---|
| fflate 0.8.2 (`fflate-0.8.2.umd.js`, unmodified) | © 2023 Arjun Barrett | MIT | `third_party/licenses/fflate-MIT.txt` |

## Game data

| Component | Copyright | License | Text |
|---|---|---|---|
| Freedoom: Phase 1 v0.13.0 (`freedoom1.wad`, sha256 `7323bcc1…703d`), downloaded unmodified from https://github.com/freedoom/freedoom/releases/tag/v0.13.0 at build time | © 2001–2024 Contributors to the Freedoom project | BSD-3-Clause | `third_party/licenses/freedoom-BSD-3-Clause.txt`, contributor lists in `freedoom-CREDITS.txt` and `freedoom-CREDITS-MUSIC.txt` |

As the Freedoom license requires: Redistributions in binary form must reproduce
the Freedoom copyright notice, list of conditions and disclaimer, which are in
the files above. The Freedoom project's name is not used to endorse this port.

## User-supplied game data

If you load your own IWAD (DOOM.WAD, DOOM2.WAD, …), that file stays under its
own license from your purchase. Builds made with `tools/build.py --wad` that
contain a commercial IWAD are for personal use only and must not be
redistributed.
