// Is a card on its own Cardmarket product? (2027-01-01: a player answered our « Quel Dracaufeu vaut le plus ? » Reel with
// Cardmarket's page: Hidden Fates' Charizard-GX 9 is worth 10 €, we said 399 €.) Cardmarket names the prints of one Pokémon
// alike within an expansion, without a number, and TCGdex sometimes links a card to another one's product: that Charizard
// was on the shiny SV49's. Two witnesses tell them apart, used by fetch-set (fixSharedProducts) on every run:
//  - the attacks: Cardmarket writes them after the name ("Charizard GX [Flamethrower | Flare Blitz GX]"), TCGdex has the
//    card's (kept in src/data/card-attacks.json, asked once a card);
//  - the other market: the English card's TCGplayer price, for prints with the same attacks (a holo and its plain print).
// A card whose product is wrong and whose own can't be told for sure gets none ("—") rather than another card's price.

export const cmName = (s) => String(s ?? "").replace(/\s*[[(].*$/, "").normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
const plain = (s) => String(s ?? "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
/** the attacks in a product's name */
const attacksIn = (name) => (name.match(/\[([^\]]*)\]\s*$/)?.[1] ?? "").split("|").map(plain).filter(Boolean);
/** when Cardmarket added a product, in days (their first ones have no date: 0) */
const added = (p) => (Date.parse(p.dateAdded.replace(" ", "T") + "Z") || 0) / 864e5;
const LEGEND = /legend\b/i; // two cards, one picture: Cardmarket's top half has no attack

/** the cards whose attacks are needed: their name has products with different attacks, or they hold another name's product */
export function needAttacks(groups) {
  return groups.flatMap(({ cards, products }) => {
    const kinds = new Set(products.map((p) => attacksIn(p.name).join()));
    return cards.filter((c) => kinds.size > 1 || (c.held && !products.includes(c.held))).map((c) => c.id);
  });
}

/**
 * groups: `{ products, cards: [{ id, held, usd }] }`, the products and the cards of one name in one expansion; `held`: the
 * card's product today (or null), `eur`: what the English card sells for, in euros (or null). `attacks`: card id -> names.
 * Gives the changes: Map of card -> product or null.
 */
export function rightProducts(groups, attacks, trendOf) {
  const changes = new Map();
  for (const { products, cards } of groups) {
    if (!products.length || products.some((p) => LEGEND.test(p.name))) continue;
    const now = new Map(cards.map((c) => [c, c.held]));
    // the products a card may be: those sharing the most attacks with it
    const mayBe = new Map(
      cards.map((c) => {
        const own = (attacks[c.id] ?? []).map(plain).filter(Boolean);
        const score = (p) => own.filter((a) => attacksIn(p.name).includes(a)).length;
        const best = Math.max(0, ...products.map(score));
        // attacks unknown, or none that matches: nothing to choose by among products that differ by theirs
        const same = (p) => c.held && attacksIn(p.name).join() === attacksIn(c.held.name).join();
        return [c, { told: best > 0, list: products.filter(best > 0 ? (p) => score(p) === best : same) }];
      }),
    );
    const off = (c, p) => (c.eur && trendOf(p) ? Math.abs(Math.log(trendOf(p) / c.eur)) : null);

    // 1. on a product with other attacks, or on another name's
    const wrong = cards.filter((c) => c.held && (mayBe.get(c).told ? !mayBe.get(c).list.includes(c.held) : false));
    // one left without a product: only when the attacks leave a single product nobody else holds
    const none = cards.filter((c) => !c.held && mayBe.get(c).told && mayBe.get(c).list.length === 1 && products.length > 1);
    for (const c of wrong) now.set(c, null);
    for (const c of [...wrong, ...none]) {
      const held = new Set(now.values());
      const free = mayBe.get(c).list.filter((p) => !held.has(p));
      const rivals = [...wrong, ...none].filter((x) => x !== c && !now.get(x) && mayBe.get(x).list.some((p) => free.includes(p)));
      if (free.length === 1 && !rivals.length) now.set(c, free[0]);
      else if (free.length) {
        // several fit: the one priced like the English card, if it stands out
        const ranked = free.map((p) => ({ p, d: off(c, p) })).filter((x) => x.d !== null).sort((a, b) => a.d - b.d);
        if (ranked[0]?.d < Math.log(2) && (ranked.length < 2 || ranked[1].d - ranked[0].d > Math.log(2))) now.set(c, ranked[0].p);
      }
    }

    // 2. same attacks, prices crossed: a change must bring both markets at least 3 times closer
    for (const c of cards) {
      const p = now.get(c);
      const d = p && off(c, p);
      // cents apart: both markets round them anyhow
      if (!d || d < Math.log(4) || Math.max(trendOf(p), c.eur) < 2) continue;
      let best = null;
      for (const q of mayBe.get(c).list) {
        const dq = off(c, q);
        if (q === p || dq === null || dq > Math.log(3)) continue;
        const other = cards.find((x) => now.get(x) === q);
        if (other && !mayBe.get(other).list.includes(p)) continue;
        // added months after the card's own: a stamped or special print of it, not the card
        if (!other && added(q) - added(p) > 60) continue;
        const [was, will] = other ? [off(other, q), off(other, p)] : [0, 0];
        if (was === null || will === null) continue;
        const gain = d + was - dq - will;
        if (gain > Math.log(3) && (!best || gain > best.gain)) best = { q, other, gain };
      }
      if (!best) continue;
      now.set(c, best.q);
      if (best.other) now.set(best.other, p);
    }
    for (const c of cards) if (now.get(c) !== c.held) changes.set(c, now.get(c));
  }
  return changes;
}
