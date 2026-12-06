/** Tests xpThisMonth, the side panel's monthly XP line. */
import { describe, expect, it } from 'vitest';
import { xpThisMonth } from './sideTabs';

describe('xpThisMonth', () => {
  it('shows a dash, not "to go", when WOM did not return the monthly gain', () => {
    expect(
      xpThisMonth({ known: false, monthlyXp: 0, xpRequired: 500000, meetsRequirement: false }),
    ).toEqual({
      value: '—',
      tone: undefined,
    });
  });

  it('shows what is left when the gain is known and short', () => {
    expect(
      xpThisMonth({ known: true, monthlyXp: 200000, xpRequired: 500000, meetsRequirement: false }),
    ).toEqual({
      value: '300K to go',
      tone: 'warn',
    });
  });

  it('ticks a met requirement, including from an older API without `known`', () => {
    expect(xpThisMonth({ monthlyXp: 2888871, xpRequired: 500000, meetsRequirement: true })).toEqual(
      {
        value: '✓ 2.9M',
        tone: 'good',
      },
    );
  });
});
