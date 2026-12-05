# Changelog

## 0.2.1

Documentation and naming so it's clear this is a port for the Scriptable app on iOS.

- README title and opening line now say **Doom Port for Scriptable on iOS**.
- In Scriptable, the script is named **Doom Port for Scriptable (Freedoom)** (or **Doom Port for Scriptable (Personal)** for a personal build). The widget and in-app title use the same name.
- Changelog and a few comments rewritten in ordinary project-docs language.

## 0.2.0

First release of **Doom Port for Scriptable**, an unofficial Chocolate Doom (WebAssembly) port for the Scriptable app on iPhone and iPad, bundled with **Freedoom: Phase 1 0.13.0**.

### Game and controls

- Install as a single `.scriptable` file and play offline in the Scriptable app.
- Bundled **Freedoom: Phase 1 0.13.0** (BSD-3-Clause), downloaded from the Freedoom project's release with a pinned SHA-256.
- **Graphite Signal** handheld skin (CC0), an original SVG control overlay.
- **Bring your own IWAD:** a Scriptable DocumentPicker flow copies your `DOOM.WAD` or `DOOM2.WAD` to `Documents/DoomPocket/` and loads it at runtime. `tools/build.py --wad` makes personal builds. DOOM II-format IWADs are supported.
- In-game **OPT → GAME DATA** page.
- Visible pressed states, teal glow for toggles, D-pad direction lights, and larger touch areas for small buttons.
- The layout respects safe-area insets (Dynamic Island, home indicator).
- Neutral boot screen with a visible progress caption. Progress-based 25 s watchdog instead of a fixed timeout.
- Home Screen widget: opens the game when tapped and shows when you last saved.

### Build and packaging

- GPL-2.0 `LICENSE`, `NOTICE.md`, and the third-party license texts, including the fflate and Emscripten attributions.
- The engine binary comes from doom-wasm-pwa `d4022a2`, with a source snapshot, the local `OPL_Detect` patch, and `tools/derive_engine.py`, which reproduces the binary byte for byte.
- The game page is stored in a trailing comment of the script, so the widget doesn't build a 15 MB string.
- The WebView runs only when the script is running in the app (`config.runsInApp`).
- Saves: `takeWrite()` collects fresh saves first. Native calls race a timeout, and you get an alert if the final save can't be written. Saves are re-encoded only when a slot's size or mtime changes.
- Large strings are released after use. The WAD goes to MEMFS with `canOwn`.
- CSP includes `form-action 'none'; base-uri 'none'`.
- iOS 17+: the audio session is set to `playback`.
