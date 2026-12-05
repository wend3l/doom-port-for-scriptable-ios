#!/usr/bin/env python3
"""Generate the "Graphite Signal" handheld skin as SVG.

Every shape in the four SVGs is drawn by this script from the control
rectangles in src/assets/skins/frames.json (the same rectangles the page uses
for its touch targets), so art and hit areas always line up. Labels use the
device system monospace font. The output is licensed CC0-1.0 (see
src/assets/skins/ART-LICENSE.md).

Usage:  python3 tools/make_skin.py      (rewrites src/assets/skins/*.svg)
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKINS = os.path.join(ROOT, "src", "assets", "skins")
FONT = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"

ACCENT = "#ff7a1a"     # signal orange
TEAL = "#2ec4b6"
AMBER = "#ffc145"
SLATE = "#59606b"

PAD_STYLE = {
    "a": ("A", "FIRE", ACCENT, "#3a1a05"),
    "b": ("B", "USE", SLATE, "#f2f4f7"),
    "x": ("X", "STRAFE", TEAL, "#06302c"),
    "y": ("Y", "RUN", AMBER, "#3b2a00"),
}
PILLS = {
    "l1": "L1", "l2": "L2", "r1": "R1", "r2": "R2",
    "l3": "WPN-", "r3": "WPN+",
}
SMALL_ROUND = {"start": "MENU", "select": "MAP", "menu": "OPT"}
KEY_LABELS = {
    "escape": "ESC", "return": "ENTER", "lshift": "SHIFT", "rctrl": "CTRL",
    "lctrl": "CTRL", "lalt": "ALT", "ralt": "ALT", "space": "SPACE",
    "backspace": "BKSP", "tab": "TAB", "menu": "OPT",
    "arrow-up": "^", "arrow-down": "v", "arrow-left": "<", "arrow-right": ">",
}


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size, fill, weight=700, anchor="middle", spacing=0.6, opacity=1):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
            f'letter-spacing="{spacing}" opacity="{opacity}">{esc(s)}</text>')


def arrow(cx, cy, size, direction, fill):
    s = size
    pts = {"up": [(0, -s), (s, s * .7), (-s, s * .7)],
           "down": [(0, s), (s, -s * .7), (-s, -s * .7)],
           "left": [(-s, 0), (s * .7, -s), (s * .7, s)],
           "right": [(s, 0), (-s * .7, -s), (-s * .7, s)]}[direction]
    d = " ".join(f"{cx + x:.1f},{cy + y:.1f}" for x, y in pts)
    return f'<polygon points="{d}" fill="{fill}"/>'


def defs():
    return f'''<defs>
<linearGradient id="body" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0" stop-color="#363b44"/><stop offset=".55" stop-color="#262a31"/><stop offset="1" stop-color="#1b1e23"/>
</linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#5b626e"/><stop offset="1" stop-color="#101216"/>
</linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#0d0f12"/><stop offset="1" stop-color="#16191e"/>
</linearGradient>
<linearGradient id="cap" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#4a505a"/><stop offset="1" stop-color="#2c3037"/>
</linearGradient>
<linearGradient id="key" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#454b55"/><stop offset="1" stop-color="#30343b"/>
</linearGradient>
<radialGradient id="shine" cx=".35" cy=".3" r=".75">
 <stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
</radialGradient>
<pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse">
 <rect width="6" height="6" fill="none"/><circle cx="1" cy="1" r=".45" fill="#fff" opacity=".035"/><circle cx="4" cy="4" r=".45" fill="#000" opacity=".12"/>
</pattern>
<filter id="drop" x="-20%" y="-20%" width="140%" height="160%">
 <feDropShadow dx="0" dy="2" stdDeviation="1.4" flood-color="#000" flood-opacity=".55"/>
</filter>
</defs>'''


def body(w, h):
    r = 46 if h > w else 60
    return (f'<rect x="1" y="1" width="{w-2}" height="{h-2}" rx="{r}" fill="url(#rim)"/>'
            f'<rect x="3" y="3" width="{w-6}" height="{h-6}" rx="{r-2}" fill="url(#body)"/>'
            f'<rect x="3" y="3" width="{w-6}" height="{h-6}" rx="{r-2}" fill="url(#grain)"/>')


def bezel(sx, sy, sw, sh, landscape):
    p = 12
    top = 22 if not landscape else 12
    x, y, w, h = sx - p, sy - top, sw + 2 * p, sh + top + p
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="url(#glass)" stroke="#07080a" stroke-width="2"/>',
           f'<rect x="{x+1.5}" y="{y+1.5}" width="{w-3}" height="{h-3}" rx="12.5" fill="none" stroke="#ffffff" stroke-opacity=".06"/>']
    if not landscape:
        out.append(f'<circle cx="{x+16}" cy="{y+11}" r="3.2" fill="{ACCENT}"/>')
        out.append(f'<circle cx="{x+16}" cy="{y+11}" r="6" fill="{ACCENT}" opacity=".18"/>')
        out.append(text(x + 26, y + 14.5, "POWER", 7, "#8a919c", anchor="start", spacing=1.6))
        out.append(f'<rect x="{x+w-74}" y="{y+8}" width="58" height="6" rx="3" fill="#2a2f37"/>')
        out.append(f'<rect x="{x+w-74}" y="{y+8}" width="22" height="6" rx="3" fill="{TEAL}" opacity=".8"/>')
    else:
        out.append(f'<circle cx="{x-12}" cy="{y+14}" r="3.2" fill="{ACCENT}"/>')
        out.append(f'<circle cx="{x-12}" cy="{y+14}" r="6" fill="{ACCENT}" opacity=".18"/>')
    return "".join(out)


def round_button(r, label, sub, fill, ink):
    x, y, w, h = r
    cx, cy, rad = x + w / 2, y + h / 2, min(w, h) / 2 - 3
    return (f'<circle cx="{cx}" cy="{cy}" r="{rad+3}" fill="#0f1114" opacity=".7"/>'
            f'<g filter="url(#drop)"><circle cx="{cx}" cy="{cy}" r="{rad}" fill="{fill}"/></g>'
            f'<circle cx="{cx}" cy="{cy}" r="{rad}" fill="url(#shine)"/>'
            + text(cx, cy + 4, label, 14, ink, weight=800, spacing=0)
            + (text(cx, cy + 14, sub, 6.5, ink, spacing=0.8, opacity=.85) if sub else ""))


def pill(r, label, small=False):
    x, y, w, h = r
    rr = h / 2
    return (f'<rect x="{x+1}" y="{y+1}" width="{w-2}" height="{h-2}" rx="{rr}" fill="#0f1114" opacity=".7"/>'
            f'<g filter="url(#drop)"><rect x="{x+3}" y="{y+3}" width="{w-6}" height="{h-6}" rx="{rr-3}" fill="url(#cap)"/></g>'
            f'<rect x="{x+3}" y="{y+3}" width="{w-6}" height="{(h-6)/2}" rx="{rr-3}" fill="#fff" opacity=".06"/>'
            + text(x + w / 2, y + h / 2 + 3.4, label, 9 if not small else 7.5, "#e6e8ec", spacing=1))


def dot_button(r, label, landscape):
    x, y, w, h = r
    cx, cy, rad = x + w / 2, y + h / 2, min(w, h) / 2 - 2
    lab_y = cy + rad + 11
    return (f'<circle cx="{cx}" cy="{cy}" r="{rad+2}" fill="#0f1114" opacity=".7"/>'
            f'<g filter="url(#drop)"><circle cx="{cx}" cy="{cy}" r="{rad}" fill="url(#cap)"/></g>'
            f'<circle cx="{cx}" cy="{cy}" r="{rad*0.35:.1f}" fill="{ACCENT if label=="OPT" else "#8a919c"}" opacity=".9"/>'
            + text(cx, lab_y, label, 7, "#8a919c", spacing=1.2))


def dpad(r):
    x, y, w, h = r
    cx, cy = x + w / 2, y + h / 2
    R = w / 2
    a = w * 0.17   # half arm width
    L = R - 8      # arm length
    cross = (f"M{cx-a},{cy-L} H{cx+a} V{cy-a} H{cx+L} V{cy+a} H{cx+a} V{cy+L} "
             f"H{cx-a} V{cy+a} H{cx-L} V{cy-a} H{cx-a} Z")
    out = [f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="#121418"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{R-2}" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width="2"/>',
           f'<g filter="url(#drop)"><path d="{cross}" fill="url(#cap)" stroke="#16181c" stroke-width="1.5" stroke-linejoin="round"/></g>',
           f'<circle cx="{cx}" cy="{cy}" r="{a*0.75:.1f}" fill="#24282e"/>']
    k = L - 14
    for d, (dx, dy) in {"up": (0, -k), "down": (0, k), "left": (-k, 0), "right": (k, 0)}.items():
        out.append(arrow(cx + dx, cy + dy, 5.5, d, "#aeb4bd"))
    return "".join(out)


def keycap(r, label):
    x, y, w, h = r
    size = 8 if len(label) <= 2 else (6.4 if len(label) <= 4 else 5.8)
    return (f'<rect x="{x+1}" y="{y+1}" width="{w-2}" height="{h-2}" rx="4" fill="#0e1013"/>'
            f'<rect x="{x+2}" y="{y+1.5}" width="{w-4}" height="{h-4.5}" rx="3.5" fill="url(#key)"/>'
            f'<rect x="{x+2}" y="{y+1.5}" width="{w-4}" height="1.2" rx=".6" fill="#fff" opacity=".12"/>'
            + text(x + w / 2, y + h / 2 + size * 0.32, label, size, "#e6e8ec", spacing=0.3))


def key_label(k):
    if k.startswith("f") and k[1:].isdigit():
        return k.upper()
    return KEY_LABELS.get(k, k.upper())


def toggle(r, label):
    x, y, w, h = r
    return (f'<rect x="{x+1}" y="{y+2}" width="{w-2}" height="{h-4}" rx="{(h-4)/2}" fill="#15181c" stroke="{TEAL}" stroke-opacity=".7"/>'
            + text(x + w / 2, y + h / 2 + 3, label, 7.5, TEAL, spacing=1.4))


def grille(cx, cy, n=6, gap=7, length=26, vertical=False):
    out = []
    for i in range(n):
        o = (i - (n - 1) / 2) * gap
        if vertical:
            out.append(f'<rect x="{cx+o-1.5}" y="{cy-length/2}" width="3" height="{length}" rx="1.5" fill="#0d0f12"/>')
        else:
            out.append(f'<rect x="{cx-length/2}" y="{cy+o-1.5}" width="{length}" height="3" rx="1.5" fill="#0d0f12"/>')
    return "".join(out)


def tray(rects, pad=7):
    xs = [r[0] for r in rects] + [r[0] + r[2] for r in rects]
    ys = [r[1] for r in rects] + [r[1] + r[3] for r in rects]
    x0, y0, x1, y1 = min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad
    return f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="10" fill="#14171b" stroke="#000" stroke-opacity=".5"/>'


def skin(orient, layout, F):
    v = F[orient]
    w, h = v["w"], v["h"]
    land = orient == "landscape"
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">',
             "<!-- Graphite Signal skin. Generated by tools/make_skin.py. CC0-1.0. -->",
             defs(), body(w, h), bezel(*v["screen"], land)]
    if not land:
        parts.append(f'<rect x="{w/2-40}" y="12" width="80" height="4" rx="2" fill="#000" opacity=".35"/>')
    ctrl = v[layout]
    if layout == "pad":
        parts.append(dpad(v["dpad"]))
        for k, r in ctrl.items():
            if k in PAD_STYLE:
                parts.append(round_button(r, *PAD_STYLE[k]))
            elif k in PILLS:
                parts.append(pill(r, PILLS[k], small=k in ("l3", "r3")))
            elif k in SMALL_ROUND:
                parts.append(dot_button(r, SMALL_ROUND[k], land))
            elif k == "useKeyboardSkin":
                parts.append(toggle(r, "KEYBOARD"))
        # little strafe hints next to the shoulder pairs
        l1, l2, r1, r2 = ctrl["l1"], ctrl["l2"], ctrl["r1"], ctrl["r2"]
        ly = l1[1] - 6
        parts.append(text((l1[0] + l2[0] + l2[2]) / 2, ly, "< STRAFE", 6.5, "#7d848f", spacing=1.4))
        parts.append(text((r2[0] + r1[0] + r1[2]) / 2, ly, "STRAFE >", 6.5, "#7d848f", spacing=1.4))
        if not land:
            parts.append(grille(w / 2, 718, n=4, gap=6, length=60))
        else:
            parts.append(grille(w - 46, h / 2, n=5, gap=7, length=60, vertical=True))
            parts.append(grille(46, h / 2 - 140, n=0))
    else:
        keys = {k: r for k, r in ctrl.items() if k != "useJoypadSkin"}
        if land:
            left = [r for r in keys.values() if r[0] < v["screen"][0]]
            right = [r for r in keys.values() if r[0] >= v["screen"][0]]
            parts.append(tray(left))
            parts.append(tray(right))
        else:
            parts.append(tray(list(keys.values())))
        for k, r in keys.items():
            parts.append(keycap(r, key_label(k.split("#")[0])))
        parts.append(toggle(ctrl["useJoypadSkin"], "PAD"))
    parts.append("</svg>")
    return "\n".join(parts)


def main():
    F = json.load(open(os.path.join(SKINS, "frames.json")))
    for orient in ("portrait", "landscape"):
        for layout in ("pad", "keyboard"):
            path = os.path.join(SKINS, f"graphite-{layout}-{orient}.svg")
            with open(path, "w") as f:
                f.write(skin(orient, layout, F))
            print("wrote", os.path.relpath(path, ROOT))


if __name__ == "__main__":
    main()
