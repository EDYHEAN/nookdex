// Is each card's price safe to say in a post? (docs/social.md « A price must be the card's »)
//   node scripts/social/check.mjs sm115-9 en:sv08-238 …
import { card, doubtOf, money } from "./lib.mjs";

for (const key of process.argv.slice(2)) {
  const c = card(key);
  const doubt = doubtOf(key);
  console.log(`${doubt ? "⚠" : "✓"} ${key} ${c.name} ${c.price.trend ? money(c.price.trend, c.set) : "—"}${doubt ? ` : ${doubt}` : ""}`);
}
