import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/blog";
import { keyOf } from "@/lib/cardLang";
import { type CardPage, cardFaq, cardPage, cardSliceOf } from "@/lib/cardPages";
import { NO_GOOGLE } from "@/lib/googleIndex";
import { money } from "@/lib/setPages";
import { type PageLang, SET_PAGES_ROOT } from "@/lib/setPath";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { ProtectIt, SealedBlock } from "./shop/CardShop";
import { WidePage } from "./WidePage";
import styles from "./CardPage.module.css";

/**
 * One card's page (lib/cardPages): its scan, today's price on its market (each version), its curve since early October,
 * the same Pokémon in the other sets, a door to the desk. Written for « <card> <number> prix » / « <card> price ».
 * Drawn without the room (lib/roomless: crawlers open ~45,000 of these), in the shop pages' shell; under the desk's button,
 * its set's sealed products while it's in the shops, and sleeves for a card worth 20 € or more (shop/CardShop).
 */

export async function cardPageMetadata(lang: PageLang, set: string, slug: string): Promise<Metadata> {
  const p = await cardPage(lang, set, slug);
  if (!p) return {};
  const fr = lang === "fr";
  const { card } = p;
  const price = p.prices[0]?.trend;
  // the price itself in the title (2026-10-28: 404 card pages, 828 views, 3 clicks in 28 days, most of them on
  // « <card> prix » / « 147196 euros » at positions 3-10): the answer is in the result. Google shows the site name above it.
  const title =
    price != null
      ? fr
        ? `${card.name} ${p.printed} (${p.set.name}) : ${money(price, p)}, prix du jour`
        : `${card.name} ${p.printed} (${p.set.name}): ${money(price, p)}, today's price`
      : fr
        ? `${card.name} ${p.printed} (${p.set.name}) : prix et cote · ${SITE_NAME}`
        : `${card.name} ${p.printed} (${p.set.name}): price and value · ${SITE_NAME}`;
  const description = fr
    ? `${card.name} ${p.printed}, ${p.set.name}${card.rarity ? ` (${card.rarity})` : ""} : ${price != null ? `${money(price, p)} ${p.prices[0].avg ? "en moyenne des ventes Cardmarket sur 7 jours" : "au prix tendance Cardmarket du jour"}` : "son prix Cardmarket"}, sa courbe de prix et ses versions.`
    : `${card.name} ${p.printed}, ${p.set.name}${card.rarity ? ` (${card.rarity})` : ""}: ${price != null ? `${money(price, p)} ${p.prices[0].avg ? "as its 7-day sales average" : "at today's TCGplayer market price"}` : "its TCGplayer price"}, its price history and versions.`;
  const languages = { [lang]: p.path, ...(p.other ? { [p.other.lang]: p.other.path } : {}) };
  return {
    title,
    description,
    alternates: { canonical: p.path, languages },
    // only the dear cards and a new set's ask to be indexed (cardSliceOf); a card taken out by TCGdex (a card back) neither.
    // Google gets no card page at all (lib/googleIndex)
    robots: card.unavailable || cardSliceOf(card, p.set) === "rest" ? { index: false, follow: true } : NO_GOOGLE,
    openGraph: {
      type: "website",
      url: p.path,
      siteName: SITE_NAME,
      title,
      description,
      locale: fr ? "fr_FR" : "en_GB",
      images: card.img ? [{ url: `${card.img}/high.webp`, width: 600, height: 825, alt: `${card.name} ${p.printed}` }] : undefined,
    },
  };
}

const ld = (data: object) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;

/** The trend day by day: the line stretched to the box (server drawn, no script), the first and last prices in text
 * above it, readable at any width (SVG text shrank to nothing on a phone) */
function Curve({ p }: { p: CardPage }) {
  const pts = p.history;
  if (pts.length < 2) return null;
  const [W, H, P] = [1000, 200, 8];
  const t0 = Date.parse(pts[0].day), t1 = Date.parse(pts.at(-1)!.day);
  const vs = pts.map((x) => x.v);
  const lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || hi * 0.1) * 0.15;
  const X = (d: string) => ((Date.parse(d) - t0) / (t1 - t0 || 1)) * W;
  const Y = (v: number) => P + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 2 * P);
  const up = vs.at(-1)! >= vs[0];
  const color = up ? "#3d8b2f" : "#b8433d";
  const line = pts.map((x, i) => `${i ? "L" : "M"}${X(x.day).toFixed(1)},${Y(x.v).toFixed(1)}`).join(" ");
  const end = (x: { day: string; v: number }) => (
    <span>
      <small>{formatDate(x.day, p.lang)}</small>
      <b style={{ color }}>{money(x.v, p)}</b>
    </span>
  );
  return (
    <figure className={styles.curve}>
      <div className={styles.ends}>
        {end(pts[0])}
        {end(pts.at(-1)!)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={p.lang === "fr" ? "Courbe du prix tendance" : "Market price history"}>
        {[0.25, 0.5, 0.75].map((k) => (
          <line key={k} x1={0} x2={W} y1={k * H} y2={k * H} stroke="currentColor" strokeOpacity=".12" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={line} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  );
}

export async function CardPageView({ lang, set, slug }: { lang: PageLang; set: string; slug: string }) {
  const p = await cardPage(lang, set, slug);
  if (!p) notFound();
  const fr = lang === "fr";
  const t = (f: string, e: string) => (fr ? f : e);
  const { card } = p;
  const market = fr ? "Cardmarket" : "TCGplayer";
  const day = formatDate(p.data.pricesUpdated.slice(0, 10), lang);
  const faq = cardFaq(p);
  const url = `${SITE_URL}${p.path}`;
  const root = SET_PAGES_ROOT[lang];
  const home = fr ? "/" : "/en";
  // Product + AggregateOffer, the markup for a price-comparison page (Search Console, 2026-11-12: Google already took 326
  // card pages for products on its own): the shown prices (every version's low and trend) as a range, which Google may
  // draw under the result. We sell nothing, so no Merchant Center / Shopping. No price, or a card taken out: no block.
  const shown = p.prices.flatMap((x) => [x.low, x.trend]).filter((v): v is number => v != null && v > 0);
  const product =
    shown.length && !card.unavailable
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: `${card.name} ${p.printed} (${p.set.name})`,
          url,
          ...(card.img ? { image: `${card.img}/high.webp` } : {}),
          ...(card.rarity ? { description: `${card.name} ${p.printed}, ${p.set.name} (${card.rarity})` } : {}),
          brand: { "@type": "Brand", name: "Pokémon" },
          category: t("Carte Pokémon à collectionner", "Pokémon trading card"),
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: p.currency,
            lowPrice: Math.min(...shown).toFixed(2),
            highPrice: Math.max(...shown).toFixed(2),
            url,
          },
        }
      : null;
  return (
    <WidePage
      en={!fr}
      shop={root}
      alt={p.other && { href: p.other.path, label: fr ? "the English card and its TCGplayer price" : "la carte française et son prix Cardmarket" }}
      crumbs={[
        { href: root, label: t("Extensions", "Sets") },
        { href: p.setPath, label: p.set.name },
        { href: p.path, label: `${card.name} ${p.printed}` },
      ]}
      desk={`${home}?carte=${encodeURIComponent(keyOf(lang, card.id))}`}
    >
      {ld({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: fr ? SITE_URL : `${SITE_URL}/en` },
          { "@type": "ListItem", position: 2, name: t("Extensions", "Sets"), item: `${SITE_URL}${root}` },
          { "@type": "ListItem", position: 3, name: p.set.name, item: `${SITE_URL}${p.setPath}` },
          { "@type": "ListItem", position: 4, name: `${card.name} ${p.printed}`, item: url },
        ],
      })}
      {ld({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      })}
      {product && ld(product)}

      <section className={styles.hero}>
        <div className={styles.scan}>
          {card.img ? (
            <img src={`${card.img}/high.webp`} alt={`${card.name} ${p.printed} · ${p.set.name}`} width={600} height={825} />
          ) : (
            <span className={styles.back}>{card.unavailable ? t("Bientôt de retour", "Back soon") : t("Image à venir", "Picture soon")}</span>
          )}
        </div>
        <div className={styles.info}>
          <h1>{card.name}</h1>
          <p className={styles.chips}>
            <Link prefetch={false} href={p.setPath} className={styles.chip}>
              {p.set.name}
            </Link>
            <span className={styles.chip}>n° {p.printed}</span>
            {card.rarity && <span className={styles.chip}>{card.rarity}</span>}
          </p>

          {p.prices.length ? (
            <div className={styles.prices}>
              {p.prices.map((x) => (
                <div key={x.label} className={styles.price}>
                  <small>{x.label}</small>
                  <b>{x.trend != null ? money(x.trend, p) : "—"}</b>
                  {x.low != null && <span>{t(`à partir de ${money(x.low, p)}`, `from ${money(x.low, p)}`)}</span>}
                  {x.avg && <span>{t("moyenne des ventes sur 7 jours *", "7-day sales average *")}</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.none}>{t(`Pas en vente sur ${market} en ce moment.`, `Not for sale on ${market} right now.`)}</p>
          )}
          {p.move != null && (
            <p className={`${styles.move} ${p.move > 0 ? styles.up : styles.down}`}>
              {p.move > 0 ? "↗" : "↘"} {t(`${p.move > 0 ? "+" : ""}${Math.round(p.move)} % cette semaine`, `${p.move > 0 ? "+" : ""}${Math.round(p.move)}% this week`)}
            </p>
          )}
          <p className={styles.source}>
            {t(`Prix tendance ${market}, mis à jour le ${day}${fr ? " (toutes langues d'impression confondues)" : ""}.`, `${market} market price, updated ${day}.`)}
            {/* the price shown isn't the day's trend: say why */}
            {p.prices.some((x) => x.avg) &&
              t(
                ` * Le prix tendance du jour s'écartait de plus de 20 fois des ventes réelles (une vente isolée) : c'est la moyenne des ventes qui est affichée.`,
                ` * Today's trend was over 20 times off the actual sales (one odd sale): the sales average is shown instead.`,
              )}
          </p>

          <div className={styles.cta}>
            {/* the room takes it from there (App, ?carte): its binder, or its set as a newcomer's first one */}
            <Link prefetch={false} rel="nofollow" href={`${home}?carte=${encodeURIComponent(keyOf(lang, card.id))}`} className={styles.ctaBtn}>
              {t("Ajouter à ma collection", "Add it to my collection")} ▶
            </Link>
            <span>{t("Gratuit, sans compte pour commencer.", "Free, no account needed to start.")}</span>
          </div>
          {/* never the single card (that's Cardmarket's): its set's boxes while they're in the shops, sleeves for a dear one */}
          <SealedBlock lang={lang} setId={p.set.id} setName={p.set.name} releaseDate={p.set.releaseDate} />
          <ProtectIt lang={lang} price={p.prices[0]?.trend} />
        </div>
      </section>

      {p.history.length >= 2 && (
        <section>
          <h2>{t(`La cote de ${card.name}, jour après jour`, `${card.name}'s price, day by day`)}</h2>
          <Curve p={p} />
        </section>
      )}

      {p.same.length > 0 && (
        <section>
          <h2>{t(`Les autres cartes ${card.name}`, `Other ${card.name} cards`)}</h2>
          <ul className={styles.same}>
            {p.same.map((s) => (
              <li key={s.path}>
                <Link prefetch={false} href={s.path}>
                  <img src={`${s.img}/low.webp`} alt={`${s.name} ${s.num} · ${s.set}`} width={245} height={342} loading="lazy" decoding="async" />
                  <small>{s.set}</small>
                  <b>{s.trend != null ? money(s.trend, p) : "—"}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>{t("Questions fréquentes", "FAQ")}</h2>
        <div className={styles.faq}>
          {faq.map((f) => (
            <div key={f.q}>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <nav className={styles.walk} aria-label={p.set.name}>
        {p.prev ? <Link prefetch={false} href={p.prev.path}>← {p.prev.name}</Link> : <span />}
        <Link prefetch={false} href={p.setPath}>{t(`Toutes les cartes de ${p.set.name}`, `Every ${p.set.name} card`)}</Link>
        {p.next ? <Link prefetch={false} href={p.next.path}>{p.next.name} →</Link> : <span />}
      </nav>
    </WidePage>
  );
}
