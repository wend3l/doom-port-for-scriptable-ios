#!/usr/bin/env python3
"""Reproduce engine/doom.wasm byte-for-byte from the upstream CI build.

Downloads src/websockets-doom.wasm from Saketh-Chandra/doom-wasm-pwa at
gh-pages commit 5b1e1fe (built by GitHub Actions from branch multi_select_doom,
commit d4022a2), strips custom sections and replaces the OPL_Detect body
(function 1097, wasm index 1357) with `return 2` (OPL_INIT_OPL3).
See engine/README.md and engine/patches/.

  python3 tools/derive_engine.py [--out engine/doom.wasm] [--check]
"""
import argparse, hashlib, sys, urllib.request

UPSTREAM = ("https://raw.githubusercontent.com/Saketh-Chandra/doom-wasm-pwa/"
            "5b1e1fe7385b6f0b19d60dece6adbf88f6842e20/src/websockets-doom.wasm")
UPSTREAM_SHA256 = "4a55e4381d374b9bf347116e8c6f52547bb990fd7fc28a5e21af354830f80f78"
EXPECTED = "b17858402aba2903bc74dcbd931ecf73c0bcb0989654fc13be6536468b29d535"
OPL_DETECT_DEFINED_INDEX = 1097
NEW_BODY = bytes.fromhex("0041020b")  # no locals; i32.const 2; end


def leb(b, i):
    r = s = 0
    while True:
        x = b[i]; i += 1; r |= (x & 0x7F) << s; s += 7
        if x < 0x80:
            return r, i


def enc(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        out.append(b | 0x80 if n else b)
        if not n:
            return bytes(out)


def derive(src):
    assert src[:8] == b"\0asm\1\0\0\0"
    out, i = bytearray(src[:8]), 8
    while i < len(src):
        sid = src[i]; n, j = leb(src, i + 1); body = src[j:j + n]; i = j + n
        if sid == 0:
            continue  # custom section
        if sid == 10:
            count, p = leb(body, 0); funcs = []
            for _ in range(count):
                s, q = leb(body, p); funcs.append(body[q:q + s]); p = q + s
            funcs[OPL_DETECT_DEFINED_INDEX] = NEW_BODY
            body = enc(count) + b"".join(enc(len(f)) + f for f in funcs)
        out += bytes([sid]) + enc(len(body)) + body
    return bytes(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="engine/doom.wasm")
    ap.add_argument("--check", action="store_true", help="only compare with the pinned hash")
    a = ap.parse_args()
    src = urllib.request.urlopen(UPSTREAM).read()
    hs = hashlib.sha256(src).hexdigest()
    print("upstream", len(src), "bytes sha256", hs, "OK" if hs == UPSTREAM_SHA256 else "UNEXPECTED")
    wasm = derive(src)
    h = hashlib.sha256(wasm).hexdigest()
    print("derived ", len(wasm), "bytes sha256", h, "OK" if h == EXPECTED else "MISMATCH")
    if h != EXPECTED:
        sys.exit(1)
    if not a.check:
        open(a.out, "wb").write(wasm)


if __name__ == "__main__":
    main()
