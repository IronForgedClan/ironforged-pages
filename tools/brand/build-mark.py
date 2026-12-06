"""Rebuild every brand asset from public/ironforged-icon.gif.

See tools/brand/README.md for what comes out and which knobs matter.
Run from the repo root:  python tools/brand/build-mark.py
"""

from __future__ import annotations

import gzip
import pathlib

import vtracer
from PIL import Image, ImageSequence

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "public" / "ironforged-icon.gif"
OUT = ROOT / "public" / "brand"
WORK = pathlib.Path(__file__).parent / ".work"

# The hammer rocks over roughly seven seconds, so a third of the frames reads
# the same as all of them.
STEP = 3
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


def build_vector(frames: list[Image.Image]) -> None:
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


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    frames, durations = load_frames()
    print(f"source: {len(frames)} frames, {frames[0].width}x{frames[0].height}, "
          f"{SRC.stat().st_size:,} B")
    build_animation(frames, durations)
    build_stills(frames)
    build_vector(frames)


if __name__ == "__main__":
    main()
