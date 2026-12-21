import { describe, expect, it } from 'vitest';
import { matchesHeroQuery, normalizeSearchText } from '../../src/client/lib/utils';

describe('hero search matching (punctuation-insensitive)', () => {
  const xborg = { name: 'X.Borg', slug: 'x-borg' };
  const yuZhong = { name: 'Yu Zhong', slug: 'yu-zhong' };
  const change = { name: "Chang'e", slug: 'change' };

  it('normalizes case, spaces, dots, underscores and hyphens', () => {
    expect(normalizeSearchText('X.Borg')).toBe('xborg');
    expect(normalizeSearchText('x-borg')).toBe('xborg');
    expect(normalizeSearchText('Yu Zhong')).toBe('yuzhong');
    expect(normalizeSearchText("Chang'e")).toBe('change');
  });

  it('finds X.Borg by every spelling a coach might type', () => {
    expect(matchesHeroQuery(xborg, 'xborg')).toBe(true);
    expect(matchesHeroQuery(xborg, 'Xborg')).toBe(true);
    expect(matchesHeroQuery(xborg, 'x.borg')).toBe(true);
    expect(matchesHeroQuery(xborg, 'x-borg')).toBe(true);
    expect(matchesHeroQuery(xborg, 'X. Borg')).toBe(true);
    expect(matchesHeroQuery(xborg, 'borg')).toBe(true);
  });

  it('still matches ordinary names and multi-word names', () => {
    expect(matchesHeroQuery(yuZhong, 'yu zhong')).toBe(true);
    expect(matchesHeroQuery(yuZhong, 'zhong')).toBe(true);
    expect(matchesHeroQuery(change, 'change')).toBe(true);
    expect(matchesHeroQuery(change, "chang'e")).toBe(true);
  });

  it('rejects non-matches and treats an empty query as match-all', () => {
    expect(matchesHeroQuery(xborg, 'layla')).toBe(false);
    expect(matchesHeroQuery(xborg, 'zzz')).toBe(false);
    expect(matchesHeroQuery(xborg, '')).toBe(true);
    expect(matchesHeroQuery(xborg, '   ')).toBe(true);
  });
});
