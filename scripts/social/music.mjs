// The music of a post's video (Johan, 2027-01-01: no API lets anyone name a track on TikTok, so each video carries a tune of its
// own, never the same twice). Written for that very video (music/compose.mjs), played and mixed here (music/mix.mjs).
//
// What was played is kept in renders/music.json on the social branch: a new tune stays away from the last ones (style, key,
// chords, lead instrument, tune), and a video drawn again with the day's prices keeps its own. A post may ask, in its
// post.json: "music": { "style": "bossa" }, "music": { "take": 2 } (another tune), "music": false (none).
//
//   node scripts/social/music.mjs --bank ../social/assets/GeneralUser-GS.sf2 --out dir   one tune of each style, to listen to
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compose, keyName, recipeOf } from "./music/compose.mjs";
import { mix, wav } from "./music/mix.mjs";
import { STYLES } from "./music/styles.mjs";

const BANK = "GeneralUser-GS.sf2";

/** how much two tunes share, by their runs of four steps */
function alike(a, b) {
  const runs = (c) => new Set(c.split(" ").map((_, i, l) => l.slice(i, i + 4).join(" ")).slice(0, -3));
  const [x, y] = [runs(a), runs(b)];
  return [...x].filter((r) => y.has(r)).length / Math.max(1, Math.min(x.size, y.size));
}

/** a tune for these scenes, away from the `past` ones (newest first); `kept`: the recipe of its last render */
export function tuneFor(id, scenes, { past = [], wish = {}, kept = null, bank }) {
  const same = kept && (kept.take ?? 1) === (wish.take ?? 1) && (!wish.style || wish.style === kept.style);
  let found;
  for (let n = 0; n < 8; n++) {
    const seed = same ? kept.seed : `${id}/${wish.take ?? 1}${n ? `/${n}` : ""}`;
    const recipe = same ? kept.recipe : recipeOf(seed, scenes.map((s) => s.dur), past.map((p) => p.recipe), wish);
    const score = compose(scenes, recipe, seed);
    found = { seed, recipe, score };
    if (same || !past.some((p) => alike(p.contour, score.contour) > 0.3)) break;
  }
  const { seed, recipe, score } = found;
  const played = mix(score, recipe, seed, bank);
  // a silent or broken mix never goes out
  if (!(Math.abs(played.lufs + 14) < 1.5) || !(played.peak < -0.5)) throw new Error(`music off: ${played.lufs} LUFS, peak ${played.peak}`);
  const label = `${STYLES[recipe.style].label} · ${keyName(recipe.key, score.minor)} · ${Math.round(score.bpm)} bpm`;
  return { wav: wav(played.samples), durations: score.durations, label, score, entry: { label, style: recipe.style, take: wish.take ?? 1, seed, recipe, contour: score.contour } };
}

/** the log on the social branch, and a post's tune from it */
export function musicBook(renders, assets) {
  const file = join(renders, "music.json");
  const log = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  return {
    for(id, post) {
      if (post.music === false) return null;
      return (scenes) => {
        // ids start with the date: the posts before this one, the nearest first
        const past = Object.keys(log).filter((k) => k < id).sort().reverse().map((k) => log[k]);
        try {
          const tune = tuneFor(id, scenes, { past, wish: post.music ?? {}, kept: log[id], bank: join(assets, BANK) });
          log[id] = tune.entry;
          return tune;
        } catch (e) {
          // silent rather than not at all, or with yesterday's prices
          console.log(`::warning::${id}: no music, ${e.message}`);
          return null;
        }
      };
    },
    save: () => writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(log).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + "\n"),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const opt = (name, or) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : or);
  const out = resolve(opt("--out", "music-demo"));
  mkdirSync(out, { recursive: true });
  const slam = (s) => `animation:slam .5s ${s}s both`;
  const price = { kind: "price", dur: 3.6, body: `${slam(0.05)}${slam(1.15)} data-count="9" data-t0="1.2" data-t1="2.3"` };
  const scenes = [{ kind: "cover", dur: 3.4, body: slam(1.5) }, price, price, price, price, price, { kind: "paper", dur: 4.6, body: "" }, { kind: "end", dur: 3.2, body: slam(1.5) }];
  for (const style of opt("--style") ? [opt("--style")] : Object.keys(STYLES)) {
    const tune = tuneFor(`demo-${style}-${opt("--take", "1")}`, scenes, { wish: { style }, bank: resolve(opt("--bank", `../social/assets/${BANK}`)) });
    writeFileSync(join(out, `${style}.wav`), tune.wav);
    console.log(style, tune.label);
  }
}
