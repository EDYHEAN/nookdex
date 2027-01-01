// What makes a tune pleasant, as rules, since nobody listens to one before it goes out (Johan, 2027-01-01: « faut créer des
// règles pour qu'on soit certain d'avoir des musiques sympathiques »). Three times: the themes as written (lint, run by
// `music.mjs --check`), the score, and the sound itself. music.mjs draws a tune again until nothing is said against it.
import { chordOf, mod, phraseOf } from "./compose.mjs";
import { RATE } from "./mix.mjs";
import { STYLES } from "./styles.mjs";
import { THEMES } from "./themes.mjs";

const TRIAD = { m: [0, 3, 7], "": [0, 4, 7] };

/* ---------------- a theme, as written ---------------- */

/** what breaks a rule in the themes: a list of sentences */
export function lint(themes = THEMES) {
  const said = [];
  const runs = [];
  for (const [name, theme] of Object.entries(themes)) {
    const phrases = {};
    for (const p of ["a", "b", "c"]) {
      const say = (text) => said.push(`${name}/${p}: ${text}`);
      let bars;
      try {
        bars = phrases[p] = phraseOf(theme[p]);
      } catch (e) {
        say(e.message);
        continue;
      }
      if (bars.length !== 4) say(`${bars.length} bars, not 4`);
      bars.forEach((b, i) => b.steps !== 16 && say(`bar ${i + 1} has ${b.steps} steps, not 16`));
      const line = bars.flatMap((b) => b.notes);
      const pitches = line.map((n) => n.n);
      if (Math.min(...pitches) < 67 || Math.max(...pitches) > 89) say("out of the range a voice would sing (G4 to F6)");
      if (Math.max(...pitches) - Math.min(...pitches) > 17) say("spreads over more than an octave and a half");
      if (line.length > 24) say(`${line.length} notes in four bars: too busy`);
      if (line.some((n) => n.len < 2)) say("a note shorter than an eighth");
      const jumps = pitches.slice(1).map((n, i) => n - pitches[i]);
      if (jumps.some((j) => Math.abs(j) > 12)) say("a leap of more than an octave");
      if (jumps.filter((j) => Math.abs(j) <= 4).length < jumps.length * 0.6) say("more leaps than steps");
      // a held note belongs to its chord, or colours it: never a semitone over one of its three main notes
      bars.forEach((b, i) =>
        b.notes.filter((n) => n.len >= 6 || (n.len >= 4 && n.s % 8 === 0)).forEach((n) => {
          const c = b.chords.findLast((x) => x.s <= n.s);
          const main = (TRIAD[/^(m(?!aj)|dim)/.test(c.quality) ? "m" : ""]).map((x) => mod(x + c.root));
          if (!/sus/.test(c.quality) && main.some((t) => mod(n.n - t) === 1)) say(`bar ${i + 1}: a held note grates on ${c.text}`);
        }));
      runs.push({ name, p, run: line.slice(0, 7).map((n, i) => (i ? `${n.n - line[i - 1].n}:${n.len}` : "")).join(" ") });
    }
    const last = phrases.b?.[3];
    if (last) {
      const tonic = chordOf(theme.minor ? "Am" : "C");
      const end = last.notes.at(-1);
      if (last.chords.length !== 1 || last.chords[0].root !== tonic.root) said.push(`${name}/b: doesn't come home (its last bar: one ${theme.minor ? "A minor" : "C"} chord)`);
      if (end.len < 12 || !TRIAD[theme.minor ? "m" : ""].includes(mod(end.n - tonic.root))) said.push(`${name}/b: its last note isn't held on the home chord`);
    }
    for (const m of theme.mood) if (!Object.values(STYLES).some((s) => s.moods.includes(m))) said.push(`${name}: no clothes for the mood ${m}`);
  }
  runs.forEach((x, i) => runs.slice(i + 1).forEach((y) => x.run === y.run && x.name !== y.name && said.push(`${x.name}/${x.p} starts like ${y.name}/${y.p}`)));
  return said;
}

/* ---------------- a score ---------------- */

/** what's wrong in a score, given the scenes' own lengths */
export function judgeScore(score, durations) {
  const said = [];
  const { notes, beat, bpm, starts, total } = score;
  if (bpm < 64 || bpm > 122) said.push(`${bpm} bpm`);
  const over = score.durations.map((d, i) => d - durations[i]);
  if (Math.min(...over) < -0.04) said.push("a scene cut short");
  if (Math.max(...over) > 0.95) said.push(`a scene waits ${Math.max(...over).toFixed(2)} s for the beat`);
  if (starts.some((t) => Math.abs(t / beat - Math.round(t / beat)) > 1e-6)) said.push("a cut off the beat");
  const tune = notes.filter((n) => n.part === "lead" || n.part === "other");
  const rate = tune.length / total;
  if (rate > 3) said.push(`${rate.toFixed(1)} notes of the tune a second: too busy`);
  if (rate < 0.5) said.push("hardly any tune");
  // the first note of the tune within the first scene or so
  if (tune[0]?.t > 6.5) said.push(`the tune waits ${tune[0].t.toFixed(1)} s`);
  // a note of the tune longer than an eighth against what's held with it: no semitone, no minor ninth over a chord's note
  const held = notes.filter((n) => ["keys", "arp", "pad", "counter"].includes(n.part));
  const rubs = tune.filter((n) => n.d > beat * 0.6 && held.some((k) => Math.min(k.t + k.d, n.t + n.d) - Math.max(k.t, n.t) > 0.28 && (Math.abs(k.n - n.n) === 1 || (n.n > k.n && mod(n.n - k.n) === 1))));
  if (rubs.length) said.push(`${rubs.length} notes of the tune grate on the chords (${rubs.slice(0, 3).map((n) => `${n.t.toFixed(1)} s ${n.n} on ${held.filter((k) => k.t < n.t + n.d && k.t + k.d > n.t && mod(n.n - k.n) === 1).map((k) => k.part + k.n)[0]}`).join(", ")})`);
  const ring = notes.filter((n) => n.part === "chime" && tune.some((k) => k.t < n.t + 0.4 && k.t + k.d > n.t + 0.1 && [1, 11].includes(mod(k.n - n.n))));
  if (ring.length > 2) said.push(`${ring.length} chimes out of tune`);
  return said;
}

/* ---------------- the sound ---------------- */

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) ([re[i], re[j]] = [re[j], re[i]]), ([im[i], im[j]] = [im[j], im[i]]);
  }
  for (let l = 2; l <= n; l <<= 1) {
    const [c, s] = [Math.cos((-2 * Math.PI) / l), Math.sin((-2 * Math.PI) / l)];
    for (let i = 0; i < n; i += l)
      for (let k = 0, wr = 1, wi = 0; k < l / 2; k++) {
        const [p, q] = [i + k, i + k + l / 2];
        const [tr, ti] = [re[q] * wr - im[q] * wi, re[q] * wi + im[q] * wr];
        (re[q] = re[p] - tr), (im[q] = im[p] - ti), (re[p] += tr), (im[p] += ti);
        [wr, wi] = [wr * c - wi * s, wr * s + wi * c];
      }
  }
}
/** the share of the sound in each zone, in dB of the whole */
export function zones([l, r]) {
  const N = 4096;
  const sum = new Float64Array(N / 2);
  for (let o = 0; o + N < l.length; o += N * 2) {
    const [re, im] = [new Float64Array(N), new Float64Array(N)];
    for (let i = 0; i < N; i++) re[i] = (l[o + i] + r[o + i]) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let i = 1; i < N / 2; i++) sum[i] += re[i] ** 2 + im[i] ** 2;
  }
  const part = (lo, hi) => sum.reduce((a, x, i) => a + ((i * RATE) / N >= lo && (i * RATE) / N < hi ? x : 0), 0);
  const all = part(20, 20000);
  const share = (lo, hi) => +(10 * Math.log10(part(lo, hi) / all + 1e-9)).toFixed(1);
  return { low: share(20, 160), body: share(160, 700), song: share(700, 2800), edge: share(2800, 7000), air: share(7000, 20000) };
}

/** what's wrong in the sound: too loud, harsh, muddy, hollow, jumpy, or a tune nobody hears */
export function judgeSound(played) {
  const said = [];
  const z = zones(played.samples);
  if (Math.abs(played.lufs + 14) > 1) said.push(`${played.lufs} LUFS`);
  if (!(played.peak < -0.8)) said.push(`peak ${played.peak} dB`);
  if (z.edge > -13) said.push(`harsh (${z.edge} dB at 3-7 kHz)`);
  if (z.air > -22) said.push(`hissy (${z.air} dB over 7 kHz)`);
  if (z.low > -2.5) said.push(`boomy (${z.low} dB under 160 Hz)`);
  if (z.song < -14) said.push(`dull: a phone hardly plays it (${z.song} dB at 0.7-2.8 kHz)`);
  if (played.tune < -1.5) said.push(`the tune is buried (${played.tune} dB over the rest)`);
  // the level, by 0.4 s: no hole, no start
  const win = Math.round(0.4 * RATE);
  const level = [];
  for (let i = 0; i + win <= played.samples[0].length - RATE * 1.2; i += win) {
    let s = 0;
    for (let k = i; k < i + win; k++) s += played.samples[0][k] ** 2 + played.samples[1][k] ** 2;
    level.push(10 * Math.log10(s / win / 2 + 1e-9));
  }
  const mid = [...level].sort((a, b) => a - b)[level.length >> 1];
  if (level.some((x) => x < mid - 16)) said.push("a hole in the music");
  if (level.some((x) => x > mid + 7.5)) said.push("a burst of sound");
  if (level.slice(1).some((x, i) => x - level[i] > 10)) said.push("a start that makes one jump");
  return { said, zones: z };
}
