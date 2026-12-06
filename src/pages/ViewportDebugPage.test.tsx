/** Tests for readViewport on /debug/viewport, with and without the foldable APIs. */
import { describe, expect, it } from 'vitest';
import { readViewport, type ViewportWindow } from './ViewportDebugPage';

function fakeWindow(extra: Partial<ViewportWindow> = {}): ViewportWindow {
  return {
    innerWidth: 382,
    innerHeight: 800,
    devicePixelRatio: 3,
    screen: { width: 382, height: 830, orientation: { type: 'portrait-primary' } },
    visualViewport: { width: 382, height: 760, scale: 1 },
    navigator: { userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15' },
    matchMedia: () => ({ matches: false }),
    ...extra,
  };
}

describe('readViewport', () => {
  it('reports sizes and says the fold features are missing when the browser lacks them', () => {
    const r = readViewport(fakeWindow());
    expect(r.window).toBe('382 × 800');
    expect(r.screen).toBe('382 × 830 @3x');
    expect(r.posture).toBe('not available');
    expect(r.segments).toBe('not available');
    expect(r.media['horizontal-viewport-segments: 2']).toBe(false);
  });

  it('reads posture and the segment rectangles when the browser has them', () => {
    const r = readViewport(
      fakeWindow({
        navigator: { userAgent: 'x', devicePosture: { type: 'folded' } },
        viewport: {
          segments: [
            { x: 0, y: 0, width: 400, height: 600 },
            { x: 420, y: 0, width: 400, height: 600 },
          ],
        },
        matchMedia: (q: string) => ({ matches: q.includes('horizontal-viewport-segments: 2') }),
      }),
    );
    expect(r.posture).toBe('folded');
    expect(r.segments).toBe('2: 400×600 at 0,0 | 400×600 at 420,0');
    expect(r.media['horizontal-viewport-segments: 2']).toBe(true);
  });
});
