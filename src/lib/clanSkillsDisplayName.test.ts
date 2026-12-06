import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLAN_SKILLS_DISPLAY_NAME,
  normalizeClanSkillsDisplayName,
} from './clanSkillsDisplayName';

describe('normalizeClanSkillsDisplayName', () => {
  it('defaults empty values', () => {
    expect(normalizeClanSkillsDisplayName('')).toBe(DEFAULT_CLAN_SKILLS_DISPLAY_NAME);
  });

  it('trims whitespace', () => {
    expect(normalizeClanSkillsDisplayName('  Ace Ironforged ')).toBe('Ace Ironforged');
  });
});
