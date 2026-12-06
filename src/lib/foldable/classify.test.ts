/**
 * foldable/classify: inner vs outer display detection from window shape, posture, segments and the
 * override.
 */

import { describe, expect, it } from 'vitest';
import { classify, isDisplaySwitch, type FoldInput, type Reading } from './classify';

const touch = (width: number, height: number, extra: Partial<FoldInput> = {}): FoldInput => ({
  width,
  height,
  coarse: true,
  posture: null,
  segments: null,
  override: 'auto',
  knownFoldable: false,
  ...extra,
});

describe('classify: first visit, by shape', () => {
  it.each([
    ['iPhone Duo inner portrait', 669, 867],
    ['iPhone Duo inner landscape (Safari)', 951, 585],
    ['iPhone Duo inner landscape (Vivaldi)', 951, 497],
    ['Galaxy Z Fold5 inner', 690, 829],
    ['Galaxy Z Fold6 inner', 619, 720],
    ['Galaxy Z Fold7 inner', 984, 1092],
    ['Pixel 9 Pro Fold inner', 836, 842],
    ['Pixel 10 Pro Fold inner', 692, 717],
    ['Surface Duo spanned', 1114, 720],
  ])('%s (%i × %i) is an inner display', (_n, w, h) => {
    expect(classify(touch(w, h))).toMatchObject({ display: 'inner', confidence: 'shape' });
  });

  it.each([
    ['phone portrait', 390, 844],
    ['phone landscape', 932, 430],
    ['iPad mini portrait', 744, 1133],
    ['iPad landscape', 1366, 1024],
    ['Duo outer, never seen unfolded', 382, 580],
  ])('%s (%i × %i) is not treated as a foldable', (_n, w, h) => {
    expect(classify(touch(w, h)).display).toBe('none');
  });

  it('ignores a desktop window with a fine pointer at an inner-display size', () => {
    expect(classify(touch(951, 585, { coarse: false })).display).toBe('none');
  });
});

describe('classify: stronger evidence', () => {
  it('a device seen switching displays gets outer on its cover screen', () => {
    expect(classify(touch(382, 580, { knownFoldable: true }))).toMatchObject({
      display: 'outer',
      confidence: 'observed',
    });
  });

  it('a folded posture is proof, and reads as half-folded', () => {
    expect(classify(touch(951, 585, { posture: 'folded' }))).toMatchObject({
      display: 'inner',
      posture: 'half-folded',
      confidence: 'api',
    });
  });

  it('a continuous posture alone is not proof (any iPhone with the flag reports it)', () => {
    expect(classify(touch(390, 844, { posture: 'continuous' }))).toMatchObject({
      display: 'none',
      posture: 'flat',
    });
  });

  it('two viewport segments are proof', () => {
    expect(classify(touch(1114, 720, { segments: 2 })).confidence).toBe('api');
  });

  it('override off beats everything; override on works without a touch pointer', () => {
    expect(classify(touch(951, 585, { override: 'off', posture: 'folded' })).display).toBe('none');
    expect(classify(touch(951, 585, { override: 'on', coarse: false }))).toMatchObject({
      display: 'inner',
      confidence: 'override',
    });
    expect(classify(touch(382, 580, { override: 'on' })).display).toBe('outer');
  });

  it('reports width class and orientation', () => {
    expect(classify(touch(669, 867))).toMatchObject({
      widthClass: 'medium',
      orientation: 'portrait',
    });
    expect(classify(touch(951, 585))).toMatchObject({
      widthClass: 'expanded',
      orientation: 'landscape',
    });
    expect(classify(touch(382, 580)).widthClass).toBe('compact');
  });
});

describe('isDisplaySwitch', () => {
  const r = (width: number, height: number): Reading => ({ width, height, coarse: true });

  it('outer to inner on the Duo is a switch, both ways', () => {
    expect(isDisplaySwitch(r(382, 580), r(669, 867))).toBe(true);
    expect(isDisplaySwitch(r(951, 585), r(382, 580))).toBe(true);
  });

  it('a rotation is not a switch', () => {
    expect(isDisplaySwitch(r(669, 867), r(951, 585))).toBe(false);
    expect(isDisplaySwitch(r(390, 844), r(844, 390))).toBe(false);
  });

  it('small size changes and iPad split view are not switches', () => {
    expect(isDisplaySwitch(r(390, 844), r(390, 760))).toBe(false);
    expect(isDisplaySwitch(r(1024, 1366), r(507, 1366))).toBe(false);
  });

  it('needs a touch pointer', () => {
    expect(
      isDisplaySwitch(
        { width: 382, height: 580, coarse: false },
        { width: 669, height: 867, coarse: false },
      ),
    ).toBe(false);
  });
});
