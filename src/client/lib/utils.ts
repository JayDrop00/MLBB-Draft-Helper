import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Lowercase and strip separators/punctuation so a query and a hero label can be
 * compared on equal footing: "xborg" matches "X.Borg", "x-borg" matches "Xborg",
 * and "yu zhong" still matches "Yu Zhong".
 */
export function normalizeSearchText(text: string): string {
  return text.toLowerCase().replace(/[\s._'-]+/g, '');
}

/** True when `query` matches the hero's display name or slug, ignoring punctuation/separators. */
export function matchesHeroQuery(hero: { name: string; slug: string }, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  return normalizeSearchText(hero.name).includes(q) || normalizeSearchText(hero.slug).includes(q);
}
