# Security

## Security model

- **No network.** The game page sets
  `default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; media-src blob: data:; form-action 'none'; base-uri 'none'`.
  Fetch, XHR, WebSocket, form posts and external scripts, images and frames are all blocked.
  The launcher uses no `Request`, Keychain, Pasteboard, Location or other sensitive Scriptable API.
- **Code in the binary that can't run.** The upstream engine contains WebSocket
  multiplayer code (`net_websockets.c`), and the Emscripten runtime contains `getUserMedia`/WebSocket
  helpers. The CSP (`connect-src 'none'`) blocks them, and the page never calls them.
- **Inline scripts only.** `'unsafe-inline'` is needed because Scriptable loads one
  self-contained local HTML file. Dynamic code: the page adds one inline `<script>`
  (the Emscripten glue shipped in the same file) after the engine is unpacked. There is no
  `eval` or `new Function` in the page code.
- **Saves are data, not code.** The save snapshot is injected as a JSON
  `<script type="application/json">` with `<` escaped. On load it is checked:
  only known keys, base64 only, at most 20 WAD groups and 1 MB per slot. The
  launcher caps save files at 7.5 MB.
- **User WADs** are checked (IWAD header, directory bounds, size ≤ 48 MB, playable maps)
  before the engine sees them. They are copied only into `Documents/DoomPocket/user.wad`.
- **Engine pin.** `tools/build.py` only accepts the engine binary with the pinned SHA-256
  (`engine/SHA256SUMS`). The page also checks an FNV-1a fingerprint and does a sanity
  read after boot before it pokes engine memory (cheats, save names).

## Debug build

The engine is the upstream build with `SAFE_HEAP=1` and `STACK_OVERFLOW_CHECK=1`
(see `engine/README.md`). These add memory checks: they're a performance cost,
not a security risk.

## Reporting

Please open a GitHub issue for non-sensitive problems. For anything sensitive,
use GitHub's private vulnerability reporting on this repository.
