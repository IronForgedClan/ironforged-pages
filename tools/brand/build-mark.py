"""Rebuild every brand asset from public/ironforged-icon.gif.

See tools/brand/README.md for what comes out and which knobs matter.
Run from the repo root:  python tools/brand/build-mark.py
"""

from __future__ import annotations

import gzip
import json
import pathlib
import re

import numpy as np
import vtracer
from PIL import Image, ImageSequence
from skimage.measure import approximate_polygon

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "public" / "ironforged-icon.gif"
OUT = ROOT / "public" / "brand"
ART = ROOT / "src" / "components" / "brand" / "ironForgedMarkArt.ts"
WORK = pathlib.Path(__file__).parent / ".work"

# The hammer rocks over roughly seven seconds, so a third of the frames reads
# the same as all of them.
STEP = 3
# Douglas-Peucker tolerance for the canvas geometry, in source pixels.
TOLERANCE = 0.75
# Frame to take the logo from. 0 has the hammer squarest to the viewer.
HERO_FRAME = 0


def load_frames() -> tuple[list[Image.Image], list[int]]:
    frames = [f.convert("RGBA").copy() for f in ImageSequence.Iterator(Image.open(SRC))]
    durations = [f.info.get("duration", 30) for f in ImageSequence.Iterator(Image.open(SRC))]
    return frames, durations


def build_animation(frames: list[Image.Image], durations: list[int]) -> None:
    for step, size, quality, name in (
        (STEP, 218, 70, "mark.webp"),
        (STEP, 128, 72, "mark-128.webp"),
        (STEP, 64, 75, "mark-64.webp"),
    ):
        picked = frames[::step]
        if size != frames[0].width:
            picked = [f.resize((size, size), Image.LANCZOS) for f in picked]
        spans = [sum(durations[i : i + step]) for i in range(0, len(durations), step)]
        picked[0].save(
            OUT / name,
            save_all=True,
            append_images=picked[1:],
            duration=spans,
            loop=0,
            quality=quality,
            method=6,
        )
        ratio = SRC.stat().st_size / (OUT / name).stat().st_size
        print(f"{name}: {len(picked)} frames, {(OUT / name).stat().st_size:,} B ({ratio:.1f}x smaller)")


def build_stills(frames: list[Image.Image]) -> None:
    hero = frames[HERO_FRAME]
    for size in (16, 32, 48, 64, 128, 256, 512):
        hero.resize((size, size), Image.LANCZOS).save(OUT / f"mark-{size}.png")
    print("stills: mark-16.png … mark-512.png")


def build_vector(frames: list[Image.Image]) -> pathlib.Path:
    WORK.mkdir(exist_ok=True)
    hero3x = WORK / "hero3x.png"
    frames[HERO_FRAME].resize((654, 654), Image.LANCZOS).save(hero3x)

    svg = OUT / "ironforged-mark-web.svg"
    vtracer.convert_image_to_svg_py(
        str(hero3x),
        str(svg),
        colormode="color",
        hierarchical="stacked",
        mode="spline",
        color_precision=6,
        layer_difference=18,
        filter_speckle=6,
        corner_threshold=60,
        length_threshold=4.0,
        max_iterations=10,
        splice_threshold=45,
        path_precision=2,
    )
    print(f"{svg.name}: {svg.stat().st_size:,} B, "
          f"{len(gzip.compress(svg.read_bytes(), 9)):,} B gz")

    # A second trace at 1x in polygon mode is what the canvas mark is built
    # from: splines would have to be flattened anyway, and 1x keeps it light.
    hero1x = WORK / "hero1x.png"
    frames[HERO_FRAME].save(hero1x)
    flat = WORK / "trace-polygon.svg"
    vtracer.convert_image_to_svg_py(
        str(hero1x),
        str(flat),
        colormode="color",
        hierarchical="stacked",
        mode="polygon",
        color_precision=7,
        layer_difference=14,
        filter_speckle=4,
        corner_threshold=60,
        length_threshold=4.0,
        max_iterations=10,
        splice_threshold=45,
        path_precision=2,
    )
    return flat


def polygon_area(points) -> float:
    n = len(points)
    return abs(sum(points[i][0] * points[(i + 1) % n][1] - points[(i + 1) % n][0] * points[i][1]
                   for i in range(n))) / 2


def build_canvas_art(trace: pathlib.Path, width: int) -> None:
    svg = trace.read_text()
    # VTracer puts each path in local coordinates and positions it with a
    # translate; missing that is what made the first hand-trace wrong.
    elements = re.findall(
        r'<path\s+d="([^"]+)"\s+fill="([^"]+)"\s+transform="translate\(([-\d.]+),([-\d.]+)\)"',
        svg,
    )

    shapes = []
    for d, fill, tx, ty in elements:
        tx, ty = float(tx), float(ty)
        for chunk in d.split("M")[1:]:
            pts = [(float(a) + tx, float(b) + ty)
                   for a, b in re.findall(r"(-?\d+\.?\d*),(-?\d+\.?\d*)", chunk)]
            if len(pts) < 3 or polygon_area(pts) < 70:
                continue
            arr = approximate_polygon(np.array(pts), tolerance=TOLERANCE)
            if len(arr) >= 3 and tuple(arr[0]) == tuple(arr[-1]):
                arr = arr[:-1]
            if len(arr) < 3 or polygon_area(arr.tolist()) < 70:
                continue
            cx, cy = arr[:, 0].mean(), arr[:, 1].mean()
            radius = ((cx - 108) ** 2 + (cy - 112) ** 2) ** 0.5
            shapes.append({
                "ring": bool(radius > 62),
                "c": fill.lower(),
                "p": [[round(float(x) / width, 3), round(float(y) / width, 3)] for x, y in arr],
            })

    body = json.dumps(shapes, separators=(",", ":"))
    ART.write_text(
        "export type MarkPoint = [number, number];\n"
        "/** `ring` marks the flame polygons; they flicker, the rest hold still. */\n"
        "export type MarkShape = { ring: boolean; c: string; p: MarkPoint[] };\n\n"
        "/**\n"
        " * The Iron Forged mark, vector-traced from frame 0 of ironforged-icon.gif\n"
        " * (VTracer, polygon mode) and normalised to 0..1 of the square.\n"
        " * Regenerated by tools/brand/build-mark.py — edit that, not this.\n"
        " */\n"
        f"export const MARK_SHAPES: MarkShape[] = {body} as MarkShape[];\n\n"
        "/** Centre and radius of the ring of fire, same 0..1 space. */\n"
        "export const MARK_RING = { x: 0.495, y: 0.514, r: 0.372 };\n",
        encoding="utf-8",
        newline="\n",
    )
    verts = sum(len(s["p"]) for s in shapes)
    print(f"{ART.name}: {len(shapes)} shapes, {verts:,} vertices, "
          f"{len(gzip.compress(body.encode(), 9)):,} B gz")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    frames, durations = load_frames()
    print(f"source: {len(frames)} frames, {frames[0].width}x{frames[0].height}, "
          f"{SRC.stat().st_size:,} B")
    build_animation(frames, durations)
    build_stills(frames)
    trace = build_vector(frames)
    build_canvas_art(trace, frames[0].width)


if __name__ == "__main__":
    main()
