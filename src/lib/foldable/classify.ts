/**
 * Decides whether the current window is a foldable's inner or outer display, from window shape and behaviour
 * rather than the device model (iPhones expose no model). Pure: the browser glue lives in ./watcher.
 */

export type FoldDisplay = 'outer' | 'inner' | 'none';
export type FoldPosture = 'flat' | 'half-folded' | 'unknown';
export type FoldConfidence = 'override' | 'api' | 'observed' | 'shape' | 'none';
export type FoldOverride = 'auto' | 'on' | 'off';
export type WidthClass = 'compact' | 'medium' | 'expanded' | 'large';

/** A settled window size. */
export interface Reading {
  width: number;
  height: number;
  /** `(pointer: coarse)`: a touch screen is the primary input. */
  coarse: boolean;
}

export interface FoldInput extends Reading {
  /** `navigator.devicePosture.type`, or null when the browser has no Device Posture API. */
  posture: 'folded' | 'continuous' | null;
  /** `window.viewport.segments.length`, or null without the Viewport Segments API. */
  segments: number | null;
  override: FoldOverride;
  /** This browser has been seen switching between a foldable's displays before. */
  knownFoldable: boolean;
}

export interface FoldState {
  display: FoldDisplay;
  posture: FoldPosture;
  confidence: FoldConfidence;
  width: number;
  height: number;
  widthClass: WidthClass;
  orientation: 'portrait' | 'landscape';
}

/** Android window size classes (dp, which Chrome maps 1:1 to CSS px). */
const COMPACT_MAX = 600;
const MEDIUM_MAX = 840;
const EXPANDED_MAX = 1200;
/** Inner displays measured 619-1114 wide, at least 497 tall, with no side over 1114. */
const INNER_MIN_WIDTH = 600;
const INNER_MAX_WIDTH = 1120;
const INNER_MIN_HEIGHT = 480;
const INNER_MAX_LONG_SIDE = 1120;
/** A fold changes the visible area by about 2.5x on the Duo; rotation keeps it within a few percent. */
const SWITCH_AREA_RATIO = 1.6;
const ROTATION_TOLERANCE = 0.1;

function widthClassOf(width: number): WidthClass {
  if (width < COMPACT_MAX) return 'compact';
  if (width < MEDIUM_MAX) return 'medium';
  if (width < EXPANDED_MAX) return 'expanded';
  return 'large';
}

/** The size range of an unfolded inner display, ignoring the input type. */
function innerSized({ width, height }: Reading): boolean {
  return (
    width >= INNER_MIN_WIDTH &&
    width <= INNER_MAX_WIDTH &&
    height >= INNER_MIN_HEIGHT &&
    Math.max(width, height) <= INNER_MAX_LONG_SIDE
  );
}

/** @returns Whether a reading looks like an unfolded foldable: touch input and an inner-display size. */
function hasInnerShape(r: Reading): boolean {
  return r.coarse && innerSized(r);
}

function isRotation(a: Reading, b: Reading): boolean {
  const near = (x: number, y: number) => Math.abs(x - y) <= Math.max(x, y) * ROTATION_TOLERANCE;
  return near(a.width, b.height) && near(a.height, b.width);
}

/**
 * @returns Whether two settled readings in one visit are the same browser moving between a foldable's
 *   displays: a big area change that isn't a rotation, from a compact (cover) width to an inner-display shape
 *   or back. iPad split view fails the inner shape on its long side, desktops fail on the pointer.
 */
export function isDisplaySwitch(a: Reading, b: Reading): boolean {
  if (!a.coarse || !b.coarse || isRotation(a, b)) return false;
  const areaA = a.width * a.height;
  const areaB = b.width * b.height;
  if (Math.max(areaA, areaB) / Math.min(areaA, areaB) < SWITCH_AREA_RATIO) return false;
  const [small, big] = areaA < areaB ? [a, b] : [b, a];
  return small.width < COMPACT_MAX && hasInnerShape(big);
}

/** @returns The fold state for one settled reading, strongest evidence first. */
export function classify(input: FoldInput): FoldState {
  const base = {
    width: input.width,
    height: input.height,
    widthClass: widthClassOf(input.width),
    orientation: input.width > input.height ? ('landscape' as const) : ('portrait' as const),
    posture:
      input.posture === 'folded'
        ? ('half-folded' as const)
        : input.posture === 'continuous'
          ? ('flat' as const)
          : ('unknown' as const),
  };
  const compact = input.width < COMPACT_MAX;
  const onFoldable = (confidence: FoldConfidence, inner: boolean): FoldState => ({
    ...base,
    confidence,
    display: compact ? 'outer' : inner ? 'inner' : 'none',
  });

  if (input.override === 'off') return { ...base, confidence: 'override', display: 'none' };
  if (input.override === 'on') return onFoldable('override', innerSized(input));
  // 'continuous' alone proves nothing: every iPhone with Safari's flag on reports it.
  if (input.posture === 'folded' || (input.segments ?? 0) >= 2) return onFoldable('api', true);
  if (input.knownFoldable) return onFoldable('observed', innerSized(input));
  if (hasInnerShape(input)) return { ...base, confidence: 'shape', display: 'inner' };
  return { ...base, confidence: 'none', display: 'none' };
}
