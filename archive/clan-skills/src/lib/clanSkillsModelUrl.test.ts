import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLAN_SKILLS_MODEL_URL,
  formatClanSkillsModelBytes,
  normalizeClanSkillsModelPath,
  resolveClanSkillsModelUrl,
} from './clanSkillsModelUrl';

describe('clanSkillsModelUrl', () => {
  it('normalizes API model paths only', () => {
    expect(normalizeClanSkillsModelPath(null)).toBeNull();
    expect(normalizeClanSkillsModelPath('/clan/xp-race/model?v=1')).toBe('/clan/xp-race/model?v=1');
    expect(normalizeClanSkillsModelPath('https://evil.example/x.glb')).toBeNull();
    expect(normalizeClanSkillsModelPath('/clan-skills/yume-itai.glb')).toBeNull();
  });

  it('resolves custom paths against the API base', () => {
    expect(resolveClanSkillsModelUrl(null, 'https://api.example.com')).toBe(
      DEFAULT_CLAN_SKILLS_MODEL_URL,
    );
    expect(resolveClanSkillsModelUrl('/clan/xp-race/model?v=abc', 'https://api.example.com/')).toBe(
      'https://api.example.com/clan/xp-race/model?v=abc',
    );
  });

  it('formats byte sizes', () => {
    expect(formatClanSkillsModelBytes(null)).toBe('—');
    expect(formatClanSkillsModelBytes(512)).toBe('512 B');
    expect(formatClanSkillsModelBytes(2048)).toBe('2.0 KB');
    expect(formatClanSkillsModelBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
