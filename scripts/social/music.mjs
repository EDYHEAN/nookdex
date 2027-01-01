// The music of a post's video (Johan, 2027-01-01: no API lets anyone name a track on TikTok, so each video carries a tune of its
// own). Nobody listens before it goes out, so: the tunes are written by hand (music/themes.mjs), dressed as lofi or as a
// Sinnoh town (music/styles.mjs), laid over that very video (music/compose.mjs), played and mixed (music/mix.mjs), and judged by
// rules (music/judge.mjs): one that breaks a rule is drawn again.
//
// What was played is kept in renders/music.json on the social branch: a new post stays away from the last ones (theme, clothes,
// key, lead), and a video drawn again with the day's prices keeps its own. A post may ask, in its post.json:
// "music": { "style": "lofi" } (or "sinnoh", or one of the styles), { "theme": "neige" }, { "take": 2 } (another one), false (none).
//
//   node scripts/social/music.mjs --check                                               the rules, on the themes as written
//   node scripts/social/music.mjs --bank ../social/assets/GeneralUser-GS.sf2 --out dir   one tune of each style, to listen to
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compose, keyName, recipeOf } from "./music/compose.mjs";
import { judgeScore, judgeSound, lint } from "./music/judge.mjs";
import { mix, wav } from "./music/mix.mjs";
import { STYLES } from "./music/styles.mjs";

const BANK = "GeneralUser-GS.sf2";

/** how many tunes are drawn before the least bad one is taken */
const TRIES = 8;

/** a tune for these scenes, away from the `past` ones (newest first); `kept`: the log's entry from its last render */
export function tuneFor(id, scenes, { past = [], wish = {}, kept = null, bank }) {
  const durations = scenes.map((s) => s.dur);
  const same = kept?.recipe?.v === 2 && (kept.take ?? 1) === (wish.take ?? 1) && (!wish.style || [kept.style, STYLES[kept.style]?.family].includes(wish.style)) && (!wish.theme || wish.theme === kept.recipe.theme);
  const before = past.map((p) => p.recipe).filter((r) => r?.v === 2);
  let best = null;
  for (let n = same ? -1 : 0; n < TRIES; n++) {
    // its own tune again first; with other scenes it may not hold any more
    const seed = n < 0 ? kept.seed : `${id}/${wish.take ?? 1}${n ? `/${n}` : ""}`;
    const recipe = n < 0 ? kept.recipe : recipeOf(seed, durations, before, wish);
    const score = compose(scenes, recipe, seed);
    const wrong = judgeScore(score, durations);
    // no need to play what's already wrong on paper, unless nothing better comes
    if (wrong.length && best && n < TRIES - 1) continue;
    const played = mix(score, recipe, seed, bank);
    const heard = judgeSound(played);
    const faults = [...wrong, ...heard.said];
    if (!best || faults.length < best.faults.length) best = { seed, recipe, score, played, faults, zones: heard.zones, tries: n };
    if (!faults.length) break;
    console.log(`${id}: a tune put aside (${STYLES[recipe.style].label}, ${recipe.theme}): ${faults.join("; ")}`);
  }
  const { seed, recipe, score, played, faults } = best;
  // a silent or broken mix never goes out
  if (!(Math.abs(played.lufs + 14) < 1.5) || !(played.peak < -0.5)) throw new Error(`music off: ${played.lufs} LUFS, peak ${played.peak}`);
  if (faults.length) console.log(`::warning::${id}: the best tune of ${TRIES} still has ${faults.join("; ")}`);
  const label = `${STYLES[recipe.style].label} · ${recipe.theme} · ${keyName(recipe.shift, score.minor)} · ${Math.round(score.bpm)} bpm`;
  return { wav: wav(played.samples), durations: score.durations, label, score, faults, zones: best.zones, tries: best.tries, played, entry: { label, style: recipe.style, take: wish.take ?? 1, seed, recipe } };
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
  if (process.argv.includes("--check")) {
    const said = lint();
    console.log(said.length ? said.join("\n") : "Every theme keeps the rules");
    process.exit(said.length ? 1 : 0);
  }
  const opt = (name, or) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : or);
  const out = resolve(opt("--out", "music-demo"));
  mkdirSync(out, { recursive: true });
  const price = { kind: "price", dur: 3.6, body: 'data-count="9" data-t0="1.2" data-t1="2.3"' };
  const scenes = [{ kind: "cover", dur: 3.4, body: "" }, price, price, price, price, price, { kind: "paper", dur: 4.6, body: "" }, { kind: "end", dur: 3.2, body: "" }];
  for (const style of opt("--style") ? [opt("--style")] : Object.keys(STYLES)) {
    const tune = tuneFor(`demo-${style}-${opt("--take", "1")}`, scenes, { wish: { style }, bank: resolve(opt("--bank", `../social/assets/${BANK}`)) });
    writeFileSync(join(out, `${style}.wav`), tune.wav);
    console.log(style.padEnd(14), tune.label, tune.faults.length ? `! ${tune.faults.join("; ")}` : "");
  }
}
