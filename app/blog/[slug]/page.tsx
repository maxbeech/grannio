import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { POSTS, getPost, relatedPosts, type Block } from "@/lib/posts";
import { breadcrumbLd } from "@/lib/seo";
import { costPagesForPost, statesForPost } from "@/lib/post-links";
import { site } from "@/lib/site";

// ISR: prerendered at build and revalidated weekly (604800s) — keeps pages on
// the ISR cache while staying fresh if data changes.
export const revalidate = 604800;

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `${site.url}/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `${site.url}/blog/${post.slug}`,
      type: "article",
      images: [{ url: `${site.url}${post.image}`, width: 1200, height: 800, alt: post.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [{ url: `${site.url}${post.image}`, alt: post.imageAlt }],
    },
  };
}

function renderBlock(block: Block, i: number) {
  switch (block.type) {
    case "h2":
      return <h2 key={i} id={`section-${i}`} className="scroll-mt-6 mt-8 text-xl font-semibold text-slate-900">{block.text}</h2>;
    case "ul":
      return (
        <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5 text-slate-700">
          {block.items.map((it, k) => <li key={k}>{it}</li>)}
        </ul>
      );
    case "cta":
      return (
        <Link key={i} href={block.href} className="my-6 block rounded-xl bg-emerald-50 px-5 py-4 text-center font-medium text-emerald-800 ring-1 ring-emerald-100 hover:bg-emerald-100">
          {block.text} →
        </Link>
      );
    case "table":
      return (
        <div key={i} className="mt-6 overflow-x-auto">
          {block.caption ? <p className="mb-2 text-sm font-medium text-slate-700">{block.caption}</p> : null}
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                {block.headers.map((h, hi) => (
                  <th key={hi} className="py-2 pr-4 font-semibold text-slate-900">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, ri) => (
                <tr key={ri} className="border-b border-slate-100">
                  {row.map((cell, ci) => (
                    <td key={ci} className="py-2 pr-4 text-slate-700">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p key={i} className="mt-4 leading-relaxed text-slate-700">{block.text}</p>;
  }
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    timeRequired: `PT${post.readingMinutes}M`,
    datePublished: post.date,
    author: { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name },
    mainEntityOfPage: `${site.url}/blog/${post.slug}`,
  };

  const faqLd = post.faq && post.faq.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: post.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  } : null;
  const contents = post.blocks
    .map((block, index) => block.type === "h2" ? { text: block.text, id: `section-${index}` } : null)
    .filter((item): item is { text: string; id: string } => item !== null);

  return (
    <article className="mx-auto max-w-3xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />
      {faqLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd([
        { name: "Home", url: site.url },
        { name: "Guides", url: `${site.url}/blog` },
        { name: post.title, url: `${site.url}/blog/${post.slug}` },
      ])) }} />
      <nav className="text-sm text-slate-500">
        <Link href="/" className="hover:text-slate-900">Home</Link> <span className="px-1">/</span>
        <Link href="/blog" className="hover:text-slate-900">Guides</Link> <span className="px-1">/</span>
        <span className="text-slate-700">{post.title}</span>
      </nav>
      {post.category ? <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-emerald-700">{post.category}</p> : null}
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{post.title}</h1>
      <p className="mt-2 text-sm text-slate-500">By the Grannio editorial team · {post.readingMinutes} min read</p>
      <div className="relative mt-6 h-64 w-full overflow-hidden rounded-2xl sm:h-96">
        <Image src={post.image} alt={post.imageAlt} fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" priority />
      </div>
      {contents.length >= 3 ? (
        <nav aria-label="On this page" className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm font-semibold text-slate-900">On this page</p>
          <ol className="mt-2 space-y-1 text-sm text-emerald-800">
            {contents.map((item) => <li key={item.id}><a className="hover:underline" href={`#${item.id}`}>{item.text}</a></li>)}
          </ol>
        </nav>
      ) : null}
      <div className="mt-6">{post.blocks.map(renderBlock)}</div>
      {post.sources && post.sources.length > 0 ? (
        <section className="mt-10 border-t border-slate-200 pt-6" aria-labelledby="sources-heading">
          <h2 id="sources-heading" className="text-lg font-semibold text-slate-900">Sources and further reading</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {post.sources.map((source) => (
              <li key={source.href}>
                <a href={source.href} className="font-medium text-emerald-700 hover:underline" rel="noreferrer" target="_blank">{source.name}</a>
                <span>: {source.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="mt-10 rounded-2xl bg-slate-900 p-6 text-center text-white">
        <p className="font-semibold">Find out what your ADU will cost</p>
        <Link href="/" className="mt-3 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 font-medium text-white hover:bg-emerald-600">Open the calculator →</Link>
      </div>

      <section className="mt-10 border-t border-slate-200 pt-6">
        <h2 className="text-lg font-semibold text-slate-900">Related guides</h2>
        <ul className="mt-3 space-y-2">
          {relatedPosts(post.slug).map((rp) => (
            <li key={rp.slug}>
              <Link href={`/blog/${rp.slug}`} className="text-emerald-700 hover:underline">{rp.title}</Link>
            </li>
          ))}
        </ul>
      </section>

      {(costPagesForPost(post).length > 0 || statesForPost(post).length > 0) ? (
        <section className="mt-6" aria-label="Related calculators and state pages">
          <h2 className="text-lg font-semibold text-slate-900">Prices and rules for your state</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {statesForPost(post).map((s) => (
              <li key={s.slug}><Link href={`/${s.slug}`} className="rounded-full bg-white px-3 py-1.5 text-sm text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">{s.name} ADU rules and cost</Link></li>
            ))}
            {costPagesForPost(post).map((c) => (
              <li key={c.slug}><Link href={`/cost/${c.slug}`} className="rounded-full bg-white px-3 py-1.5 text-sm text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">{c.label} cost by state</Link></li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-6 text-xs leading-relaxed text-slate-500">{site.disclaimer}</p>
    </article>
  );
}
