import { describe, expect, it } from 'vitest';
import {
  XP_FOR_99,
  levelFromXp,
  progressToNextLevel,
  xpForLevel,
  xpRemainingTo99,
} from './osrsExperience';

describe('osrsExperience', () => {
  it('matches wiki XP thresholds for key levels', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(83);
    expect(xpForLevel(50)).toBe(101_333);
    expect(xpForLevel(92)).toBe(6_517_253);
    expect(xpForLevel(99)).toBe(XP_FOR_99);
    expect(xpForLevel(99)).toBe(13_034_431);
  });

  it('resolves levels from XP', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(82)).toBe(1);
    expect(levelFromXp(83)).toBe(2);
    expect(levelFromXp(6_517_253)).toBe(92);
    expect(levelFromXp(13_034_430)).toBe(98);
    expect(levelFromXp(13_034_431)).toBe(99);
  });

  it('computes progress within a level', () => {
    const mid = progressToNextLevel(83 + 40);
    expect(mid.virtualLevel).toBe(2);
    expect(mid.progress01).toBeGreaterThan(0);
    expect(mid.progress01).toBeLessThan(1);
  });

  it('reports remaining XP to 99', () => {
    expect(xpRemainingTo99(0)).toBe(XP_FOR_99);
    expect(xpRemainingTo99(XP_FOR_99)).toBe(0);
    expect(xpRemainingTo99(XP_FOR_99 + 1_000_000)).toBe(0);
  });
});
