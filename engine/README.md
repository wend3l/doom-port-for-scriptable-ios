# Engine: provenance and source (GPL-2.0)

`engine/doom.wasm` is **Chocolate Doom**, compiled to WebAssembly by
[cloudflare/doom-wasm](https://github.com/cloudflare/doom-wasm), as built by the fork
[Saketh-Chandra/doom-wasm-pwa](https://github.com/Saketh-Chandra/doom-wasm-pwa).
All three are licensed under the GNU GPL v2 (see `../LICENSE` and
`../third_party/licenses/chocolate-doom-COPYING.md`).

| Item | Value |
|---|---|
| Upstream repo | https://github.com/Saketh-Chandra/doom-wasm-pwa |
| Source commit | `d4022a289e665becdd7c2fa3a1d79a5b257ace6b` (branch `multi_select_doom`, 2023-03-09) |
| Upstream CI artifact | `src/websockets-doom.wasm` at gh-pages commit `5b1e1fe7385b6f0b19d60dece6adbf88f6842e20` (sha256 `4a55e438…0f78`, 7,318,145 bytes) |
| Shipped binary | `engine/doom.wasm`, 2,322,868 bytes, sha256 `b17858402aba2903bc74dcbd931ecf73c0bcb0989654fc13be6536468b29d535` |
| Runtime glue | `src/vendor/websockets-doom.js`, byte-identical to the upstream artifact's `websockets-doom.js` |
| Source snapshot | `engine/source/doom-wasm-pwa-d4022a2.tar.gz` (`git archive` of the source commit) |
| Local changes | `engine/patches/0001-opl-detect-assume-opl3.patch` |

## How the shipped binary relates to the source

`tools/derive_engine.py` downloads the upstream CI artifact and reproduces
`engine/doom.wasm` **byte for byte**. It does two things:

1. drops the WebAssembly custom sections (function names, source map URL, DWARF debug info);
2. replaces the body of one function, `OPL_Detect()`, with `return OPL_INIT_OPL3;`.

Every other section (types, imports, functions, tables, memory, globals,
exports, elements, data) and all 2,856 other function bodies are identical
to the upstream build. The C-level equivalent of change 2 is in `patches/`.

## Build settings (from the source commit's `configure.ac` and CI workflow)

- Toolchain: emsdk `latest` as of 2023-03-09 (the CI ran `./emsdk install latest`; the exact version was not recorded)
- Flags: `-O3 -s ASYNCIFY -s USE_SDL=2 -s USE_SDL_MIXER=2 -s USE_SDL_NET=2 -s TOTAL_MEMORY=64MB -s ALLOW_MEMORY_GROWTH=0 -s FORCE_FILESYSTEM=1 -s SAFE_HEAP=1 -s STACK_OVERFLOW_CHECK=1 -s ASSERTIONS=0 -s EXIT_RUNTIME=1 -gsource-map`
- Build script: `scripts/build.sh` (`emconfigure ./configure --host=none-none-none && emmake make`)
- Emscripten ports pulled in: SDL2 2.24.2, SDL2_mixer (with Ogg Vorbis via libogg/libvorbis), SDL2_net

## Known limitations

- **Debug instrumentation.** The upstream build uses `SAFE_HEAP=1` and
  `STACK_OVERFLOW_CHECK=1`, which slow every memory access. A release
  build (`-O3`, `SAFE_HEAP=0`, `STACK_OVERFLOW_CHECK=0`) would be faster and smaller,
  **but** the page uses fixed addresses of engine globals (`engineOffsets` and
  `HOOK` in `src/page/app.js`) measured from this exact binary. Rebuilding
  means re-measuring those addresses, so it has not been done yet.
  `tools/build.py` refuses any other binary, and the page runs a sanity check after boot and
  turns off the cheat/save-naming features if the values look wrong.
- The unused WebSockets multiplayer code is still in the binary. The page's
  Content-Security-Policy (`connect-src 'none'`) blocks it.

## Rebuilding from source (for GPL purposes)

```sh
tar xzf engine/source/doom-wasm-pwa-d4022a2.tar.gz
cd doom-wasm-pwa-d4022a2
patch -p1 < ../engine/patches/0001-opl-detect-assume-opl3.patch
# install and activate an emsdk from early 2023 (3.1.3x), then:
./scripts/build.sh
```

A rebuild with a different toolchain will not be byte-identical and will
move the engine globals (see "Known limitations").
