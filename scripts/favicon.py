"""Builds the favicon set in public/ from the "TEDx" letters of the logo file. Needs numpy and Pillow."""
import base64, io, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

public = Path(__file__).resolve().parent.parent / "public"
svg = (public / "hero-2026/tedxcusat-wordmark.svg").read_text()
logo = np.asarray(Image.open(io.BytesIO(base64.b64decode(re.search(r"base64,([^\"]+)", svg)[1]))).convert("RGBA")).astype(float)
# Only the red letters. Outside them the field is 0; its .5 contour is the letters' edge.
red = (logo[..., 0] > 120) & (logo[..., 1] < 110)
field = np.pad(np.where(red, logo[..., 3] / 255, 0), 1)
color = "#%02x%02x%02x" % tuple(int(v) for v in np.median(logo[red & (logo[..., 3] > 250)][:, :3], axis=0))

def contours(f, level=.5):
    """Marching squares, with the letters always on the same side."""
    links = {}
    a, b, c, d = f[:-1, :-1] > level, f[:-1, 1:] > level, f[1:, 1:] > level, f[1:, :-1] > level
    for y, x in np.argwhere((a | b | c | d) & ~(a & b & c & d)):
        v = (f[y, x], f[y, x + 1], f[y + 1, x + 1], f[y + 1, x])
        on = [value > level for value in v]
        edges = ((x, y, 0), (x + 1, y, 1), (x, y + 1, 0), (x, y, 1))
        starts = [i for i in range(4) if on[i] and not on[(i + 1) % 4]]
        ends = [i for i in range(4) if not on[i] and on[(i + 1) % 4]]
        for start in starts:
            end = min(ends, key=lambda e: (start - e) % 4)
            links[edges[start]] = edges[end]
    def place(edge):
        x, y, down = edge
        p, q = f[y, x], f[y + down, x + 1 - down]
        t = (level - p) / (q - p)
        return (x + t * (1 - down), y + t * down)
    while links:
        start = next(iter(links)); loop = [start]; at = links.pop(start)
        while at != start: loop.append(at); at = links.pop(at)
        yield np.array([place(edge) for edge in loop])

def simplify(points, tolerance):
    if len(points) < 3: return points
    a, b = points[0], points[-1]; line = b - a; length = np.hypot(*line)
    off = np.abs(line[0] * (points[:, 1] - a[1]) - line[1] * (points[:, 0] - a[0])) / length if length else np.hypot(*(points - a).T)
    i = int(off.argmax())
    if off[i] <= tolerance: return np.array([a, b])
    return np.vstack([simplify(points[:i + 1], tolerance)[:-1], simplify(points[i:], tolerance)])

loops = []
for loop in contours(field):
    if len(loop) < 40: continue
    far = int(np.hypot(*(loop - loop[0]).T).argmax())
    closed = np.vstack([loop, loop[:1]])
    loops.append(np.vstack([simplify(closed[:far + 1], .3)[:-1], simplify(closed[far:], .3)[:-1]]))
every = np.vstack(loops); low, high = every.min(0), every.max(0)
side = high[0] - low[0]
# A square as wide as the letters, which sit in its middle.
loops = [(loop - low + [0, (side - (high - low)[1]) / 2]) * 512 / side for loop in loops]
path = "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in loop) + "Z" for loop in loops)
(public / "favicon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>TEDx</title><path fill="{color}" fill-rule="evenodd" d="{path}"/></svg>\n')

def render(size, ground=None, share=1):
    over = 16; big = Image.new("L", (size * over,) * 2)
    for loop in loops:
        piece = Image.new("L", big.size)
        ImageDraw.Draw(piece).polygon([tuple((p * share / 512 + (1 - share) / 2) * size * over) for p in loop], fill=255)
        big = Image.fromarray(np.asarray(big) ^ np.asarray(piece))
    mask = big.resize((size, size), Image.BOX)
    icon = Image.new("RGBA", (size, size), color); icon.putalpha(mask)
    if not ground: return icon
    base = Image.new("RGBA", icon.size, ground); base.alpha_composite(icon); return base.convert("RGB")

icons = {size: render(size) for size in (16, 32, 48)}
icons[16].save(public / "favicon-16.png"); icons[32].save(public / "favicon-32.png")
icons[48].save(public / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=[icons[16], icons[32]])
render(180, "#0e0d0f", .78).save(public / "apple-touch-icon.png")
print(color, len(loops), "contours", len(path), "characters")
