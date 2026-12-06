/**
 * How a slideshow photo should fill the hero box.
 *
 * `cover` fills the box and crops; it is right when the photo is roughly the
 * box's shape and big enough. `contain` shows the whole photo (over a blurred
 * copy of itself) and is used when covering would either crop away most of it
 * — a tall screenshot in a 3:1 strip — or blow it up until it pixelates.
 */
type HeroFit = 'cover' | 'contain';

/** Covering may hide at most this much of the photo. */
const MIN_VISIBLE = 0.6;
/** Covering may enlarge the photo (in device pixels) at most this much. */
const MAX_UPSCALE = 1.5;

export function heroFit(
  box: { width: number; height: number },
  image: { width: number; height: number },
  dpr = 1,
): HeroFit {
  if (!box.width || !box.height || !image.width || !image.height) return 'cover';
  const sx = box.width / image.width;
  const sy = box.height / image.height;
  const cover = Math.max(sx, sy);
  const contain = Math.min(sx, sy);
  const visible = contain / cover;
  return visible < MIN_VISIBLE || cover * dpr > MAX_UPSCALE ? 'contain' : 'cover';
}
