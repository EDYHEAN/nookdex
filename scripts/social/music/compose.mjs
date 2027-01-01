// Lays a hand-written tune (themes.mjs) over a video, in one of its sets of clothes (styles.mjs): the score, as notes in seconds
// (mix.mjs plays it). The music flows, the video follows it: the tempo is the one where every cut can fall on a beat with the
// scenes stretched the least, the tune comes home on the closing scene, and a cut is only a chime in the chord of the moment.
import { D, STYLES } from "./styles.mjs";
import { THEMES } from "./themes.mjs";

/** a repeatable random generator: the same post always gets the same tune */
export function dice(text) {
  let h = 1779033703;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), (h = (h << 13) | (h >>> 19));
  const next = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  return next;
}

export const mod = (n) => ((n % 12) + 12) % 12;
const LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const QUALITY = { "": [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], 7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21],
  69: [0, 4, 7, 9, 14], sus: [0, 5, 7], "9sus": [0, 5, 10, 14], add9: [0, 4, 7, 14], m6: [0, 3, 7, 9], dim7: [0, 3, 6, 9] };
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const KEYS = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
/** `shift`: semitones from the key it's written in (C major, A minor) */
export const keyName = (shift, minor) => `${KEYS[mod(shift + (minor ? 9 : 0))]} ${minor ? "mineur" : "majeur"}`;

const nearest = (list, n) => list.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
const ladder = (pcs, lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => pcs.includes(mod(n)));

/* ---------------- reading a theme ---------------- */

const sharp = (name) => LETTER[name[0].toLowerCase()] + (name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0);
export function chordOf(text) {
  const [, root, quality, bass] = text.match(/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/) ?? [];
  if (!root || !QUALITY[quality]) throw new Error(`chord ${text}?`);
  return { text, root: mod(sharp(root)), bass: mod(sharp(bass ?? root)), quality };
}
/** a phrase's bars: `{ notes: [{ s, n, len }], chords: [{ s, len, root, bass, quality }] }`, in the key it's written in */
export function phraseOf([line, harmony]) {
  const bars = line.split("|").map((b) => b.trim().split(/\s+/));
  const chords = harmony.split("|").map((b) => b.trim().split(/\s+/));
  return bars.map((tokens, i) => {
    let s = 0;
    const notes = [];
    for (const token of tokens) {
      const [, name, octave, len] = token.match(/^(r|[a-g][#b]?)(\d?):(\d+)$/) ?? [];
      if (!name) throw new Error(`note ${token}?`);
      if (name !== "r") notes.push({ s, n: 12 * (+octave + 1) + sharp(name), len: +len });
      s += +len;
    }
    const here = chords[i].map((c, k) => ({ ...chordOf(c), s: (k * 16) / chords[i].length, len: 16 / chords[i].length }));
    return { notes, chords: here, steps: s };
  });
}

/* ---------------- the video's own rhythm ---------------- */

/** what happens in a scene, read from its HTML: prices counting, countdowns (seconds from its start) */
export function momentsOf(body) {
  const out = [];
  for (const [, n, t0, t1] of body.matchAll(/data-count="([^"]*)"[^>]*?data-t0="([\d.]+)" data-t1="([\d.]+)"/g)) if (+n) out.push({ type: "count", at: +t0, to: +t1 });
  for (const [, left, t0] of body.matchAll(/data-left="(\d+)" data-t0="([\d.]+)"/g)) out.push({ type: "left", at: +t0, n: +left });
  return out;
}
/** the scene everything leads to: the #1 of a top, the first answers of a game */
function bigScene(scenes) {
  const answers = scenes.findIndex((s, i) => i && ["duelAnswers", "reveal", "total"].includes(s.kind));
  return answers > 0 ? answers : scenes.findLastIndex((s, i) => i && s.kind === "price");
}

/**
 * The tempo of a range where the scenes stretch the least with every cut on a beat (the first beat of a bar rather, then the
 * third), the last scene always on a first one: the tune comes home there. Each scene's beats.
 */
export function tempiFor(durations, [lo, hi]) {
  const off = [0, 0.4, 0.1, 0.4];
  const found = [];
  for (let bpm = lo; bpm <= hi; bpm += 0.5) {
    const beat = 60 / bpm;
    let ways = new Map([[0, { cost: 0, beats: [] }]]);
    durations.forEach((d, i) => {
      const next = new Map();
      const least = Math.max(1, Math.ceil((d - 0.03) / beat));
      for (const [at, way] of ways)
        for (let n = least; n < least + 4; n++) {
          const over = n * beat - d;
          const to = (at + n) % 4;
          if (i === durations.length - 2 && to) continue;
          const last = i === durations.length - 1;
          const cost = way.cost + Math.max(0, over) + Math.max(0, over - 0.55) * 2.5 + (last ? 0 : off[to]);
          if (!next.has(last ? 0 : to) || cost < next.get(last ? 0 : to).cost) next.set(last ? 0 : to, { cost, beats: [...way.beats, n] });
        }
      ways = next;
    });
    const way = [...ways.values()].sort((a, b) => a.cost - b.cost)[0];
    if (way) found.push({ bpm, beat, ...way, worst: Math.max(...way.beats.map((n, i) => n * beat - durations[i])) });
  }
  return found.sort((a, b) => a.cost - b.cost);
}
export const tempoFor = (durations, range) => tempiFor(durations, range)[0];

/** which bars of the theme make a tune of `n` bars (the last one is its home): `{ phrase, i, intro?, feint? }` */
function formOf(n, bpm) {
  const four = (phrase) => [0, 1, 2, 3].map((i) => ({ phrase, i }));
  if (n < 4) return four("b").slice(4 - n);
  const plans = { 1: "b", 2: "ab", 3: "acb", 4: "abcb", 5: "abcab" };
  const parts = Math.floor(n / 4);
  const plan = plans[parts] ?? "abc".repeat(Math.ceil(parts / 3)).slice(0, parts - 2) + "cb";
  const bars = [...plan].flatMap(four);
  // what's left over: a bar or two before the tune starts, or its last two bars said twice (the first time it only feints)
  const spare = n % 4;
  const twice = spare === 3 || (spare === 2 && bpm < 94);
  if (twice) bars.splice(-1, 1, { phrase: "b", i: 3, feint: true }, { phrase: "b", i: 2, again: true }, { phrase: "b", i: 3 });
  return [...Array.from({ length: spare - (twice ? 2 : 0) }, (_, i) => ({ phrase: "a", i, intro: true })), ...bars];
}

/* ---------------- choices ---------------- */

const range = (sound) => sound.split("@")[1].split("-").map(Number);
const notesOf = (theme, phrases) => phrases.flatMap((p) => phraseOf(THEMES[theme][p]).flatMap((b) => b.notes.map((x) => x.n)));
/** the octave that puts a tune in the middle of an instrument; null: it doesn't fit */
function octaveFor(line, shift, sound) {
  const [lo, hi] = range(sound);
  const [low, high] = [Math.min(...line) + shift, Math.max(...line) + shift];
  const fits = [-12, 0, 12].filter((o) => low + o >= lo && high + o <= hi);
  return fits.length ? fits.sort((a, b) => Math.abs((low + high) / 2 + a - (lo + hi) / 2) - Math.abs((low + high) / 2 + b - (lo + hi) / 2))[0] : null;
}

/** a post's theme, clothes, key and instruments, away from the last ones (`past` recipes, newest first) */
export function recipeOf(seed, durations, past = [], wish = {}) {
  const rnd = dice(seed);
  const ago = (test) => {
    const i = past.findIndex(test);
    return i < 0 ? 999 : i;
  };
  /* the clothes: what was asked for, else not the last three worn, the other family's rather, where the cuts fall well */
  const asked = Object.keys(STYLES).filter((s) => s === wish.style || STYLES[s].family === wish.style);
  const styles = (asked.length ? asked : Object.keys(STYLES)).map((s) => ({
    s,
    cost: tempoFor(durations, STYLES[s].bpm).cost * 0.4 + rnd() * 1.2 + Math.max(0, 4 - ago((p) => p.style === s)) * 1.5 - Math.min(16, ago((p) => p.style === s)) * 0.14 + (past[0] && STYLES[past[0].style]?.family === STYLES[s].family ? 2.4 : 0),
  }));
  const style = styles.sort((a, b) => a.cost - b.cost)[0].s;
  const look = STYLES[style];
  /* the theme: never one of the last dozen, and when it comes back, in the other family's clothes first */
  const names = Object.keys(THEMES);
  const rest = names.filter((t) => ago((p) => p.theme === t) >= Math.min(names.length - 5, 13));
  const fresh = THEMES[wish.theme] ? [wish.theme] : rest;
  const theme = fresh
    .map((t) => ({
      t,
      cost: rnd() * 1.2 + (THEMES[t].mood.some((m) => look.moods.includes(m)) ? 0 : 1.5) + (ago((p) => p.theme === t && STYLES[p.style]?.family === look.family) < 40 ? 2 : 0) - Math.min(40, ago((p) => p.theme === t)) * 0.03,
    }))
    .sort((a, b) => a.cost - b.cost)[0].t;
  const unlike = (list, field, n = 3) => {
    if (!list) return null;
    const used = past.slice(0, n).map((p) => p[field]);
    const free = list.filter((x) => !used.includes(x));
    return rnd.pick(free.length ? free : list);
  };
  /* a lead and a key that suit each other, neither of them just heard */
  const [main, middle] = [notesOf(theme, ["a", "b"]), notesOf(theme, ["c"])];
  const pairs = [];
  for (const lead of look.lead)
    for (const other of look.bridge)
      for (let shift = -5; shift <= 6; shift++)
        if (octaveFor(main, shift, lead) !== null && octaveFor(middle, shift, other) !== null)
          pairs.push({ lead, other, shift, cost: rnd() + (past.slice(0, 2).some((p) => p.lead === lead) ? 1 : 0) + (past.slice(0, 4).some((p) => p.shift === shift) ? 1 : 0) });
  const { lead, other, shift } = pairs.sort((a, b) => a.cost - b.cost)[0];
  /* a tempo among those that suit these scenes almost as well as the best one */
  const tempi = tempiFor(durations, look.bpm);
  const { bpm } = rnd.pick(tempi.filter((t, i) => !i || (t.cost < tempi[0].cost + 0.9 && t.worst < 0.85)));
  const index = (list, field) => unlike(list ? [...list.keys()] : null, field, 2);
  return {
    v: 2, style, theme, bpm, shift, lead, other,
    keys: unlike(look.keys, "keys"), arp: unlike(look.arp, "arp"), pad: unlike(look.pad, "pad"), counter: unlike(look.counter, "counter"), bass: unlike(look.bass, "bass"), kit: unlike(look.kit, "kit"),
    beat: index(look.full, "beat"), line: index(look.bassline, "line"), comp: index(look.comp, "comp"), way: index(look.arpWay, "way"),
    // heard before: this time with its little variations from the start
    varied: past.some((p) => p.theme === theme),
  };
}

/* ---------------- the tune ---------------- */

/** said again, a phrase moves a little: a long note followed by a leap walks there through the scale */
function vary(bars, rnd) {
  const line = bars.flatMap((b, i) => b.notes.map((n) => ({ ...n, at: i * 16 + n.s })));
  const out = bars.map((b) => ({ ...b, notes: b.notes.map((n) => ({ ...n })) }));
  line.forEach((n, i) => {
    const next = line[i + 1];
    if (!next || n.len < 4 || next.at !== n.at + n.len || Math.abs(next.n - n.n) < 3 || Math.abs(next.n - n.n) > 5 || !rnd.chance(0.6)) return;
    const bar = out[Math.floor(n.at / 16)];
    const pcs = [...MAJOR, ...bar.chords.flatMap((c) => QUALITY[c.quality].map((x) => mod(x + c.root)))];
    const between = ladder(pcs, Math.min(n.n, next.n) + 1, Math.max(n.n, next.n) - 1);
    if (!between.length) return;
    const own = bar.notes.find((x) => x.s === n.s);
    own.len -= 2;
    bar.notes.push({ s: own.s + own.len, n: between[Math.floor(between.length / 2)], len: 2, passing: true });
    bar.notes.sort((a, b) => a.s - b.s);
  });
  return out;
}

/** the chord's notes around middle C, the inversion closest to the one before; the bass has the root */
function voicing(tones, root, before) {
  const upper = tones.length > 3 ? tones.filter((t) => t !== root) : tones;
  let best = null;
  for (let low = 51; low <= 63; low++) {
    if (!upper.includes(mod(low))) continue;
    const notes = [low];
    for (let n = low + 1; notes.length < upper.length; n++) if (upper.includes(mod(n)) && !notes.some((x) => mod(x) === mod(n))) notes.push(n);
    // two notes side by side grate at the bottom and at the top of a chord
    const rub = notes.slice(1).filter((n, i) => n - notes[i] === 1).length * 3 + (notes[1] - notes[0] < 3 ? 2 : 0);
    const move = before ? notes.reduce((t, n) => t + Math.min(...before.map((b) => Math.abs(b - n))), 0) : Math.abs(notes[0] - 56);
    if (!best || move + rub < best.cost) best = { notes, cost: move + rub };
  }
  return best.notes;
}

/** scenes: `{ dur, body, kind }`; gives each one's new length and the notes */
export function compose(scenes, recipe, seed) {
  const rnd = dice(`${seed}/notes`);
  const look = STYLES[recipe.style];
  const theme = THEMES[recipe.theme];
  const { shift } = recipe;
  const lofi = look.family === "lofi";
  const { bpm, beat, beats } = tempoFor(scenes.map((s) => s.dur), [recipe.bpm, recipe.bpm]);
  const step = beat / 4;
  const starts = beats.map((_, i) => beats.slice(0, i).reduce((a, b) => a + b, 0));
  const total = (starts.at(-1) + beats.at(-1)) * beat;
  // one scene only: home is its last whole bar
  const home = scenes.length > 1 ? starts.at(-1) / 4 : Math.max(0, Math.floor(beats[0] / 4) - 1);
  const phrases = { a: phraseOf(theme.a), b: phraseOf(theme.b), c: phraseOf(theme.c) };
  const octave = { lead: octaveFor(notesOf(recipe.theme, ["a", "b"]), shift, recipe.lead), other: octaveFor(notesOf(recipe.theme, ["c"]), shift, recipe.other) };
  const form = formOf(home + 1, bpm);
  const big = bigScene(scenes);
  const bigAt = big > 0 ? starts[big] * 4 : Infinity;
  const notes = [];
  const add = (part, t, d, n, v) => notes.push({ part, t: Math.max(0, t), d, n, v: Math.min(1, Math.max(0.05, v)) });
  const human = (ms = 6) => ((rnd() + rnd() - 1) * ms) / 1000;
  const time = (at) => (at + (at % 2 ? look.swing : 0)) * step;

  /* the 3-2-1 of a game: no drum but the hats, the tune holds its breath until the answer */
  const moments = scenes.map((s) => momentsOf(s.body));
  const waits = moments.flatMap((list, i) => list.filter((m) => m.type === "left").map((m) => [starts[i] * beat + m.at - 0.05, starts[i] * beat + m.at + m.n - 0.05]));
  const waiting = (t) => waits.some(([a, b]) => t >= a && t < b);

  /* the bars: which phrase, its chords in this key, freed of what would grate under the tune */
  const said = { a: 0, b: 0, c: 0 };
  let now = null;
  let before = null;
  const bars = form.map((f, b) => {
    if (f.i === 0 && !f.intro) {
      said[f.phrase]++;
      now = said[f.phrase] > 1 || recipe.varied ? vary(phrases[f.phrase], rnd) : phrases[f.phrase];
    }
    const source = (f.intro ? phrases.a : now ?? phrases[f.phrase])[f.i];
    const end = b === form.length - 1;
    const symbols = f.feint ? [{ ...chordOf(theme.minor ? "Fmaj7" : "Am7"), s: 0, len: 16 }] : source.chords;
    const tune = f.intro ? [] : source.notes;
    const chords = symbols.map((c) => {
      // lofi wears its sevenths and ninths
      const rich = lofi ? { "": [0, 4, 7, 14], m: [0, 3, 7, 10], m7: [0, 3, 7, 10, 14], maj7: [0, 4, 7, 11, 14] }[c.quality] ?? QUALITY[c.quality] : QUALITY[c.quality];
      const over = tune.filter((n) => !n.passing && n.len >= 2 && n.s < c.s + c.len && n.s + n.len > c.s).map((n) => mod(n.n));
      const plain = QUALITY[c.quality].map((x) => mod(x + c.root));
      // a tone a semitone under a note of the tune grates, and so does an added one a semitone over it
      const tones = [...new Set(rich.map((x) => mod(x + c.root)))].filter((t) => !over.some((m) => mod(m - t) === 1 || (!plain.includes(t) && mod(t - m) === 1)));
      if (tones.length < 3) tones.push(...[c.root, mod(c.root + 7)].filter((t) => !tones.includes(t) && !over.some((m) => mod(m - t) === 1)));
      const upper = voicing(tones, c.root, before);
      before = upper;
      return { ...c, tones: tones.map((t) => mod(t + shift)), bass: mod(c.bass + shift), notes: upper.map((n) => n + shift - (shift > 3 ? 12 : 0) + (shift < -4 ? 12 : 0)) };
    });
    // from the big scene on, or for the last phrase, everybody plays
    const full = b * 16 + 8 > bigAt || (f.phrase === "b" && form.length - b <= 6 && !f.intro);
    return { at: b * 16, ...f, tune, chords, end, full };
  });
  const scale = (theme.minor ? MINOR : MAJOR).map((n) => mod(n + shift + (theme.minor ? 9 : 0)));
  const chordAt = (at) => {
    const bar = bars[Math.min(bars.length - 1, Math.max(0, Math.floor(at / 16)))];
    return bar.chords.findLast((c) => c.s <= at - bar.at) ?? bar.chords[0];
  };
  const leadAt = (t0, t1) => notes.filter((n) => n.part === "lead" && n.t < t1 && n.t + n.d > t0).map((n) => n.n);

  /* the tune */
  for (const bar of bars) {
    const part = bar.phrase === "c" ? "other" : "lead";
    const o = octave[part];
    const top = Math.max(...bar.tune.map((n) => n.n), 0);
    for (const n of bar.tune) {
      const at = bar.at + n.s;
      const long = bar.end ? total / step - at - 2 : n.len;
      const v = 0.6 + (n.n === top ? 0.1 : 0) + (n.s % 8 === 0 ? 0.05 : 0) - (n.passing ? 0.14 : 0) + (bar.full ? 0.06 : 0);
      const pitch = n.n + shift + o;
      add(part === "other" ? "other" : "lead", time(at) + (look.lazy ?? 0) + human(), long * step * 0.97, pitch, v + human(60));
      // the last time round, the strings (or the piano's left hand) sing it too, an octave under
      if (bar.full && bar.phrase === "b" && n.len >= 2) add("double", time(at) + 0.01, long * step * 0.97, pitch - 12, 0.42);
    }
  }

  const full = look.full[recipe.beat];
  const light = look.light[recipe.beat % look.light.length];
  const strength = { X: 0.82, x: 0.64, o: 0.34 };
  let counter = 64 + shift;
  bars.forEach((bar, b) => {
    const next = bars[b + 1];
    const tail = bar.end ? total / step - bar.at - 2 : 16;
    /* drums */
    if (!bar.end) {
      const set = bar.intro ? light : bar.full || lofi || b > 1 ? full : light;
      for (const [drum, pattern] of Object.entries(set))
        for (let s = 0; s < 16; s++) {
          const hit = strength[pattern[s]];
          const t = time(bar.at + s);
          if (!hit || (waiting(t) && !["hat", "shaker", "ride"].includes(drum)) || (hit < 0.4 && rnd.chance(0.08))) continue;
          add("drums", t + human(drum === "kick" ? 2 : 5) + (drum === "snare" || drum === "stick" ? (look.lazy ?? 0) * 0.7 : 0), 0.15, D[drum], hit * (0.9 + rnd() * 0.16) * (bar.full ? 1 : 0.9));
        }
      // the end of a phrase turns the page: two soft strokes
      if (bar.i === 3 && !bar.intro && full.snare && !waiting(time(bar.at + 13))) [13, 15].forEach((s, i) => add("drums", time(bar.at + s), 0.12, D.snare, 0.26 + i * 0.1));
    } else if (full.kick) add("drums", time(bar.at), 0.2, D.kick, 0.6);

    bar.chords.forEach((chord, k) => {
      const at = bar.at + chord.s;
      const size = bar.end ? tail : chord.len;
      const after = bar.chords[k + 1] ?? next?.chords[0];
      /* bass */
      if (!bar.intro || b > 0 || !lofi) {
        let low = 28 + mod(chord.bass - 28);
        if (low < 33) low += 12;
        const has = (n) => chord.tones.includes(mod(low + n));
        const tone = { R: low, 8: low + 12, 5: has(7) ? low + 7 : has(-5) ? low - 5 : low };
        const target = after ? 28 + mod(after.bass - 28) : low;
        tone.n = nearest(ladder(scale, 31, 52).filter((n) => [1, 2].includes(Math.abs(mod(n - target + 6) - 6))), low);
        if (bar.end || size < 16) add("bass", time(at), size * step * (bar.end ? 1 : 0.9), low, 0.72);
        else
          for (const n of look.bassline[recipe.line]) {
            if (n.s && waiting(time(at + n.s))) continue;
            add("bass", time(at + n.s) + human(3), n.len * step * 0.95, tone[n.tone], n.v * (0.95 + rnd() * 0.1));
          }
      }
      /* chords, or broken ones */
      if (recipe.keys) {
        const hits = bar.end ? [{ s: 0, len: size - 1, v: 0.55 }] : look.comp[recipe.comp].filter((h) => h.s < size);
        const strum = ["0:24", "0:26"].includes(recipe.keys) ? 0.018 : bar.end ? 0.05 : 0.007;
        for (const h of hits) chord.notes.forEach((n, i) => add("keys", time(at + h.s) + i * strum + human(4), Math.min(h.len, size - h.s) * step * 0.97, n, h.v * (0.92 + rnd() * 0.14)));
      }
      if (recipe.arp) {
        const [lo, hi] = range(recipe.arp);
        const rungs = ladder(chord.tones, Math.max(lo, lo + shift), hi);
        const way = look.arpWay[recipe.way];
        if (bar.end) rungs.slice(0, 6).forEach((n, i) => add("arp", time(at) + i * 0.07, size * step - i * 0.07, n, 0.55));
        else for (let s = 0; s < size; s += 2) add("arp", time(at + s) + human(4), Math.min(3.6, size - s) * step, rungs[Math.min(rungs.length - 1, way[((chord.s + s) / 2) % 8])], 0.5 + (s % 8 ? 0 : 0.12) - (s % 4 ? 0.06 : 0));
      }
      /* the strings: a cushion, then a line of their own when everybody plays */
      chord.notes.slice(0, 3).forEach((n) => add("pad", time(at), size * step * 1.02, n, bar.full ? 0.6 : 0.48));
      if ((bar.full || bar.phrase === "c") && !bar.end) {
        const t0 = time(at);
        const busy = [...leadAt(t0, t0 + size * step), ...chord.notes];
        const free = ladder(chord.tones, 62, 76).filter((n) => !busy.some((x) => [1, 11].includes(mod(n - x))));
        if (free.length) add("counter", t0, size * step * 0.99, (counter = nearest(free, counter)), 0.5);
      }
    });
  });

  /* what's on screen, in the chord of the moment: a cut, a price that lands, a few notes climbing to the big scene */
  const chime = (t, v, count) => {
    const near = Math.round(t / step);
    const chord = chordAt(near);
    const over = [...leadAt(near * step, near * step + 0.5), ...chord.notes];
    const free = ladder(chord.tones, 76, 91).filter((n) => !over.some((x) => [1, 11].includes(mod(n - x))));
    const from = rnd() < 0.5 ? 0 : 1;
    free.slice(from, from + count).forEach((n, i) => add("chime", time(near) + i * 0.045, 0.9, n, v - i * 0.06));
  };
  starts.forEach((at, i) => {
    if (i && i < scenes.length - 1) chime(at * beat, i === big ? 0.62 : 0.46, i === big ? 3 : 2);
    if (i === big && big < scenes.length - 1) ladder(chordAt(at * 4 - 1).tones, 67, 90).slice(-5, -1).forEach((n, k) => add("chime", time(at * 4 - 4 + k), 0.5, n, 0.24 + k * 0.06));
    const landed = new Set();
    for (const m of moments[i].filter((x) => x.type === "count")) {
      const to = Math.round((at * beat + m.to) / step);
      if (landed.has(to)) continue;
      landed.add(to);
      chime(to * step, 0.36, 2);
    }
  });
  // NookDex's own four notes (sol do ré sol, in C), the same at the end of every video
  const sign = bars.at(-1).at + 8;
  const base = 60 + shift + (theme.minor ? 9 : 0) - (shift + (theme.minor ? 9 : 0) > 5 ? 12 : 0);
  [7, 12, 14, 19].forEach((n, i) => add("sign", time(sign + [0, 2, 4, 6][i]), i === 3 ? 1.8 : 0.5, base + n, 0.5 + i * 0.04));

  // a tune sung low sits among the chords: what would rub against one of its held notes steps aside
  const tuned = notes.filter((n) => (n.part === "lead" || n.part === "other") && n.d > beat * 0.6);
  const rubs = (k) => ["keys", "arp", "pad", "counter"].includes(k.part) && tuned.some((n) => Math.min(k.t + k.d, n.t + n.d) - Math.max(k.t, n.t) > 0.2 && (Math.abs(k.n - n.n) === 1 || (n.n > k.n && mod(n.n - k.n) === 1)));

  return {
    bpm, beat, minor: theme.minor, total, starts: starts.map((n) => n * beat), durations: beats.map((n) => n * beat), form: form.map((f) => (f.intro ? "·" : f.phrase)).join(""),
    notes: notes.filter((n) => n.t < total - 0.05 && n.d > 0.02 && !rubs(n)).map((n) => ({ ...n, d: Math.min(n.d, total - n.t) })).sort((x, y) => x.t - y.t), big,
  };
}
