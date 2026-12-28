import type { MetadataRoute } from "next";
import { pathForGoogle } from "@/lib/googleIndex";
import siteSitemap from "../sitemap";

/**
 * /google/sitemap.xml: the pages Google may index (lib/googleIndex), submitted in Search Console so its report gives their
 * indexing rate alone. Not in robots.txt: sitemap.xml has them all, for the other engines (and for Google to come and see
 * the noindex of the rest).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await siteSitemap()).filter((e) => pathForGoogle(new URL(e.url).pathname));
}
