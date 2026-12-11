// Internal-link helpers: state guides, national guides, cost-page matches.
// Run: tsx test/post-links.test.mts
import { POSTS, getPost } from "../lib/posts.ts";
import { isStateIndexable } from "../lib/indexability.ts";
import { costPagesForPost, guidesForState, nationalGuides, statesForPost, NATIONAL_GUIDE_SLUGS } from "../lib/post-links.ts";

let pass = 0, fail = 0;
function check(name: string, cond: boolean, extra = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.error(`  FAIL ${name} ${extra}`); }
}

check("every national guide slug exists", nationalGuides().length === NATIONAL_GUIDE_SLUGS.length);
check("washington has its own guide", guidesForState("washington").some((p) => p.slug === "washington-state-adu-rules"));
check("state guide matching does not leak (virginia != west-virginia)", guidesForState("virginia").every((p) => /(^|-)virginia(-|$)/.test(p.slug)));
const wa = getPost("washington-state-adu-rules")!;
check("a washington guide links to the washington state page", statesForPost(wa).some((s) => s.slug === "washington"));
for (const p of statesForPost(getPost("oregon-adu-laws")!)) check(`state link for ${p.slug} is indexable`, isStateIndexable(p));
check("garage guide maps to the garage cost page", costPagesForPost(getPost("garage-to-adu-conversion-cost")!).some((c) => c.slug === "garage-conversion"));
check("jadu guide maps to the jadu cost page", costPagesForPost(getPost("adu-vs-jadu")!).some((c) => c.slug === "jadu"));
check("every matched cost page is a real type", POSTS.every((p) => costPagesForPost(p).every((c) => c.label.length > 0)));
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
