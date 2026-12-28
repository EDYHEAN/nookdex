import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { postStage } from "@/components/BlogHero";
import { WidePage } from "@/components/WidePage";
import { ShopHero } from "@/components/shop/ShopHero";
import s from "@/components/shop/Shop.module.css";
import { allPosts, faqOf, formatDate, postBySlug, relatedPosts, renderPost, translationOf } from "@/lib/blog";
import { NO_GOOGLE } from "@/lib/googleIndex";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import blog from "@/components/Blog.module.css";

// Every post is known at build time (the routine's commit redeploys the site): an unknown slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return allPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = postBySlug((await params).slug);
  if (!post) return {};
  const other = translationOf(post);
  return {
    title: `${post.title} · ${SITE_NAME}`,
    description: post.description,
    keywords: post.tags,
    robots: NO_GOOGLE,
    alternates: {
      canonical: `/blog/${post.slug}`,
      languages: other ? { [post.lang]: `/blog/${post.slug}`, [other.lang]: `/blog/${other.slug}` } : undefined,
    },
    openGraph: {
      // drawn by og.png/route.tsx, next to this page
      images: [{ url: `/blog/${post.slug}/og.png`, width: 1200, height: 630, alt: post.title }],
      type: "article",
      url: `/blog/${post.slug}`,
      siteName: SITE_NAME,
      title: post.title,
      description: post.description,
      publishedTime: post.date,
      locale: post.lang === "fr" ? "fr_FR" : "en_GB",
      tags: post.tags,
    },
  };
}

const ld = (data: object) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;

/**
 * One post, in the shop pages' shell (WidePage shop, drawn without the room, Johan 2026-11-01): its title and the first
 * card it shows under the lamp, then the text on paper, a readable column. Its language is its own, whatever the visitor's;
 * the bar's « FR | EN » switch leads to its twin (same `key`).
 */
export default async function BlogPost({ params }: PageProps<"/blog/[slug]">) {
  const post = postBySlug((await params).slug);
  if (!post) notFound();
  const en = post.lang === "en";
  const t = (fr: string, english: string) => (en ? english : fr);
  const other = translationOf(post);
  const url = `${SITE_URL}/blog/${post.slug}`;
  const faq = faqOf(post);
  const more = relatedPosts(post);
  return (
    <WidePage
      en={en}
      shop="/blog"
      alt={other ? { href: `/blog/${other.slug}`, label: other.title } : null}
      crumbs={[
        { href: "/blog", label: "Blog" },
        { href: `/blog/${post.slug}`, label: post.title },
      ]}
      hero={
        <ShopHero
          head={
            <>
              <p className={s.eyebrow}>
                {/* one text: the eyebrow is a flex row */}
                {`${formatDate(post.date, post.lang)} · ${t(`${post.minutes} min de lecture`, `${post.minutes} min read`)}`}
              </p>
              <h1 className={blog.postTitle}>{post.title}</h1>
              {post.tags.length > 0 && (
                <ul className={blog.heroTags} aria-label={t("Thèmes", "Topics")}>
                  {post.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              )}
            </>
          }
          stage={await postStage(post)}
        />
      }
    >
      {/* Structured data: search engines and AI answers read the article, where it sits, and its questions */}
      {ld({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        datePublished: post.date,
        dateModified: post.date,
        inLanguage: post.lang,
        keywords: post.tags.join(", "),
        url,
        mainEntityOfPage: url,
        image: `${url}/og.png`,
        author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
      })}
      {ld({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      })}
      {faq.length > 0 &&
        ld({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          inLanguage: post.lang,
          mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        })}

      <div className={`${blog.body} ${blog.column}`} lang={post.lang} dangerouslySetInnerHTML={{ __html: await renderPost(post) }} />

      {/* the desk, after the post: green */}
      <div className={`${s.app} ${blog.column}`}>
        <p>{t("Coche tes cartes et suis leur cote chaque jour, sur ton bureau.", "Tick your cards and follow their value every day, on your desk.")}</p>
        <Link prefetch={false} href={en ? "/en" : "/"} className={`${s.btn} ${s.green}`}>
          {t(`Range tes cartes sur le bureau ${SITE_NAME} ▶`, `Track your cards on the ${SITE_NAME} desk ▶`)}
        </Link>
      </div>

      {more.length > 0 && (
        <nav className={blog.more} aria-label={t("À lire aussi", "Read next")}>
          <h2>{t("À lire aussi", "Read next")}</h2>
          <ul className={blog.list}>
            {more.map((p) => (
              <li key={p.slug}>
                <Link prefetch={false} href={`/blog/${p.slug}`} className={blog.note}>
                  <time dateTime={p.date}>{formatDate(p.date, p.lang)}</time>
                  <b>{p.title}</b>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <p>
        <Link prefetch={false} href="/blog">{t("← tous les articles", "← all posts")}</Link>
      </p>
    </WidePage>
  );
}
