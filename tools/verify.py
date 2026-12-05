#!/usr/bin/env python3
"""Check a built .scriptable before publishing it.

  python3 tools/verify.py release/doom-port-for-scriptable-ios.scriptable

Checks: the JSON loads; the script is ASCII; the trailing page decodes to the
announced length; the embedded engine is the pinned build; the embedded game data
in a public build is exactly Freedoom Phase 1; the skin is SVG (no raster
images); and the CSP and disclaimer are present.
"""
import base64, hashlib, json, re, struct, sys, zlib

sys.path.insert(0, __file__.rsplit("/", 1)[0])
import build  # noqa: E402


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def unescape(s):
    return re.sub(r"~(0|1|u[0-9a-f]{4})",
                  lambda m: "~" if m.group(1) == "0" else "*/" if m.group(1) == "1" else chr(int(m.group(1)[1:], 16)), s)


def main(path):
    doc = json.load(open(path))
    for k in ("always_run_in_app", "icon", "name", "script", "share_sheet_inputs"):
        if k not in doc:
            fail("missing key " + k)
    script = doc["script"]
    if any(ord(c) > 0x7F for c in script):
        fail("script is not pure ASCII")
    b, e = script.index("/*DOOMPORT-PAYLOAD-BEGIN\n"), script.rindex("\nDOOMPORT-PAYLOAD-END*/")
    launcher, payload = script[:b], script[b + len("/*DOOMPORT-PAYLOAD-BEGIN\n"):e]
    if "*/" in payload:
        fail("payload would close its comment early")
    page = unescape(payload)
    # re-pair UTF-16 surrogates produced by chr() on each unit
    page = page.encode("utf-16-le", "surrogatepass").decode("utf-16-le")
    m = re.search(r'"pageLength":\s*(\d+)', launcher)
    if not m or int(m.group(1)) != len(page.encode("utf-16-le")) // 2:
        fail("pageLength mismatch")
    print("ok  JSON, ASCII script, payload length", m.group(1))
    personal = '"personal": true' in launcher

    eng = re.search(r'<script id="pocket-engine" type="text/plain">([A-Za-z0-9+/=]+)</script>', page)
    wasm = zlib.decompress(base64.b64decode(eng.group(1)))
    if hashlib.sha256(wasm).hexdigest() != build.ENGINE_SHA256:
        fail("engine is not the pinned build")
    print("ok  engine sha256", build.ENGINE_SHA256)

    wads = re.findall(r'<script id="pocket-(?:user-)?wad"[^>]*>([A-Za-z0-9+/=]+)</script>', page)
    if len(wads) != 1:
        fail("expected exactly one embedded WAD, found %d" % len(wads))
    wad = zlib.decompress(base64.b64decode(wads[0]))
    h = hashlib.sha256(wad).hexdigest()
    if personal:
        print("WARN personal build: embedded IWAD sha256", h, "- do not redistribute if commercial")
    elif h != build.FREEDOOM1_SHA256:
        fail("public build must embed Freedoom Phase 1 only (got sha256 %s)" % h)
    else:
        n, d = struct.unpack("<ii", wad[4:12])
        names = {wad[d + 16 * i + 8:d + 16 * i + 16].rstrip(b"\0").decode() for i in range(n)}
        assert "FREEDOOM" in names
        print("ok  WAD is freedoom1.wad", build.FREEDOOM_VERSION, "sha256", h)

    if re.search(r"data:image/(png|webp|jpe?g|gif)", page):
        fail("raster image found; only the generated SVG skin is allowed")
    print("ok  no raster images;", len(re.findall(r"data:image/svg\+xml", page)), "SVG skin images")
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', page).group(1)
    for need in ("default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"):
        if need not in csp:
            fail("CSP lacks " + need)
    print("ok  CSP:", csp)
    for needle in ("not affiliated with", "GPL"):
        if needle not in launcher and needle not in page:
            fail("missing notice: " + needle)
    print("PASS")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "release/doom-port-for-scriptable-ios.scriptable")
