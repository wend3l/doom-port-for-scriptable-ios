#!/usr/bin/env python3
"""Assemble the Scriptable script (.scriptable) from src/, engine/ and an IWAD.

  python3 tools/build.py                    # public build with Freedoom Phase 1
  python3 tools/build.py --wad ~/DOOM.WAD   # PERSONAL build with an IWAD you own

The public build downloads Freedoom from the official GitHub release and checks
its SHA-256 before using it. Nothing else is downloaded.

A personal build embeds the IWAD you point it at. If that IWAD is commercial
(DOOM, The Ultimate DOOM, DOOM II, Final DOOM...), the resulting file contains
copyrighted game data: it is for your own devices only and must not be shared,
uploaded or attached to a release. Personal builds are written to personal/,
which is git-ignored.
"""
import argparse, base64, hashlib, io, json, os, struct, sys, urllib.request, zipfile, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = "0.2.1"
REPO_URL = "https://github.com/wend3l/doom-port-for-scriptable-ios"

ENGINE_SHA256 = "b17858402aba2903bc74dcbd931ecf73c0bcb0989654fc13be6536468b29d535"
FREEDOOM_VERSION = "0.13.0"
FREEDOOM_ZIP_URL = ("https://github.com/freedoom/freedoom/releases/download/"
                    f"v{FREEDOOM_VERSION}/freedoom-{FREEDOOM_VERSION}.zip")
FREEDOOM_ZIP_SHA256 = "3f9b264f3e3ce503b4fb7f6bdcb1f419d93c7b546f4df3e874dd878db9688f59"
FREEDOOM1_SHA256 = "7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d"
FREEDOOM_LABEL = "FREEDOOM: PHASE 1"
MAX_WAD = 48_000_000


def sha256(b):
    return hashlib.sha256(b).hexdigest()


def fnv1a32(b):
    h = 0x811C9DC5
    for x in b:
        h = ((h ^ x) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def read(rel, mode="r"):
    with open(os.path.join(ROOT, rel), mode) as f:
        return f.read()


def iwad_info(b):
    if len(b) < 12 or b[:4] != b"IWAD":
        raise SystemExit("error: not an IWAD (PWAD mods are not supported)")
    if len(b) > MAX_WAD:
        raise SystemExit("error: IWAD larger than 48 MB")
    n, d = struct.unpack("<ii", b[4:12])
    names = {b[d + 16 * i + 8:d + 16 * i + 16].rstrip(b"\0").decode("latin-1").upper() for i in range(n)}
    if "PLAYPAL" not in names or ("E1M1" not in names and "MAP01" not in names):
        raise SystemExit("error: IWAD has no playable DOOM-format maps")
    return names


def freedoom_wad(cache_dir):
    os.makedirs(cache_dir, exist_ok=True)
    zpath = os.path.join(cache_dir, f"freedoom-{FREEDOOM_VERSION}.zip")
    if not os.path.exists(zpath):
        print("downloading", FREEDOOM_ZIP_URL)
        with urllib.request.urlopen(FREEDOOM_ZIP_URL) as r:
            data = r.read()
        with open(zpath, "wb") as f:
            f.write(data)
    data = open(zpath, "rb").read()
    if sha256(data) != FREEDOOM_ZIP_SHA256:
        raise SystemExit(f"error: {zpath} has the wrong SHA-256; delete it and retry")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        wad = z.read(f"freedoom-{FREEDOOM_VERSION}/freedoom1.wad")
    if sha256(wad) != FREEDOOM1_SHA256:
        raise SystemExit("error: freedoom1.wad has the wrong SHA-256")
    names = iwad_info(wad)
    assert "FREEDOOM" in names
    return wad


def b64(b):
    return base64.b64encode(b).decode("ascii")


def data_uri_svg(path):
    return "data:image/svg+xml;base64," + b64(read(path, "rb"))


def escape_payload(s):
    """Reversible ASCII-only escaping that can live inside a /* */ comment."""
    s = s.replace("~", "~0").replace("*/", "~1")
    out = []
    for ch in s:
        o = ord(ch)
        if o < 0x80:
            out.append(ch)
        else:
            for unit in struct.unpack("<%dH" % (len(ch.encode("utf-16-le")) // 2), ch.encode("utf-16-le")):
                out.append("~u%04x" % unit)
    return "".join(out)


def js_length(s):
    return len(s.encode("utf-16-le")) // 2


def fill(template, values):
    for k, v in values.items():
        token = "{{" + k + "}}"
        if token not in template:
            raise SystemExit(f"error: placeholder {token} not found")
        template = template.replace(token, v)
    return template


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--wad", help="build a PERSONAL copy with an IWAD you own (never redistribute it)")
    ap.add_argument("--label", help="label shown on the boot screen for --wad builds")
    ap.add_argument("--out", help="output .scriptable path")
    ap.add_argument("--cache", default=os.path.join(ROOT, "downloads"), help="download cache for Freedoom")
    a = ap.parse_args()

    wasm = read("engine/doom.wasm", "rb")
    if sha256(wasm) != ENGINE_SHA256:
        raise SystemExit("error: engine/doom.wasm does not match the pinned build; "
                         "engineOffsets in src/page/app.js only fit that exact binary")

    personal = bool(a.wad)
    if personal:
        wad = open(os.path.expanduser(a.wad), "rb").read()
        names = iwad_info(wad)
        label = (a.label or ("YOUR WAD: " + os.path.basename(a.wad).upper()))[:40]
        wad_name = "your WAD"
        out = a.out or os.path.join(ROOT, "personal", "doom-port-personal.scriptable")
        edition = "PERSONAL BUILD"
    else:
        wad = freedoom_wad(a.cache)
        label = FREEDOOM_LABEL
        wad_name = "Freedoom"
        out = a.out or os.path.join(ROOT, "release", "doom-port-for-scriptable-ios.scriptable")
        edition = "Freedoom edition"

    frames = json.loads(read("src/assets/skins/frames.json"))
    style = read("src/page/style.css")
    body = fill(read("src/page/body.html"), {
        "SKIN_PAD_PORTRAIT": data_uri_svg("src/assets/skins/graphite-pad-portrait.svg"),
        "SKIN_PAD_LANDSCAPE": data_uri_svg("src/assets/skins/graphite-pad-landscape.svg"),
        "SKIN_KEYBOARD_PORTRAIT": data_uri_svg("src/assets/skins/graphite-keyboard-portrait.svg"),
        "SKIN_KEYBOARD_LANDSCAPE": data_uri_svg("src/assets/skins/graphite-keyboard-landscape.svg"),
        "WAD_LABEL": label,
    })
    layout = fill(read("src/page/layout.js"), {"FRAMES_JSON": json.dumps(frames, separators=(",", ":"))})
    build_info = {"version": VERSION, "engineSha256": ENGINE_SHA256, "engineFnv": fnv1a32(wasm),
                  "wad": label, "personal": personal}
    app = read("src/page/app.js").replace("/*{{BUILD_INFO}}*/{}", json.dumps(build_info), 1)
    page = fill(read("src/shell.html"), {
        "VERSION": VERSION,
        "STYLE": style,
        "BODY": body,
        "LAYOUT": layout,
        "WATCHDOG": read("src/page/watchdog.js"),
        "FFLATE": read("src/vendor/fflate-0.8.2.umd.js").strip(),
        "ENGINE_Z": b64(zlib.compress(wasm, 9)),
        "WAD_FORMAT": "zlib",
        "WAD_DATA": b64(zlib.compress(wad, 9)),
        "GLUE": read("src/vendor/websockets-doom.js"),
        "APP": app,
    }).replace("{{WAD_LABEL}}", label)
    if "</script" in read("src/vendor/websockets-doom.js"):
        raise SystemExit("error: glue contains </script")

    warning = ""
    if personal:
        warning = ("// *** PERSONAL BUILD: this file contains the game data from your own IWAD. ***\n"
                   "// *** If that IWAD is commercial, do NOT share, upload or redistribute it. ***")
    launcher = fill(read("src/launcher.js"), {
        "VERSION": VERSION, "EDITION": edition, "WAD_LABEL": label, "REPO_URL": REPO_URL,
        "PERSONAL_WARNING": warning,
        "BUILD_JSON": json.dumps({"version": VERSION, "pageLength": js_length(page),
                                  "wadName": wad_name, "personal": personal}),
    })
    if any(ord(c) > 0x7e and c not in "\n" for c in launcher):
        raise SystemExit("error: launcher must stay ASCII")
    payload = escape_payload(page)
    assert "*/" not in payload and all(ord(c) < 0x80 for c in payload)
    script = launcher + "\n/*DOOMPORT-PAYLOAD-BEGIN\n" + payload + "\nDOOMPORT-PAYLOAD-END*/\n"
    doc = {
        "always_run_in_app": True,
        "icon": {"color": "deep-gray", "glyph": "gamepad"},
        "name": "Doom Port for Scriptable (Personal)" if personal else "Doom Port for Scriptable (Freedoom)",
        "script": script,
        "share_sheet_inputs": [],
    }
    os.makedirs(os.path.dirname(out), exist_ok=True)
    blob = json.dumps(doc, ensure_ascii=True).encode("ascii")
    with open(out, "wb") as f:
        f.write(blob)
    digest = sha256(blob)
    with open(out + ".sha256", "w") as f:
        f.write(f"{digest}  {os.path.basename(out)}\n")
    # Also keep the assembled page for local testing (git-ignored with the output).
    with open(os.path.splitext(out)[0] + ".page.html", "w", encoding="utf-8") as f:
        f.write(page)
    print(f"wrote {os.path.relpath(out, ROOT)}  {len(blob):,} bytes  sha256 {digest}")
    if personal:
        print("NOTE: personal build. If the IWAD is commercial, keep this file to yourself.")


if __name__ == "__main__":
    main()
