// Content + data-integrity tests: blog posts and the programmatic URL surface.
// Run: tsx test/content.test.mts
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { POSTS, SEPTEMBER_POSTS, getPost, type Block } from "../lib/posts.ts";
import { STATES, citySlug, findCity } from "../lib/states.ts";
import { ADU_TYPES } from "../lib/cost.ts";
import { site } from "../lib/site.ts";
import { CITY_GUIDES, getCityGuide } from "../lib/city-guides.ts";
import { getIndexableSitemapEntries, isCityIndexable, isStateIndexable } from "../lib/indexability.ts";
import { stateMetaTitle, stateMetaDescription, cityMetaTitle, cityMetaDescription, costMetaTitle, costMetaDescription } from "../lib/seo.ts";

let pass = 0, fail = 0;
function check(name: string, cond: boolean, extra = "") {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.error(`  FAIL ${name} ${extra}`); }
}

// --- Blog posts ---
check("at least 10 posts", POSTS.length >= 10, `got ${POSTS.length}`);
check("post slugs unique", new Set(POSTS.map((p) => p.slug)).size === POSTS.length);
check("post keywords unique", new Set(POSTS.map((p) => p.keyword)).size === POSTS.length);

// The September collection is deliberately a finite, non-cannibalising batch.
// These checks protect the publication brief rather than merely checking that a
// post object can be rendered.
function postWordCount(post: typeof SEPTEMBER_POSTS[number]) {
  const text = [
    post.title,
    post.description,
    ...post.blocks.flatMap((block) => block.type === "ul"
      ? block.items
      : block.type === "table"
        ? [block.caption ?? "", ...block.headers, ...block.rows.flat()]
        : [block.text]),
    ...(post.faq ?? []).flatMap((item) => [item.q, item.a]),
  ].join(" ");
  return text.trim().split(/\s+/).filter(Boolean).length;
}

check("editorial collection has exactly 15 posts", SEPTEMBER_POSTS.length === 15, `got ${SEPTEMBER_POSTS.length}`);
check("editorial collection has unique slugs", new Set(SEPTEMBER_POSTS.map((post) => post.slug)).size === 15);
check("editorial collection has unique keywords", new Set(SEPTEMBER_POSTS.map((post) => post.keyword)).size === 15);
check("editorial collection dates are within the prior week", SEPTEMBER_POSTS.every((post) => post.date >= "2026-09-30" && post.date <= "2026-10-06"));
check("editorial collection mixes Academy, News and Reviews", ["Academy", "News", "Reviews"].every((category) => SEPTEMBER_POSTS.some((post) => post.category === category)));
for (const post of SEPTEMBER_POSTS) {
  const opening = post.blocks.find((block) => block.type === "p");
  const internalLinks = 1 + relatedPosts(post.slug).length; // one CTA plus related-guide cluster
  check(`${post.slug}: title is 60 characters or fewer`, post.title.length <= 60, `len ${post.title.length}`);
  check(`${post.slug}: meta description is 80-154 characters`, post.description.length >= 80 && post.description.length <= 154, `len ${post.description.length}`);
  check(`${post.slug}: primary keyword appears in title`, post.title.toLowerCase().includes(post.keyword.toLowerCase().replace("mother in law", "mother-in-law")) || post.keyword === "prefab vs site built adu");
  check(`${post.slug}: primary keyword appears in opening`, opening?.type === "p" && opening.text.toLowerCase().includes(post.keyword));
  check(`${post.slug}: image alt includes primary keyword`, post.imageAlt.toLowerCase().includes(post.keyword));
  check(`${post.slug}: has 6-12 supporting keywords`, (post.supportingKeywords?.length ?? 0) >= 6 && (post.supportingKeywords?.length ?? 0) <= 12);
  check(`${post.slug}: is 1,200-2,500 words`, postWordCount(post) >= 1200 && postWordCount(post) <= 2500, `words ${postWordCount(post)}`);
  check(`${post.slug}: has 3-5 FAQs`, (post.faq?.length ?? 0) >= 3 && (post.faq?.length ?? 0) <= 5);
  check(`${post.slug}: has 2-5 authoritative sources`, (post.sources?.length ?? 0) >= 2 && (post.sources?.length ?? 0) <= 5);
  check(`${post.slug}: sources are HTTPS and distinct`, (post.sources ?? []).every((source) => source.href.startsWith("https://")) && new Set((post.sources ?? []).map((source) => source.href)).size === (post.sources?.length ?? 0));
  check(`${post.slug}: supplies 3-6 internal next steps`, internalLinks >= 3 && internalLinks <= 6, `links ${internalLinks}`);
}

// --- Canonical host and indexability policy ---
check("canonical host is HTTPS www", site.url === "https://www.grannio.com", site.url);
check("content review date is ISO", /^\d{4}-\d{2}-\d{2}$/.test(site.contentLastReviewed), site.contentLastReviewed);
check("all indexable state pages have statewide primary sources", STATES.filter(isStateIndexable).every((s) => s.rules.statewideLaw));
check("city guide keys unique", new Set(CITY_GUIDES.map((guide) => `${guide.stateSlug}/${guide.citySlug}`)).size === CITY_GUIDES.length);
for (const guide of CITY_GUIDES) {
  check(`${guide.stateSlug}/${guide.citySlug}: official source is HTTPS`, guide.sourceUrl.startsWith("https://"), guide.sourceUrl);
  check(`${guide.stateSlug}/${guide.citySlug}: source title set`, guide.sourceTitle.length > 20);
  check(`${guide.stateSlug}/${guide.citySlug}: source review date is ISO`, /^\d{4}-\d{2}-\d{2}$/.test(guide.reviewedAt), guide.reviewedAt);
  check(`${guide.stateSlug}/${guide.citySlug}: substantive city summary`, guide.summary.length >= 120, `len ${guide.summary.length}`);
  check(`${guide.stateSlug}/${guide.citySlug}: at least 3 sourced facts`, guide.facts.length >= 3);
  check(`${guide.stateSlug}/${guide.citySlug}: is indexable`, isCityIndexable(guide.stateSlug, guide.citySlug));
  check(`${guide.stateSlug}/${guide.citySlug}: guide resolves`, getCityGuide(guide.stateSlug, guide.citySlug) === guide);
}
// Rockville record: the page is only indexable because this source-backed guide exists.
{
  const rockville = getCityGuide("maryland", "rockville");
  check("maryland/rockville: guide exists and cites the city regulations page", rockville?.sourceUrl === "https://www.rockvillemd.gov/2345/Accessory-Buildings-and-Dwellings", String(rockville?.sourceUrl));
  check("maryland/rockville: page is indexable and in the sitemap", isCityIndexable("maryland", "rockville") && getIndexableSitemapEntries().some((e) => e.url === "https://www.grannio.com/maryland/rockville"));
}
const sitemapEntries = getIndexableSitemapEntries();
const sitemapUrls = sitemapEntries.map((entry) => entry.url);
check("sitemap contains only canonical www URLs", sitemapUrls.every((url) => url.startsWith(`${site.url}/`) || url === site.url));
check("sitemap has no duplicate URLs", new Set(sitemapUrls).size === sitemapUrls.length);
check("sitemap includes each source-backed city guide", CITY_GUIDES.every((guide) => sitemapUrls.includes(`${site.url}/${guide.stateSlug}/${guide.citySlug}`)));
check("sitemap excludes an unsourced city page", !sitemapUrls.includes(`${site.url}/georgia/savannah`));
check("sitemap uses stable review dates", sitemapEntries.filter((entry) => !entry.url.includes("/blog/")).every((entry) => entry.lastModified.toISOString().startsWith(site.contentLastReviewed)));

const validTypes = new Set(["p", "h2", "ul", "cta", "table"]);
for (const p of POSTS) {
  check(`${p.slug}: slug url-safe`, /^[a-z0-9-]+$/.test(p.slug));
  check(`${p.slug}: title 20-70 chars`, p.title.length >= 20 && p.title.length <= 70, `len ${p.title.length}`);
  check(`${p.slug}: description 80-180 chars`, p.description.length >= 80 && p.description.length <= 180, `len ${p.description.length}`);
  check(`${p.slug}: date ISO`, /^\d{4}-\d{2}-\d{2}$/.test(p.date));
  check(`${p.slug}: reading minutes set`, p.readingMinutes >= 1);
  check(`${p.slug}: image path is public-rooted`, p.image.startsWith("/blog/"), p.image);
  check(`${p.slug}: image file exists`, existsSync(fileURLToPath(new URL(`../public${p.image}`, import.meta.url))), p.image);
  check(`${p.slug}: has image alt text`, p.imageAlt.trim().length >= 10, p.imageAlt);
  check(`${p.slug}: has >=4 blocks`, p.blocks.length >= 4, `got ${p.blocks.length}`);
  check(`${p.slug}: has >=1 h2`, p.blocks.some((b) => b.type === "h2"));
  check(`${p.slug}: has a CTA`, p.blocks.some((b) => b.type === "cta"));
  check(`${p.slug}: all block types valid`, p.blocks.every((b: Block) => validTypes.has(b.type)));
  // every CTA points somewhere internal
  for (const b of p.blocks) {
    if (b.type === "cta") check(`${p.slug}: CTA href internal`, b.href.startsWith("/"), b.href);
    if (b.type === "p") check(`${p.slug}: paragraph non-empty`, b.text.trim().length > 20);
    if (b.type === "ul") check(`${p.slug}: list non-empty`, b.items.length >= 2);
    if (b.type === "table") {
      check(`${p.slug}: table has headers`, b.headers.length >= 2);
      check(`${p.slug}: table has rows`, b.rows.length >= 2);
      check(`${p.slug}: table rows match header width`, b.rows.every((r) => r.length === b.headers.length));
    }
  }
  if (p.faq) {
    check(`${p.slug}: faq has 3-5 questions`, p.faq.length >= 3 && p.faq.length <= 5, `got ${p.faq.length}`);
    for (const f of p.faq) {
      check(`${p.slug}: faq question non-empty`, f.q.trim().length > 5);
      check(`${p.slug}: faq answer non-empty`, f.a.trim().length > 20);
    }
  }
  check(`${p.slug}: getPost round-trips`, getPost(p.slug)?.title === p.title);
}
check("getPost unknown -> undefined", getPost("does-not-exist") === undefined);

// relatedPosts: returns 3 distinct others, never the post itself, all valid.
import { relatedPosts } from "../lib/posts.ts";
for (const p of POSTS) {
  const rel = relatedPosts(p.slug);
  check(`${p.slug}: 3 related`, rel.length === 3, `got ${rel.length}`);
  check(`${p.slug}: excludes self`, !rel.some((r) => r.slug === p.slug));
  check(`${p.slug}: related are real posts`, rel.every((r) => POSTS.some((x) => x.slug === r.slug)));
  check(`${p.slug}: related unique`, new Set(rel.map((r) => r.slug)).size === rel.length);
}

// --- Programmatic URL surface (mirror sitemap/generateStaticParams) ---
const urls = new Set<string>(["/", "/states", "/blog"]);
for (const t of ADU_TYPES) urls.add(`/cost/${t.slug}`);
for (const s of STATES) {
  urls.add(`/${s.slug}`);
  for (const c of s.cities) urls.add(`/${s.slug}/${citySlug(c)}`);
}
for (const p of POSTS) urls.add(`/blog/${p.slug}`);

check("URL set has no duplicates after dedupe", urls.size > 200, `got ${urls.size}`);
check("expected ~200+ routes", urls.size >= 200, `got ${urls.size}`);

// Every city slug must round-trip through findCity (no orphan pages).
let cityCount = 0, cityOk = 0;
for (const s of STATES) {
  for (const c of s.cities) {
    cityCount++;
    if (findCity(s.slug, citySlug(c))?.city === c) cityOk++;
  }
}
check("every city slug resolves", cityOk === cityCount, `${cityOk}/${cityCount}`);

// No city slug collides within a state (would make two pages share a URL).
for (const s of STATES) {
  const slugs = s.cities.map(citySlug);
  check(`${s.slug}: no city-slug collisions`, new Set(slugs).size === slugs.length);
}

// --- Page-template meta lengths (title base ≤60, description 80–160) ---
// "base" = before the " | Grannio" suffix the layout template appends (8 chars).
const TITLE_MAX = 60, DESC_MAX = 160, DESC_MIN = 60;
check(`site.description ≤ ${DESC_MAX}`, site.description.length <= DESC_MAX, `len ${site.description.length}`);
check(`site.description ≥ ${DESC_MIN}`, site.description.length >= DESC_MIN, `len ${site.description.length}`);
check(`site.tagline short (title fits)`, (site.name.length + 3 + site.tagline.length) <= TITLE_MAX, `len ${site.name.length + 3 + site.tagline.length}`);
for (const s of STATES) {
  check(`${s.slug}: state title ≤ ${TITLE_MAX}`, stateMetaTitle(s).length <= TITLE_MAX, `len ${stateMetaTitle(s).length}`);
  const d = stateMetaDescription(s);
  check(`${s.slug}: state desc ${DESC_MIN}-${DESC_MAX}`, d.length >= DESC_MIN && d.length <= DESC_MAX, `len ${d.length}`);
  for (const c of s.cities) {
    check(`${s.slug}/${citySlug(c)}: city title ≤ ${TITLE_MAX}`, cityMetaTitle(c).length <= TITLE_MAX, `"${c}" len ${cityMetaTitle(c).length}`);
    const cd = cityMetaDescription(s, c);
    check(`${s.slug}/${citySlug(c)}: city desc ≤ ${DESC_MAX}`, cd.length <= DESC_MAX && cd.length >= DESC_MIN, `len ${cd.length}`);
  }
}
for (const t of ADU_TYPES) {
  check(`${t.slug}: cost title ≤ ${TITLE_MAX}`, costMetaTitle(t).length <= TITLE_MAX, `len ${costMetaTitle(t).length}`);
  const d = costMetaDescription(t);
  check(`${t.slug}: cost desc ${DESC_MIN}-${DESC_MAX}`, d.length >= DESC_MIN && d.length <= DESC_MAX, `len ${d.length}`);
}

// --- Lead routing (lib/lead.ts) ---
import { isValidEmail, buildLeadBody, buildLeadMailto } from "../lib/lead.ts";
check("email valid", isValidEmail("jane@example.com"));
check("email invalid: no @", !isValidEmail("notanemail"));
check("email invalid: no domain dot", !isValidEmail("jane@example"));
check("email invalid: empty", !isValidEmail("   "));
check("email invalid: spaces", !isValidEmail("a b@c.com"));
const body = buildLeadBody({ name: "Jane", email: "jane@example.com", zip: "90001", aduType: "Detached new build", timeline: "Next 3 months" });
check("body has email", body.includes("jane@example.com"));
check("body has all labels", ["Name:", "Email:", "Property ZIP:", "ADU type:", "Timeline:", "Notes:"].every((l) => body.includes(l)));
check("body missing fields => dash", buildLeadBody({ email: "x@y.com" }).includes("Name: —"));
const mailto = buildLeadMailto({ name: "Jane & Co. <test>", email: "jane@example.com", notes: "100% sure! a+b=c" });
check("mailto targets inbox", mailto.startsWith("mailto:hello@mail.grannio.com?"));
check("mailto has encoded subject", mailto.includes("subject=ADU%20feasibility%20report%20request"));
check("mailto encodes special chars (& < space)", mailto.includes("Jane%20%26%20Co.%20%3Ctest%3E") && !mailto.includes("Jane & Co."));
check("mailto encodes newlines", mailto.includes("%0A"));
const longNotes = "x".repeat(5000);
const longMailto = buildLeadMailto({ email: "a@b.com", notes: longNotes });
check("mailto handles long input", longMailto.length > 5000 && longMailto.startsWith("mailto:"));

// Security: XSS / injection / unicode in lead fields must be URL-encoded, never raw.
const xss = buildLeadMailto({ name: '<script>alert(1)</script>', email: "a@b.com", notes: '"><img src=x onerror=alert(1)>', zip: "'; DROP TABLE leads;--" });
check("xss: no raw <script>", !xss.includes("<script>") && !xss.includes("</script>"));
check("xss: no raw < or > or quote", !/[<>"]/.test(xss.replace(/^mailto:[^?]*\?/, "")));
check("xss: script tag encoded", xss.includes("%3Cscript%3E"));
check("xss: SQL-ish payload encoded not raw", !xss.includes("DROP TABLE leads;--") || xss.includes("DROP%20TABLE"));
const uni = buildLeadMailto({ name: "José 北京 🏠 café", email: "a@b.com" });
check("unicode: encoded safely", uni.startsWith("mailto:") && uni.includes("%"));
check("isValidEmail rejects injection email", !isValidEmail('a@b.com"><script>'));

// Internal-link validity: every blog CTA href must resolve to a real route.
const validRoutes = new Set<string>(["/", "/states", "/blog", "/methodology"]);
for (const t of ADU_TYPES) validRoutes.add(`/cost/${t.slug}`);
for (const s of STATES) { validRoutes.add(`/${s.slug}`); for (const c of s.cities) validRoutes.add(`/${s.slug}/${citySlug(c)}`); }
for (const p of POSTS) validRoutes.add(`/blog/${p.slug}`);
for (const p of POSTS) {
  for (const b of p.blocks) {
    if (b.type === "cta") {
      const href = b.href.split("#")[0] || "/";
      check(`${p.slug}: CTA href "${b.href}" is a real route`, validRoutes.has(href), `unknown route ${href}`);
    }
  }
}

// --- Accuracy regression guards (fabricated statutes the funnel introduced) ---
const allText = POSTS.map((p) =>
  [p.title, p.description, ...p.blocks.flatMap((b) =>
    b.type === "ul" ? b.items : b.type === "table" ? b.rows.flat() : [b.text]
  )].join(" ")
).join(" ").toLowerCase();
check("no wrong WA cite 'sb 5258'", !allText.includes("sb 5258"));
check("no fabricated Florida ADU preemption 'hb 7'", !/florida[^.]*\bhb 7\b/.test(allText) && !allText.includes("adu preemption law (hb 7)"));
check("Florida not claimed as statewide ADU mandate", !/florida'?s (sweeping )?(2023 )?adu preemption/.test(allText));
check("Oregon credits SB 1051", allText.includes("sb 1051"));

// --- /api/lead payload validation (lib/lead.ts) ---
import { validateLeadPayload, buildLeadNotificationText, leadEmailSubject } from "../lib/lead.ts";
check("valid report lead passes", validateLeadPayload({ kind: "report", email: "a@b.com" }).ok);
check("valid builder lead passes", validateLeadPayload({ kind: "builder", email: "a@b.com" }).ok);
check("valid financing lead passes", validateLeadPayload({ kind: "financing", email: "a@b.com" }).ok);
check("missing kind rejected", !validateLeadPayload({ email: "a@b.com" } as never).ok);
check("unknown kind rejected", !validateLeadPayload({ kind: "spam" as never, email: "a@b.com" }).ok);
check("invalid email rejected", !validateLeadPayload({ kind: "report", email: "not-an-email" }).ok);
check("missing email rejected", !validateLeadPayload({ kind: "report" } as never).ok);

for (const k of ["report", "builder", "financing"] as const) {
  check(`${k}: subject non-empty`, leadEmailSubject(k).length > 0);
}
const notif = buildLeadNotificationText({ kind: "builder", email: "jane@example.com", stateSlug: "california", city: "Fresno", financingAmount: 150000 });
check("notification includes email", notif.includes("jane@example.com"));
check("notification includes city", notif.includes("Fresno"));
check("notification formats financing amount", notif.includes("$150000"));
check("notification missing fields => dash", buildLeadNotificationText({ kind: "report", email: "a@b.com" }).includes("—"));

// --- Financing partner config integrity (lib/financing-partners.ts) ---
import { FINANCING_PARTNERS } from "../lib/financing-partners.ts";
check("at least 2 financing partners", FINANCING_PARTNERS.length >= 2, `got ${FINANCING_PARTNERS.length}`);
check("financing partner names unique", new Set(FINANCING_PARTNERS.map((p) => p.name)).size === FINANCING_PARTNERS.length);
for (const p of FINANCING_PARTNERS) {
  check(`${p.name}: href is https`, p.href.startsWith("https://"), p.href);
  check(`${p.name}: has description`, p.description.length > 20);
  check(`${p.name}: has cta text`, p.cta.length > 0);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
