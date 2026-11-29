// The dearest cards of a Pokémon (or of a set), ranked by the very price the post shows (`price.trend`, the day's file),
// for "Les 5 X les plus chers" posts: the routine copies this list as is, it never picks the cards by hand.
//   node scripts/social/top.mjs Ectoplasma            every French card whose name holds the word (Méga-Ectoplasma-ex,
//                                                     Ectoplasma et Mimiqui GX, Ectoplasma obscur…), every set and promo
//   node scripts/social/top.mjs --set=me06            a set's top
//   options: --lang=en (English cards, TCGplayer $), --n=10 (lines listed, default 10)
// 2026-11-29: the Ectoplasma top 5 missed its #1 (1,397 €) and two others, the Celebi one two: the routine had picked
// them by hand and dropped every card whose `low` was under a tenth of its trend (Cardmarket's low mixes every language
// and condition: a dear card's often is). A price is set aside only when it's a one-day spike: over 3x its 30-day mean.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const LANG = opt("lang") ?? "fr";
const N = Number(opt("n") ?? 10);
const SET = opt("set");
const TERM = args.filter((a) => !a.startsWith("--")).join(" ");
if (!TERM && !SET) {
  console.error('usage: node scripts/social/top.mjs <Pokémon name> | --set=<set id> [--lang=en] [--n=10]');
  process.exit(1);
}

/** lower case, no accents, split into words: "Méga-Ectoplasma-ex" -> ["mega", "ectoplasma", "ex"] */
const words = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9♀♂]+/).filter(Boolean);
const want = words(TERM);
/** the term's words in a row among the name's: "Mew" finds "Mew ex", not "Mewtwo" */
const holds = (name) => {
  const w = words(name);
  return w.some((_, i) => want.every((x, j) => w[i + j] === x));
};

const dir = join(APP, "public/sets", LANG === "fr" ? "" : LANG);
const prefix = LANG === "fr" ? "" : `${LANG}:`;
const rows = [];
const spikes = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".json") || f === "index.json") continue;
  const set = JSON.parse(readFileSync(join(dir, f), "utf8"));
  if (!Array.isArray(set.cards) || (SET && set.id !== SET)) continue;
  for (const c of set.cards) {
    const p = c.price ?? {};
    if (c.unavailable || !p.trend || (TERM && !holds(c.name))) continue;
    const row = { key: prefix + c.id, name: c.name, set: set.name, year: (set.releaseDate ?? "").slice(0, 4), trend: p.trend, avg30: p.avg30, img: !!c.img };
    if (p.avg30 && p.trend > 3 * p.avg30) spikes.push(row);
    else rows.push(row);
  }
}
rows.sort((a, b) => b.trend - a.trend);
const cur = LANG === "en" ? "$" : "€";
const fmt = (n) => (n == null ? "—" : `${n.toFixed(2)} ${cur}`);
const caps = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/&/g, "ET");

console.log(`${SET ? `set ${SET}` : `"${TERM}"`} (${LANG}): ${rows.length} priced cards\n`);
rows.slice(0, N).forEach((r, i) => {
  const close = i < 5 && rows[i + 1] && r.trend - rows[i + 1].trend < r.trend * 0.05 ? "  ~ next one within 5 %" : "";
  console.log(`#${i + 1}  ${r.key.padEnd(18)} ${fmt(r.trend).padStart(12)}  (30 d: ${fmt(r.avg30)})  ${r.name} · ${r.set} · ${r.year}${r.img ? "" : "  NO SCAN"}${close}`);
});
if (spikes.length)
  console.log(`\nset aside, a one-day spike (trend over 3x its 30-day mean):\n${spikes.map((r) => `    ${r.key} ${fmt(r.trend)} (30 d: ${fmt(r.avg30)}) ${r.name} · ${r.set}`).join("\n")}`);

// the top 5 as the video's countdown, ready to paste
const top = rows.slice(0, 5).reverse();
console.log(`\n"slides" (countdown, #5 first):`);
for (const r of top) console.log(`    { "type": "price", "card": "${r.key}", "rank": ${rows.indexOf(r) + 1}, "name": "${caps(r.set)} · ${r.year}" },`);
