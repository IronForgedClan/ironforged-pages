/** Tests the hero ember spawn and fade maths. */
import { describe, expect, it } from 'vitest';
import { emberAlpha, spawnEmber } from './HeroEmbers';

const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};

describe('embers', () => {
  it('each ember gets its own path, rising from below the frame', () => {
    const a = spawnEmber(800, 400, seq(0.1));
    const b = spawnEmber(800, 400, seq(0.9));
    expect(a.y).toBe(408);
    expect(a.vy).toBeLessThan(0);
    expect([a.x, a.vx, a.vy, a.life]).not.toEqual([b.x, b.vx, b.vy, b.life]);
  });

  it('is invisible at birth and death and lit in between', () => {
    const e = spawnEmber(800, 400, seq(0.5));
    expect(emberAlpha({ ...e, age: 0 })).toBe(0);
    expect(emberAlpha({ ...e, age: e.life })).toBe(0);
    expect(emberAlpha({ ...e, age: e.life * 0.3 })).toBeGreaterThan(0.4);
  });
});
