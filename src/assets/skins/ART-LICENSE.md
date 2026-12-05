# "Graphite Signal" skin: art license

The four skin images in this folder:

- `graphite-pad-portrait.svg`
- `graphite-pad-landscape.svg`
- `graphite-keyboard-portrait.svg`
- `graphite-keyboard-landscape.svg`

are original SVG drawings made for this project by `tools/make_skin.py`. Every
shape is plain SVG geometry (rectangles, circles, paths, gradients) taken from
the control rectangles in `frames.json`. The labels use the device's own
monospace system font. No third-party artwork, photos, fonts, logos or
trademarks are included.

They are dedicated to the public domain under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
You may use them for anything, without attribution.

`frames.json` is functional layout data (touch-target rectangles) and is
covered by the project license (GPL-2.0-or-later).

To regenerate: `python3 tools/make_skin.py`.
