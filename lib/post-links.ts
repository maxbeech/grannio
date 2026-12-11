// Data-driven internal links between guides, state pages and cost pages, so a
// guide about Washington links to /washington and a guide about garages links
// to /cost/garage-conversion without hand-maintained lists. Pure functions over
// POSTS, STATES and ADU_TYPES: adding a post or a state needs no change here.

import { POSTS, getPost, type Post } from "./posts";
import { STATES, type StateData } from "./states";
import { ADU_TYPES } from "./cost";
import { isStateIndexable } from "./indexability";

/** National guides every state page should link to, in reading order. */
export const NATIONAL_GUIDE_SLUGS = [
  "how-much-does-an-adu-cost",
  "adu-permit-process",
  "how-to-finance-an-adu",
  "adu-size-limits-by-state",
  "adu-vs-jadu",
] as const;

/** Guides written about one state, matched on the state slug inside the guide slug. */
export function guidesForState(stateSlug: string): Post[] {
  const seen = new Set<string>();
  return POSTS.filter((p) => {
    if (seen.has(p.slug)) return false;
    const match = new RegExp(`(^|-)${stateSlug}(-|$)`).test(p.slug);
    if (match) seen.add(p.slug);
    return match;
  });
}

export function nationalGuides(): Post[] {
  return NATIONAL_GUIDE_SLUGS.map((slug) => getPost(slug)).filter((p): p is Post => p !== undefined);
}

/** Indexable state pages a guide is about (empty for national guides). */
export function statesForPost(post: Post): StateData[] {
  return STATES.filter((s) => isStateIndexable(s) && new RegExp(`(^|-)${s.slug}(-|$)`).test(post.slug));
}

const COST_TYPE_PATTERNS: { slug: string; pattern: RegExp }[] = [
  { slug: "garage-conversion", pattern: /garage/ },
  { slug: "prefab", pattern: /prefab/ },
  { slug: "jadu", pattern: /jadu|junior/ },
  { slug: "detached", pattern: /detached/ },
  { slug: "attached", pattern: /attached/ },
];

/** Cost-by-type pages that match what a guide is about. */
export function costPagesForPost(post: Post): { slug: string; label: string }[] {
  const haystack = `${post.slug} ${post.keyword}`.toLowerCase();
  return COST_TYPE_PATTERNS.filter((c) => c.pattern.test(haystack))
    .map((c) => ADU_TYPES.find((t) => t.slug === c.slug))
    .filter((t): t is NonNullable<typeof t> => t !== undefined)
    .map((t) => ({ slug: t.slug, label: t.label }));
}
