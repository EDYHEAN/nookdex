// Writes a tune for a video: the score, as notes in seconds (mix.mjs plays it). Everything follows the video: the tempo is the
// one where its cuts fall on beats (each scene is stretched by a few tenths at most), every scene starts a bar, the arrangement
// fills up towards the reveal (#1 of a top, the answers of a game), thins out on the twist, and the prices counting up, the
// 3-2-1 and the slams are played in the tune's own key.
import { D, PROGRESSIONS, RHYTHMS, STYLES } from "./styles.mjs";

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

const QUALITY = { m: [0, 3, 7], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], 7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21],
  "9sus": [0, 5, 7, 10, 14], sus4: [0, 5, 7], add9: [0, 4, 7, 14], add4: [0, 4, 7, 12], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], "7#5": [0, 4, 8, 10], "7b9": [0, 4, 7, 10, 13] };
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const mod = (n) => ((n % 12) + 12) % 12;
const KEYS = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
export const keyName = (key, minor) => `${KEYS[key]} ${minor ? "mineur" : "majeur"}`;

/* ---------------- the video's own rhythm ---------------- */

/** what happens in a scene, read from its HTML: slams, prices counting, countdowns (seconds from its start) */
export function momentsOf(body) {
  const out = [];
  for (const [, at] of body.matchAll(/animation:slam [\d.]+s ([\d.]+)s/g)) out.push({ type: "slam", at: +at });
  for (const [, n, t0, t1] of body.matchAll(/data-count="([^"]*)"[^>]*?data-t0="([\d.]+)" data-t1="([\d.]+)"/g)) if (+n) out.push({ type: "count", at: +t0, to: +t1 });
  for (const [, left, t0] of body.matchAll(/data-left="(\d+)" data-t0="([\d.]+)"/g)) out.push({ type: "left", at: +t0, n: +left });
  return out;
}

/** how full the music is in each scene, 1 (bare) to 4 (everything) */
function energyOf(scenes) {
  const ranks = scenes.filter((s) => s.kind === "price").length;
  let price = 0;
  let duel = 0;
  return scenes.map((s, i) => {
    // the first second decides who stays: the hook is there at once
    if (i === 0) return 3;
    if (s.kind === "price") return ranks < 2 || ++price === ranks ? 4 : price === 1 ? 2 : 3;
    if (s.kind === "duel") return ++duel % 2 ? 2 : 3;
    if (["duelAnswers", "reveal", "total"].includes(s.kind)) return s.body.includes("D'OU VIENNENT") ? 2 : 4;
    if (s.kind === "zoom" || s.kind === "find") return i % 2 ? 2 : 1;
    if (s.kind === "paper") return i > scenes.length / 2 ? 1 : 2;
    return 3;
  });
}

/** the tempo of a range where the scenes stretch the least to whole half bars (whole bars in 3/4), and each one's beats */
export function tempoFor(durations, [lo, hi], meter) {
  const unit = meter === 3 ? 3 : 2;
  let best = null;
  for (let bpm = lo; bpm <= hi; bpm += 0.5) {
    const beat = 60 / bpm;
    const beats = durations.map((d) => Math.max(unit, Math.ceil((d - 0.03) / beat / unit) * unit));
    const stretch = beats.map((n, i) => n * beat - durations[i]);
    const cost = stretch.reduce((a, b) => a + Math.max(0, b), 0) + beats.filter((n) => n % meter).length * 0.12 + Math.max(...stretch) * 0.8;
    if (!best || cost < best.cost) best = { bpm, beat, beats, cost, worst: Math.max(...stretch) };
  }
  return best;
}

/* ---------------- harmony ---------------- */

/** a chord's notes around middle C, the inversion closest to the one before (voice leading); the root is the bass's */
function voicing([root, quality], key, before) {
  const tones = QUALITY[quality].map((n) => mod(n + root + key));
  const upper = tones.length > 3 ? tones.slice(1) : tones;
  let best = null;
  for (let low = 52; low <= 64; low++) {
    if (!upper.includes(mod(low))) continue;
    const notes = [low];
    for (let n = low + 1; notes.length < upper.length; n++) if (upper.includes(mod(n)) && !notes.some((x) => mod(x) === mod(n))) notes.push(n);
    // a semitone at the bottom of a chord is mud
    const mud = notes[1] - notes[0] === 1 ? 6 : 0;
    const move = before ? notes.reduce((t, n) => t + Math.min(...before.map((b) => Math.abs(b - n))), 0) : Math.abs(notes[0] - 57);
    if (!best || move + mud < best.cost) best = { notes, cost: move + mud };
  }
  // what a held note of the tune may be: not a semitone above a note being played (that one grates)
  const calm = tones.filter((n) => !upper.some((p) => mod(n - p) === 1));
  return { root: mod(root + key), tones, calm: calm.length > 1 ? calm : tones, notes: best.notes };
}
/** the scale over a chord: a note a semitone away from one of the chord's own foreign notes gives way to it */
function scaleOver(chord, key, minor) {
  const scale = (minor ? MINOR : MAJOR).map((n) => mod(n + key));
  const foreign = chord.tones.filter((t) => !scale.includes(t));
  return [...new Set([...scale.filter((n) => !foreign.some((f) => [1, 11].includes(mod(n - f)))), ...foreign])];
}

/* ---------------- melody ---------------- */

const ladder = (pcs, lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => pcs.includes(mod(n)));
const nearest = (list, n) => list.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

/**
 * A four-bar phrase (A A' B A''): two motifs, their steps up and down the scale; the strong beats and the long notes land on
 * the chord. A few hundred are drawn, the best one by ear's rules is kept: mostly steps, leaps that turn back, one summit, a
 * range of about an octave, a rest to breathe, an end that settles.
 */
function melodyOf(rnd, chords, key, minor, rhythms, [lo, hi], steps) {
  let best = null;
  for (let take = 0; take < 400; take++) {
    const a = rnd.pick(rhythms);
    const b = rnd.pick(rhythms.filter((r) => r !== a));
    const walk = (r) => r.map((_, i) => (i ? rnd.pick([-2, -1, -1, -1, 1, 1, 1, 2, 0, 3, -3]) : 0));
    const [wa, wb] = [walk(a), walk(b)];
    let at = lo + (hi - lo) * (0.35 + rnd() * 0.3);
    const bars = chords.map((chord, i) => {
      const [motif, moves] = i % 4 === 2 ? [b, wb] : [a, wa];
      const rungs = ladder(scaleOver(chord, key, minor), lo, hi);
      const own = ladder(chord.calm, lo, hi);
      let p = rungs.indexOf(nearest(rungs, nearest(own, at)));
      const notes = motif.map(([s, len], j) => {
        p = Math.min(rungs.length - 1, Math.max(0, p + moves[j]));
        const strong = s % 8 === 0 || len >= 3 || j === motif.length - 1;
        if (strong) p = rungs.indexOf(nearest(rungs, nearest(own, rungs[p])));
        return { s, len: Math.min(len, steps - s), n: rungs[p], v: 0.72 + (s % 4 === 0 ? 0.12 : 0) + (j === 0 ? 0.06 : 0) };
      });
      at = notes.at(-1).n;
      // the last bar answers: shorter, and it settles
      if (i % 4 === 3 && notes.length > 2) {
        notes.splice(-1, 1);
        const end = notes.at(-1);
        end.n = nearest(own, end.n);
        end.len = Math.max(end.len, 4);
      }
      return notes;
    });
    const line = bars.flat().map((x) => x.n);
    const jumps = line.slice(1).map((n, i) => n - line[i]);
    const range = Math.max(...line) - Math.min(...line);
    const top = line.filter((n) => n === Math.max(...line)).length;
    let score = 0;
    score -= jumps.filter((j) => Math.abs(j) > 7).length * 3 + jumps.filter((j) => j === 0).length * 1.1;
    score += (jumps.filter((j) => Math.abs(j) && Math.abs(j) <= 2).length / jumps.length) * 5;
    score -= jumps.slice(1).filter((j, i) => Math.abs(jumps[i]) > 4 && Math.sign(j) === Math.sign(jumps[i])).length * 2;
    score -= Math.abs(range - 12) * 0.35 + (top - 1) * 0.5;
    score += new Set(line).size >= 5 ? 2 : -2;
    score += mod(line.at(-1) - key) === 0 || [4, 3, 7].includes(mod(line.at(-1) - key)) ? 1.5 : 0;
    score += rnd() * 1.5;
    if (!best || score > best.score) best = { score, bars, contour: jumps };
  }
  return best;
}

/* ---------------- the tune ---------------- */

/** choices of a tune, away from the last ones (`past`, newest first): style, key, chords, instruments, beat */
export function recipeOf(seed, durations, past = [], wish = {}) {
  const rnd = dice(seed);
  const recent = (field, n) => past.slice(0, n).map((p) => p[field]);
  /** a pick among those not used in the last n tunes, or the least recently used */
  const fresh = (list, field, n) => {
    const used = recent(field, n);
    const free = list.filter((x) => !used.includes(x));
    return free.length ? rnd.pick(free) : [...list].sort((a, b) => used.lastIndexOf(b) - used.lastIndexOf(a))[0];
  };
  let name = STYLES[wish.style] ? wish.style : null;
  if (!name) {
    // the styles not heard lately, those whose tempo suits these scenes first
    const lately = recent("style", 7);
    // one that fits less well (the slow ones) still gets its turn, after some fifteen tunes without it
    const due = (s) => (past.length >= 15 && !recent("style", 15).includes(s) ? 2.5 : 0);
    const ranked = Object.keys(STYLES)
      .filter((s) => !lately.includes(s))
      .map((s) => ({ s, cost: tempoFor(durations, STYLES[s].bpm, STYLES[s].meter).cost + rnd() * 2.2 - due(s) }))
      .sort((a, b) => a.cost - b.cost);
    name = ranked[0].s;
  }
  const style = STYLES[name];
  const same = past.filter((p) => p.style === name);
  const unlike = (list, field) => {
    const used = same.slice(0, Math.max(1, list.length - 1)).map((p) => p[field]);
    const free = list.filter((x) => !used.includes(x));
    return rnd.pick(free.length ? free : list);
  };
  const prog = fresh(style.prog, "prog", 6);
  return {
    style: name,
    prog,
    key: fresh([...KEYS.keys()], "key", 5),
    lead: fresh(style.lead, "lead", 4),
    keys: unlike(style.keys, "keys"),
    kit: unlike(style.kit, "kit"),
    bass: unlike(style.bass, "bass"),
    pad: unlike(style.pad, "pad"),
    arp: unlike(style.arp, "arp"),
    beat: unlike([...style.full.keys()], "beat"),
    line: unlike([...style.bassline.keys()], "line"),
    comp: unlike([...style.comp.keys()], "comp"),
    arpWay: rnd.pick(["up", "down", "updown", "broken"]),
  };
}

/** scenes: `{ dur, body, kind }`; gives each one's new length and the notes */
export function compose(scenes, recipe, seed) {
  const rnd = dice(`${seed}/notes`);
  const style = STYLES[recipe.style];
  const { chords: path, minor } = PROGRESSIONS[recipe.prog];
  const { bpm, beat, beats } = tempoFor(scenes.map((s) => s.dur), style.bpm, style.meter);
  const step = beat / 4;
  const steps = style.meter * 4;
  const energy = energyOf(scenes);
  const notes = [];
  const add = (part, t, d, n, v) => notes.push({ part, t: Math.max(0, t), d, n, v: Math.min(1, Math.max(0.05, v)) });

  /* bars: every scene starts one; half a bar at its end when needed; the chords start over with the big scene and the last one */
  const bars = [];
  const starts = [];
  let t = 0;
  let turn = 0;
  let before = null;
  const big = energy.findIndex((e, i) => i && e === 4);
  scenes.forEach((s, i) => {
    starts.push(t);
    if (i === big || i === scenes.length - 1) turn = 0;
    for (let left = beats[i]; left > 0; left -= style.meter) {
      const size = Math.min(left, style.meter);
      const last = i === scenes.length - 1 && left - size <= 0;
      // the last bar comes home
      const symbol = last ? [0, minor ? "m9" : "maj9"] : path[turn % path.length];
      const chord = voicing(symbol, recipe.key, before);
      before = chord.notes;
      bars.push({ t, steps: size * 4, chord, scene: i, turn: turn % 4, level: energy[i], first: left === beats[i], final: left - size <= 0, last });
      turn++;
      t += size * beat;
    }
  });
  const total = t;
  const swung = (s) => s * step + (style.swing && s % 2 ? style.swing * step : 0);
  const human = (ms = 7) => ((rnd() + rnd() - 1) * ms) / 1000;

  /* the melody, over the progression's four chords, and a second verse of it for the big scene */
  const [lo, hi] = recipe.lead.split("@")[1].split("-").map(Number);
  const cycle = [];
  let v = null;
  for (let i = 0; i < 4; i++) cycle.push((v = voicing(path[i % path.length], recipe.key, v?.notes)));
  const tune = melodyOf(rnd, cycle, recipe.key, minor, RHYTHMS[style.rhythm], [lo, hi], steps);

  const beatSet = style.full[recipe.beat];
  const light = style.light[recipe.beat % style.light.length];
  const bassline = style.bassline[recipe.line];
  const comp = style.comp[recipe.comp];
  const strength = { X: 1, x: 0.78, o: 0.42 };
  const moments = scenes.map((s) => momentsOf(s.body));

  bars.forEach((bar, b) => {
    const next = bars[b + 1];
    const { chord, level, steps: size } = bar;
    const scene = starts[bar.scene];
    const at = (s) => bar.t + swung(s);
    // the next scene is fuller: this bar leads into it, with a fill or by falling silent
    const lift = next?.first && next.level > level && next.level >= 3;
    const hush = lift && next.level === 4 && size >= 8;
    const stop = hush ? size - 2 : size;
    // a countdown is running: the tune holds its breath
    const waiting = moments[bar.scene].find((m) => m.type === "left");

    /* drums */
    if (!bar.last) {
      const set = level >= 3 ? beatSet : level === 2 ? { ...light, ...(beatSet.kick && !light.kick ? { kick: beatSet.kick.replace(/o/g, ".") } : {}) } : light;
      for (const [drum, pattern] of Object.entries(set))
        for (let s = 0; s < stop; s++) {
          const hit = strength[pattern[s]];
          if (!hit || (lift && !hush && s >= size - 4 && drum !== "kick")) continue;
          if (hit < 0.5 && rnd.chance(0.15)) continue;
          add("drums", at(s) + human(drum === "kick" ? 2 : 6), 0.12, D[drum], hit * (0.9 + rnd() * 0.14) * (level === 1 ? 0.6 : 1));
        }
      if (lift && !hush) {
        const fill = rnd.pick([["snare", "snare", "snare", "snare"], ["tomHi", "tomMid", "tomMid", "tomLo"], ["snare", null, "snare", "snare"]]);
        fill.forEach((drum, i) => drum && add("drums", at(size - 4 + i), 0.12, D[drum], 0.5 + i * 0.13));
      }
      if (bar.first && level >= 3) add("drums", bar.t, 1.5, recipe.kit === "chip" || level === 4 || bar.scene === 0 ? D.crash : D.splash, level === 4 ? 0.8 : 0.55);
      if (level === 4 && !beatSet.tamb && style.meter === 4) for (const s of [4, 12]) if (s < stop) add("drums", at(s), 0.1, D.tamb, 0.5);
    } else {
      add("drums", bar.t, 1.5, D.crash, 0.6);
      add("drums", bar.t, 0.2, D.kick, 0.9);
    }

    /* bass */
    if (level >= 2 || bar.last) {
      const root = 28 + mod(chord.root - 28);
      const low = root < 31 && !["808", "wave"].includes(recipe.bass) ? root + 12 : root;
      const target = next ? 28 + mod(next.chord.root - 28) : root;
      const tone = { R: low, 5: low + (chord.tones.some((x) => mod(x - chord.root) === 7) ? 7 : 12), 8: low + 12, 3: low + (chord.tones.includes(mod(chord.root + 3)) ? 3 : chord.tones.includes(mod(chord.root + 4)) ? 4 : 5),
        7: low + (chord.tones.includes(mod(chord.root + 11)) ? 11 : chord.tones.includes(mod(chord.root + 10)) ? 10 : 7), a: nearest([target - 1, target + 2, target + 11, target + 14], low) };
      if (bar.last) add("bass", bar.t, size * step * 0.95, low, 0.85);
      else for (const n of bassline) if (n.s < stop) add("bass", at(n.s) + human(4), Math.min(n.len, stop - n.s) * step * 0.93, tone[n.tone], n.v * (0.94 + rnd() * 0.1));
    }

    /* chords */
    if (bar.last) chord.notes.forEach((n, i) => add("keys", bar.t + i * 0.035, size * step, n, 0.7));
    else
      for (const h of level === 1 ? [{ s: 0, len: size - 1, v: 0.6 }] : comp)
        if (h.s < stop) {
          // strummed a little, never two hits quite the same
          const strum = ["0:24", "8:24", "0:46", "0:26", "0:25"].includes(recipe.keys) ? 0.014 : 0.004;
          chord.notes.forEach((n, i) => add("keys", at(h.s) + i * strum + human(5), Math.min(h.len, stop - h.s) * step * 0.95, n, h.v * (0.92 + rnd() * 0.14)));
        }
    if (recipe.pad && (level !== 2 || style.fx.hall)) chord.notes.slice(0, 3).forEach((n) => add("pad", bar.t, (hush ? stop : size) * step * 0.99, n + (level === 4 ? 12 : 0), 0.6));

    /* arpeggio: only when everything plays, and quietly on the bare scenes */
    if ((level === 4 || level === 1) && !bar.last) {
      const [alo, ahi] = recipe.arp.split("@")[1].split("-").map(Number);
      const rungs = ladder(chord.tones, alo, ahi).slice(0, 7);
      const order = { up: (i) => i, down: (i) => rungs.length - 1 - (i % rungs.length), updown: (i) => { const p = i % (2 * rungs.length - 2); return p < rungs.length ? p : 2 * rungs.length - 2 - p; }, broken: (i) => [0, 2, 1, 3, 2, 4, 3, 5][i % 8] }[recipe.arpWay];
      const every = level === 1 || bpm > 124 ? 2 : 1;
      for (let s = 0, i = b; s < stop; s += every, i++) if (!rnd.chance(0.12)) add("arp", at(s), step * every * 0.9, rungs[order(i) % rungs.length], 0.5 + (s % 4 ? 0 : 0.15));
    }

    /* the tune itself: on the full scenes; in a question, until its countdown starts */
    if (!bar.last && (level >= 3 || (waiting && bar.first))) {
      const until = waiting ? scene + waiting.at : Infinity;
      for (const n of tune.bars[bar.turn]) {
        if (n.s >= stop || at(n.s) > until) continue;
        const own = ladder(chord.calm, lo, hi);
        // the chords started over in the middle: a long note still lands on the one playing
        const pitch = n.len >= 3 || n.s % 8 === 0 ? nearest(own, n.n) : n.n;
        const d = Math.min(n.len, stop - n.s) * step * 0.96;
        add("lead", at(n.s) + human(6), d, pitch, n.v * (0.94 + rnd() * 0.1));
        if (level === 4 && n.len >= 2 && pitch - 12 >= lo - 12) add("lead", at(n.s) + 0.006, d, pitch - 12, n.v * 0.5);
      }
    }

    /* the last scene: NookDex's own four notes (sol do ré sol in C), the same in every tune */
    if (bar.last) [7, 12, 14, 19].forEach((n, i) => add("sign", bar.t + [0, 1, 2, 4][i] * Math.max(step, 0.09), i === 3 ? 1.4 : 0.3, 60 + recipe.key - (recipe.key > 6 ? 12 : 0) + n, 0.75 + i * 0.07));
  });

  /* what's on screen, in the tune's key and on its grid */
  const pent = (minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).map((n) => mod(n + recipe.key));
  const climb = ladder(pent, 72, 98);
  const grid = (x) => Math.round(x / step) * step;
  scenes.forEach((s, i) => {
    const seen = new Set();
    for (const m of moments[i]) {
      const t0 = grid(m.at);
      if (m.type === "slam" && !seen.has(t0)) add("hit", starts[i] + t0, 0.3, 0, 0.7);
      if (m.type === "count") {
        // two prices at once (the answers): one run
        if (seen.has("count" + t0)) continue;
        seen.add("count" + t0);
        const n = Math.max(2, Math.round((m.to - t0) / step));
        for (let k = 0; k < n; k++) add("tick", starts[i] + t0 + k * step, 0.08, climb[Math.min(climb.length - 4, Math.round((k / n) * (climb.length - 4)))], 0.3 + (k / n) * 0.3);
        // it lands: two notes of the chord playing then
        const end = starts[i] + t0 + n * step;
        const chord = (bars.findLast((x) => x.t <= end + 0.01) ?? bars[0]).chord;
        ladder(chord.tones, 79, 96).slice(0, 2).forEach((p, k) => add("tick", end + k * 0.05, 0.7, p, 0.8));
      }
      if (m.type === "left") {
        for (let k = 0; k < m.n; k++) add("clock", starts[i] + grid(m.at + k), 0.1, k % 2 ? D.woodLo : D.wood, 0.75);
        add("tick", starts[i] + grid(m.at + m.n), 0.7, nearest(climb, 84), 0.7);
      }
      seen.add(t0);
    }
  });
  return {
    bpm, beat, minor, total, starts, energy, notes: notes.filter((n) => n.t < total).sort((a, b) => a.t - b.t),
    durations: beats.map((n) => n * beat), contour: tune.contour.join(" "), bars,
  };
}
