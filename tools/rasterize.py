#!/usr/bin/env python3
"""Rasterise recorded Canvas-2D draw commands (tools/record.mjs) to JPEG.

Supersampled 2x for anti-aliasing. Alpha and gradient fills are composited
on cropped overlays; clip polygons (the minimap) become masks.
"""
import json
import math
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

SS = 2
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

NAMED = {
    "white": (255, 255, 255, 255), "black": (0, 0, 0, 255),
    "transparent": (0, 0, 0, 0), "red": (255, 0, 0, 255),
}


def parse_color(value):
    if isinstance(value, dict):
        return None
    value = value.strip().lower()
    if value in NAMED:
        return NAMED[value]
    if value.startswith("#"):
        h = value[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
    m = re.match(r"rgba?\(([^)]+)\)", value)
    if m:
        parts = [p.strip() for p in m.group(1).split(",")]
        r, g, b = (int(float(parts[i])) for i in range(3))
        a = int(float(parts[3]) * 255) if len(parts) > 3 else 255
        return (r, g, b, a)
    raise ValueError(f"unknown colour {value!r}")


def lerp_color(c1, c2, t):
    return tuple(round(c1[i] + (c2[i] - c1[i]) * t) for i in range(4))


def gradient_color_at(grad, x, y):
    stops = sorted((float(o), parse_color(c)) for o, c in grad["stops"])
    if grad["gradient"] == "linear":
        x0, y0, x1, y1 = grad["coords"]
        dx, dy = x1 - x0, y1 - y0
        denom = dx * dx + dy * dy or 1
        t = ((x - x0) * dx + (y - y0) * dy) / denom
    else:
        _x0, _y0, _r0, x1, y1, r1 = grad["coords"]
        t = math.hypot(x - x1, y - y1) / (r1 or 1)
    t = max(0.0, min(1.0, t))
    for i in range(len(stops) - 1):
        o1, c1 = stops[i]
        o2, c2 = stops[i + 1]
        if o1 <= t <= o2:
            return lerp_color(c1, c2, 0 if o2 == o1 else (t - o1) / (o2 - o1))
    return stops[-1][1] if t > stops[-1][0] else stops[0][1]


FONT_CANDIDATES = {
    ("serif", True): ["NotoSerif-Bold.ttf", "DejaVuSerif-Bold.ttf"],
    ("serif", False): ["NotoSerif-Regular.ttf", "DejaVuSerif.ttf"],
    ("sans", True): ["NotoSans-Bold.ttf", "DejaVuSans-Bold.ttf"],
    ("sans", False): ["NotoSans-Regular.ttf", "DejaVuSans.ttf"],
}
FONT_DIRS = ["/usr/share/fonts/truetype/noto", "/usr/share/fonts/truetype/dejavu"]
_font_cache = {}


def get_font(family, weight, size):
    serif = "georgia" in family.lower() or "serif" in family.lower() and "sans" not in family.lower()
    bold = str(weight) in ("700", "800", "900", "bold", "600")
    key = (serif, bold, round(size))
    if key in _font_cache:
        return _font_cache[key]
    font = None
    for name in FONT_CANDIDATES[("serif" if serif else "sans", bold)]:
        for d in FONT_DIRS:
            path = os.path.join(d, name)
            if os.path.exists(path):
                font = ImageFont.truetype(path, max(8, round(size)))
                break
        if font:
            break
    if font is None:
        font = ImageFont.load_default()
    _font_cache[key] = font
    return font


def scaled(pts):
    return [(x * SS, y * SS) for x, y in pts]


def bbox_of(pts, pad=0):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return (max(0, int(min(xs)) - pad), max(0, int(min(ys)) - pad),
            int(max(xs)) + pad + 1, int(max(ys)) + pad + 1)


def composite(img, overlay, box, clip_pts):
    if clip_pts:
        mask = Image.new("L", overlay.size, 0)
        md = ImageDraw.Draw(mask)
        md.polygon([(x * SS - box[0], y * SS - box[1]) for x, y in clip_pts], fill=255)
        alpha = overlay.split()[3]
        overlay.putalpha(Image.composite(alpha, Image.new("L", overlay.size, 0), mask))
    img.alpha_composite(overlay, (box[0], box[1]))


def draw_poly(img, cmd):
    pts = scaled(cmd["pts"])
    fill = cmd["fill"]
    alpha = cmd.get("alpha", 1)
    box = bbox_of(pts, 2)
    box = (box[0], box[1], min(img.width, box[2]), min(img.height, box[3]))
    if box[2] <= box[0] or box[3] <= box[1]:
        return
    local = [(x - box[0], y - box[1]) for x, y in pts]
    if isinstance(fill, dict):
        # Gradient: paint per-pixel in the bbox (stepped 2px, then resized smooth).
        small_w = max(1, (box[2] - box[0]) // 2)
        small_h = max(1, (box[3] - box[1]) // 2)
        grad_img = Image.new("RGBA", (small_w, small_h))
        px = grad_img.load()
        for j in range(small_h):
            for i in range(small_w):
                wx = (box[0] + i * 2) / SS
                wy = (box[1] + j * 2) / SS
                c = gradient_color_at(fill, wx, wy)
                px[i, j] = (c[0], c[1], c[2], round(c[3] * alpha))
        overlay = grad_img.resize((box[2] - box[0], box[3] - box[1]), Image.BILINEAR)
        mask = Image.new("L", overlay.size, 0)
        ImageDraw.Draw(mask).polygon(local, fill=255)
        a = overlay.split()[3]
        overlay.putalpha(Image.composite(a, Image.new("L", overlay.size, 0), mask))
        composite(img, overlay, box, cmd.get("clip"))
        return
    color = parse_color(fill)
    a = round(color[3] * alpha)
    if a >= 255 and not cmd.get("clip"):
        ImageDraw.Draw(img).polygon(pts, fill=(color[0], color[1], color[2], 255))
        return
    overlay = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).polygon(local, fill=(color[0], color[1], color[2], a))
    composite(img, overlay, box, cmd.get("clip"))


def dashed_segments(pts, dash, offset):
    if not dash:
        return [pts]
    pattern = dash if len(dash) % 2 == 0 else dash + dash
    total = sum(pattern)
    pos = (-offset) % total
    segments = []
    current = [pts[0]]
    idx = 0
    # advance pattern to pos
    while pos >= pattern[idx]:
        pos -= pattern[idx]
        idx = (idx + 1) % len(pattern)
    remaining = pattern[idx] - pos
    drawing = idx % 2 == 0
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        seg_len = math.hypot(x2 - x1, y2 - y1)
        travelled = 0.0
        while travelled < seg_len:
            step = min(remaining, seg_len - travelled)
            travelled += step
            remaining -= step
            t = travelled / seg_len if seg_len else 1
            point = (x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
            if drawing:
                current.append(point)
            if remaining <= 0.001:
                if drawing and len(current) > 1:
                    segments.append(current)
                current = [point]
                idx = (idx + 1) % len(pattern)
                remaining = pattern[idx]
                drawing = idx % 2 == 0
        if drawing:
            current.append((x2, y2))
    if drawing and len(current) > 1:
        segments.append(current)
    return segments


def draw_line(img, cmd):
    pts = scaled(cmd["pts"])
    if cmd.get("closed") and pts[0] != pts[-1]:
        pts = pts + [pts[0]]
    width = max(1, round(cmd["width"] * SS))
    color = parse_color(cmd["color"]) if not isinstance(cmd["color"], dict) else (0, 0, 0, 255)
    a = round(color[3] * cmd.get("alpha", 1))
    dash = [d * SS for d in cmd.get("dash", [])]
    segments = dashed_segments(pts, dash, cmd.get("dashOffset", 0) * SS)
    if a >= 255 and not cmd.get("clip"):
        d = ImageDraw.Draw(img)
        for seg in segments:
            if len(seg) > 1:
                d.line(seg, fill=(color[0], color[1], color[2], 255), width=width, joint="curve")
                for p in (seg[0], seg[-1]):
                    r = width / 2
                    d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=(color[0], color[1], color[2], 255))
        return
    box = bbox_of(pts, width + 2)
    box = (box[0], box[1], min(img.width, box[2]), min(img.height, box[3]))
    if box[2] <= box[0] or box[3] <= box[1]:
        return
    overlay = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    for seg in segments:
        local = [(x - box[0], y - box[1]) for x, y in seg]
        if len(local) > 1:
            d.line(local, fill=(color[0], color[1], color[2], a), width=width, joint="curve")
    composite(img, overlay, box, cmd.get("clip"))


def draw_text(img, cmd):
    size = cmd["size"] * SS
    font = get_font(cmd["family"], cmd["weight"], size)
    color = parse_color(cmd["color"])
    a = round(color[3] * cmd.get("alpha", 1))
    anchor = {"left": "lm", "center": "mm", "right": "rm"}.get(cmd["align"], "lm")
    xy = (cmd["x"] * SS, cmd["y"] * SS)
    if a >= 255 and not cmd.get("clip"):
        ImageDraw.Draw(img).text(xy, cmd["str"], font=font, fill=(color[0], color[1], color[2], 255), anchor=anchor)
        return
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(overlay).text(xy, cmd["str"], font=font, fill=(color[0], color[1], color[2], a), anchor=anchor)
    composite(img, overlay, (0, 0), cmd.get("clip"))


def render(frame_path, out_path):
    data = json.load(open(frame_path))
    img = Image.new("RGBA", (data["width"] * SS, data["height"] * SS), (121, 180, 92, 255))
    for cmd in data["commands"]:
        if cmd["type"] == "poly":
            draw_poly(img, cmd)
        elif cmd["type"] == "line":
            draw_line(img, cmd)
        elif cmd["type"] == "text":
            draw_text(img, cmd)
    img = img.convert("RGB").resize((data["width"], data["height"]), Image.LANCZOS)
    for quality in (86, 80, 74, 68, 60):
        img.save(out_path, "JPEG", quality=quality, optimize=True)
        if os.path.getsize(out_path) <= 250 * 1024:
            break
    print(out_path, os.path.getsize(out_path), "bytes")


if __name__ == "__main__":
    names = sys.argv[1].split(",") if len(sys.argv) > 1 else ["1-title", "2-village", "3-road", "4-map"]
    mapping = {"1-title": "title", "2-village": "village", "3-road": "road", "4-map": "map", "5-castle": "castle"}
    os.makedirs(os.path.join(ROOT, "screenshots"), exist_ok=True)
    for name in names:
        render(os.path.join(HERE, "frames", mapping[name] + ".json"),
               os.path.join(ROOT, "screenshots", name + ".jpg"))
