import type { Metadata } from "next";
import { inShops } from "./amazon";
import { type PageLang, SET_PAGES_ROOT, setBySlug } from "./setPath";
import type { CatalogSet } from "./types";

/**
 * What Google may index (2026-12-28). From 2026-11-08 it dropped the whole site but the home (scaled content: ~45,000 card
 * pages came online at once on a three-week-old domain), and two core updates later nothing was back. So it only gets the
 * pages that stand on their own: the home, the calendar, the Amazon pages, the market, the gear, the sets of the last two
 * years. The card pages, the older sets and the blog tell Googlebot noindex. Googlebot only: Bing, DuckDuckGo and ChatGPT
 * bring the visitors and keep everything they had. The short list is /google/sitemap.xml, submitted in Search Console.
 * To open a kind of page again: here, and once the short list is indexed.
 */
export const NO_GOOGLE: Metadata["robots"] = { googleBot: { index: false, follow: true } };

/** a binder set out within two years: it has our own price moves and its products (SetPageView) */
export const setForGoogle = (set: Pick<CatalogSet, "extra" | "releaseDate">) => !set.extra && inShops(set.releaseDate);

/** Whether a page of sitemap.xml (its path) is on Google's short list */
export function pathForGoogle(path: string): boolean {
  if (path === "/blog" || path.startsWith("/blog/")) return false;
  for (const lang of ["fr", "en"] as PageLang[]) {
    const root = `${SET_PAGES_ROOT[lang]}/`;
    if (!path.startsWith(root)) continue;
    const entry = setBySlug(lang, path.slice(root.length));
    return !!entry && setForGoogle(entry.set);
  }
  return true;
}
