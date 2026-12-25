"""Draws the Ks logo to the same measurements as the Ca, Sm and Su icons.

Inter Bold at 60/128, baseline at 86/128, letters centred with no extra spacing, corners at
28/128. Small sizes are the 128 px icon scaled down.
Run: python3 tools/icons.py path/to/Inter-Bold.otf   (needs Pillow and fonttools)
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

SIZE, FONT, BASE, RADIUS, Q = 128, 60, 86, 28, 8


def draw(text, font_file):
    font = ImageFont.truetype(font_file, FONT * Q)
    side = SIZE * Q
    ink = Image.new("L", (side, side))
    ImageDraw.Draw(ink).text(((side - font.getlength(text)) / 2, BASE * Q), text, font=font, fill=255, anchor="ls")
    shape = Image.new("L", (side, side))
    ImageDraw.Draw(shape).rounded_rectangle((0, 0, side - 1, side - 1), RADIUS * Q, fill=255)
    ink, shape = (i.resize((SIZE, SIZE), Image.BOX) for i in (ink, shape))
    return Image.merge("RGBA", (ink, ink, ink, shape))


def svg(text, font_file):
    font = TTFont(font_file)
    names, glyphs, scale = font.getBestCmap(), font.getGlyphSet(), FONT / font["head"].unitsPerEm
    widths = [glyphs[names[ord(c)]].width * scale for c in text]
    x, pen = (SIZE - sum(widths)) / 2, SVGPathPen(glyphs, lambda n: f"{n:.1f}".rstrip("0").rstrip("."))
    for c, w in zip(text, widths):
        glyphs[names[ord(c)]].draw(TransformPen(pen, (scale, 0, 0, -scale, x, BASE)))
        x += w
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}"><rect width="{SIZE}" height="{SIZE}" '
            f'rx="{RADIUS}"/><path fill="#fff" d="{pen.getCommands()}"/></svg>\n')


if __name__ == "__main__":
    out = Path(__file__).resolve().parent.parent / "icons"
    icon = draw("Ks", sys.argv[1])
    for s in (128, 48, 32, 16):
        (icon if s == SIZE else icon.resize((s, s), Image.LANCZOS)).save(out / f"icon{s}.png")
    (out.parent / "docs/brand/kshan-logo.svg").write_text(svg("Ks", sys.argv[1]))
