# Brand mark pipeline

Regenerates everything in `public/brand/` and the canvas geometry in
`src/components/brand/ironForgedMarkArt.ts` from the original artwork,
`public/ironforged-icon.gif`.

The GIF is 223 frames at 218x218 and 4.2 MB. The hammer inside it rocks
slowly and a gold sweep travels across the head, so a single frame is not
the whole mark — but a single frame is the right source for a logo.

## Setup

```sh
python -m pip install pillow numpy scikit-image scipy vtracer
```

No ffmpeg needed; Pillow writes the animated WebP.

## Run

```sh
python tools/brand/build-mark.py
```

Writes:

| Output                                       | What it is                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| `public/brand/mark.webp`                     | the animation at 11 fps, ~415 KB instead of 4.2 MB, visually identical          |
| `public/brand/mark-128.webp`, `mark-64.webp` | smaller cuts for constrained surfaces                                           |
| `public/brand/ironforged-mark-web.svg`       | VTracer spline trace of frame 0 at 3x — the vector for print, merch and editing |
| `public/brand/mark-{16..512}.png`            | still exports; 64 is the favicon, 512 is the link-preview image                 |
| `src/components/brand/ironForgedMarkArt.ts`  | 170 polygons for the live canvas mark, flame shapes flagged                     |

## Knobs

- **Animation weight** — `STEP` drops frames (3 = 11 fps). The motion is a slow
  rock, so 11 fps is indistinguishable from 33 and costs a third as much.
- **Vector fidelity** — `color_precision` and `layer_difference`. Lower precision
  and higher difference make a smaller file; below about `color_precision=6`
  the flames break into blotches.
- **Canvas weight** — `TOLERANCE` in the Douglas-Peucker pass. 0.75 gives 3,145
  vertices at 8.6 KB gzipped; 1.5 roughly halves it and starts faceting the ring.

## Doing it without this repo

vtracer is also a standalone binary (`cargo install vtracer`) and a web app at
<https://www.visioncortex.org/vtracer/>. Illustrator's Image Trace and Inkscape's
Trace Bitmap do the same job with hand control. For frame extraction and format
conversion with no install at all, <https://ezgif.com> handles GIF to WebP, frame
splitting and resizing in the browser.
