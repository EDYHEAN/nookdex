// Plays a score (compose.mjs) and mixes it: sampled instruments (GeneralUser GS through spessasynth_core), each part on its own
// track with its level, place, filter, echo and room, a worn tape and a little dust for the lofi, then the master at the loudness
// TikTok and Instagram play at (-14 LUFS). Nothing but numbers: no sound card, no random. judge.mjs listens to the result.
import { readFileSync } from "node:fs";
import { SoundBankLoader, SpessaSynthProcessor } from "spessasynth_core";
import { dice } from "./compose.mjs";
import { D, STYLES } from "./styles.mjs";

export const RATE = 48000;
const TAIL = 1.2;
const db = (x) => 10 ** (x / 20);
const stereo = (n) => [new Float32Array(n), new Float32Array(n)];

/* ---------------- filters and rooms ---------------- */

/** a second-order filter over a track, in place */
function filter(track, type, freq, q = 0.707, gain = 0) {
  const w = (2 * Math.PI * freq) / RATE;
  const [cos, alpha, A] = [Math.cos(w), Math.sin(w) / (2 * q), 10 ** (gain / 40)];
  let b0, b1, b2, a0, a1, a2;
  if (type === "low") [b0, b1, b2, a0, a1, a2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  else if (type === "high") [b0, b1, b2, a0, a1, a2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  else if (type === "band") [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha];
  else if (type === "bell") [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  else {
    const s = 2 * Math.sqrt(A) * alpha;
    const up = type === "highshelf" ? -1 : 1;
    b0 = A * (A + 1 - up * (A - 1) * cos + s);
    b1 = up * 2 * A * (A - 1 - up * (A + 1) * cos);
    b2 = A * (A + 1 - up * (A - 1) * cos - s);
    a0 = A + 1 + up * (A - 1) * cos + s;
    a1 = up * -2 * (A - 1 + up * (A + 1) * cos);
    a2 = A + 1 + up * (A - 1) * cos - s;
  }
  for (const c of track) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < c.length; i++) {
      const x = c[i];
      const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      c[i] = y;
    }
  }
  return track;
}

/** a room (Freeverb): eight damped combs, four all-passes a side */
function room(input, size, damp) {
  const out = stereo(input.length);
  const k = RATE / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  [0, 23].forEach((spread, side) => {
    const sum = out[side];
    for (const c of combs) {
      const buf = new Float32Array(Math.round((c + spread) * k));
      let p = 0, low = 0;
      for (let i = 0; i < input.length; i++) {
        const y = buf[p];
        low = y * (1 - damp) + low * damp;
        buf[p] = input[i] + low * size;
        if (++p === buf.length) p = 0;
        sum[i] += y * 0.125;
      }
    }
    for (const a of [556, 441, 341, 225]) {
      const buf = new Float32Array(Math.round((a + spread) * k));
      let p = 0;
      for (let i = 0; i < sum.length; i++) {
        const y = buf[p];
        const x = sum[i];
        buf[p] = x + y * 0.5;
        sum[i] = y - x;
        if (++p === buf.length) p = 0;
      }
    }
  });
  return filter(out, "high", 220);
}

/** an echo bouncing left and right */
function echo([l, r], time, feedback) {
  const d = Math.round(time * RATE);
  const out = stereo(l.length);
  for (let i = d; i < l.length; i++) {
    out[0][i] = (l[i - d] + r[i - d]) * 0.5 + out[1][i - d] * feedback;
    out[1][i] = out[0][i - d] * 0.9;
  }
  return filter(filter(out, "low", 4200), "high", 300);
}

/* ---------------- the tracks ---------------- */

/** the sampled parts, each rendered dry on its own track */
function play(parts, length, bankFile) {
  // read again for each tune (70 ms): destroying the synth takes the bank with it
  const b = readFileSync(bankFile);
  const bank = SoundBankLoader.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const synth = new SpessaSynthProcessor(RATE, { effectsEnabled: false, eventsEnabled: false });
  synth.soundBankManager.addSoundBank(bank, "gs");
  synth.onMissingPreset = (p) => {
    throw new Error(`no instrument ${p.bankMSB}:${p.program} in the bank`);
  };
  const events = [];
  const outs = Array.from({ length: 16 }, () => stereo(length));
  parts.forEach(({ channel, sound, notes }) => {
    const [msb, program] = sound.split("@")[0].split(":").map(Number);
    if (channel !== 9) synth.controllerChange(channel, 0, msb);
    synth.programChange(channel, program);
    for (const n of notes) {
      const vel = Math.round(30 + n.v * 90);
      events.push({ at: n.t * RATE, run: () => synth.noteOn(channel, n.n, vel) }, { at: (n.t + n.d) * RATE, run: () => synth.noteOff(channel, n.n) });
    }
  });
  events.sort((a, b) => a.at - b.at);
  const [l, r] = stereo(128);
  const block = Array.from({ length: 16 }, () => stereo(128));
  for (let i = 0, e = 0; i + 128 <= length; i += 128) {
    while (e < events.length && events[e].at < i + 64) events[e++].run();
    for (const b of block) (b[0].fill(0), b[1].fill(0));
    synth.process(l.fill(0), r.fill(0), 0, 128, block);
    block.forEach((b, c) => (outs[c][0].set(b[0], i), outs[c][1].set(b[1], i)));
  }
  synth.destroy();
  return outs;
}

/** how loud a track is while it plays (the silent parts don't count) */
function loudness(track) {
  const win = 4800;
  const levels = [];
  for (let i = 0; i + win <= track[0].length; i += win) {
    let s = 0;
    for (let k = i; k < i + win; k++) s += track[0][k] ** 2 + track[1][k] ** 2;
    levels.push(s / win / 2);
  }
  const top = Math.max(...levels);
  const on = levels.filter((x) => x > top * 0.02);
  return 10 * Math.log10(on.reduce((a, b) => a + b, 0) / on.length + 1e-12);
}

/** LUFS (ITU BS.1770, gated) */
export function lufs(mix) {
  const k = mix.map((c) => Float32Array.from(c));
  const run = (b0, b1, b2, a1, a2) => {
    for (const c of k) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < c.length; i++) {
        const x = c[i];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        c[i] = y;
      }
    }
  };
  run(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  run(1, -2, 1, -1.99004745483398, 0.99007225036621);
  const blocks = [];
  for (let i = 0; i + 19200 <= k[0].length; i += 4800) {
    let s = 0;
    for (let j = i; j < i + 19200; j++) s += k[0][j] ** 2 + k[1][j] ** 2;
    blocks.push(s / 19200);
  }
  const mean = (x) => x.reduce((a, b) => a + b, 0) / (x.length || 1);
  const loud = (x) => -0.691 + 10 * Math.log10(x + 1e-12);
  const heard = blocks.filter((b) => loud(b) > -70);
  return loud(mean(heard.filter((b) => loud(b) > loud(mean(heard)) - 10)));
}

/* Each part: level while it plays (dB), place (-1 left … 1 right), what's cut below and above, room, echo. */
const TRACKS = {
  drums: { level: -25.5, pan: 0, room: 0.08 },
  bass: { level: -21, pan: 0, above: 2200 },
  keys: { level: -23.5, pan: -0.16, below: 150, room: 0.16 },
  arp: { level: -24, pan: -0.14, below: 150, above: 3800, room: 0.2 },
  pad: { level: -31, pan: 0.12, below: 230, above: 5000, room: 0.3 },
  counter: { level: -29, pan: 0.28, below: 240, above: 6000, room: 0.3 },
  lead: { level: -18.5, pan: 0.04, below: 200, above: 6500, room: 0.2, echo: 0.1 },
  other: { level: -19, pan: -0.06, below: 200, above: 6500, room: 0.22, echo: 0.12 },
  double: { level: -28, pan: 0.2, below: 200, above: 5500, room: 0.26 },
  chime: { level: -28.5, pan: 0.22, below: 500, above: 6000, room: 0.34, echo: 0.2 },
  sign: { level: -23, pan: 0, below: 300, room: 0.34, echo: 0.2 },
};
/** the bright ones, softened a little more: harmonica, violin, trumpet, oboe */
const BRIGHT = { "0:22": 3600, "0:40": 4200, "0:59": 3000, "0:68": 3800 };
/** parts of the accompaniment, for the judge */
const BEHIND = ["keys", "arp", "pad", "counter", "double", "bass"];

/** the tune as stereo samples, and its measures */
export function mix(score, recipe, seed, bankFile) {
  const look = STYLES[recipe.style];
  const { fx } = look;
  const lofi = look.family === "lofi";
  const rnd = dice(`${seed}/mix`);
  const length = Math.ceil((score.total + TAIL) * RATE / 128) * 128;
  const of = (part) => score.notes.filter((n) => n.part === part);
  const sounds = { lead: recipe.lead, other: recipe.other, keys: recipe.keys, arp: recipe.arp, pad: recipe.pad, counter: recipe.counter, bass: recipe.bass,
    double: lofi ? recipe.pad : "0:48", chime: look.chime, sign: look.sign };
  // channel 9 is the drums'
  const sampled = Object.entries(sounds)
    .filter(([part, sound]) => sound && of(part).length)
    .map(([part, sound], i) => ({ part, channel: i < 9 ? i : i + 1, sound, notes: of(part) }));
  sampled.push({ part: "drums", channel: 9, sound: recipe.kit, notes: of("drums") });
  const outs = play(sampled, length, bankFile);

  /* levels, places, sends */
  const bus = stereo(length);
  const roomIn = new Float32Array(length);
  const echoIn = stereo(length);
  // the chords give way a moment to the kick
  const duck = new Float32Array(length).fill(1);
  if (fx.duck)
    for (const k of of("drums").filter((n) => n.n === D.kick)) {
      const from = Math.round(k.t * RATE);
      for (let i = 0; i < 0.26 * RATE && from + i < length; i++) duck[from + i] = Math.min(duck[from + i], 1 - fx.duck * (1 - i / (0.26 * RATE)) ** 1.6);
    }
  const power = { tune: 0, behind: 0 };
  for (const { part, channel, sound, notes } of sampled) {
    const set = TRACKS[part];
    const track = outs[channel];
    if (!notes.length) continue;
    if (set.below) filter(track, "high", set.below);
    const above = BRIGHT[sound.split("@")[0]] ?? set.above;
    if (above) filter(track, "low", above);
    // a little presence: the tune is what a phone's speaker must say
    if (part === "lead" || part === "other") filter(track, "bell", 1900, 0.8, lofi ? 3 : 1.5);
    if (part === "drums") filter(track, "low", fx.warm ?? 9000);
    // the bank's own room noise and a soft attack's hiss stay under the tune
    const gain = db(set.level - loudness(track));
    const [gl, gr] = [Math.cos(((set.pan + 1) * Math.PI) / 4) * Math.SQRT2, Math.sin(((set.pan + 1) * Math.PI) / 4) * Math.SQRT2];
    const ducked = ["keys", "pad", "arp"].includes(part);
    const wet = (set.room ?? 0) * (fx.hall ? 1.5 : 1);
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const g = gain * (ducked ? duck[i] : 1);
      const [l, r] = [track[0][i] * g * gl, track[1][i] * g * gr];
      sum += l * l + r * r;
      bus[0][i] += l;
      bus[1][i] += r;
      roomIn[i] += (l + r) * 0.5 * wet;
      if (set.echo) (echoIn[0][i] += l * set.echo), (echoIn[1][i] += r * set.echo);
    }
    if (part === "lead" || part === "other") power.tune += sum;
    else if (BEHIND.includes(part)) power.behind += sum;
  }
  const wetRoom = room(roomIn, fx.hall ? 0.9 : 0.82, 0.4);
  const wetEcho = echo(echoIn, score.beat * 0.75, 0.3);
  for (const c of [0, 1]) for (let i = 0; i < length; i++) bus[c][i] += wetRoom[c][i] * 1.6 + wetEcho[c][i];

  /* colour: a worn tape and a vinyl's dust */
  if (fx.wow) {
    const dry = bus.map((c) => Float32Array.from(c));
    for (let i = 0; i < length; i++) {
      const t = i / RATE;
      const back = (0.0022 + 0.0009 * Math.sin(2 * Math.PI * 0.5 * t) + 0.00006 * Math.sin(2 * Math.PI * 5.7 * t)) * RATE;
      const p = Math.max(0, i - back);
      const k = Math.floor(p);
      for (const c of [0, 1]) bus[c][i] = dry[c][k] + ((dry[c][k + 1] ?? 0) - dry[c][k]) * (p - k);
    }
  }
  if (fx.warm) filter(bus, "low", fx.warm * 1.25);
  if (fx.crackle) {
    const dust = stereo(length);
    for (let i = 0; i < length; i++) {
      const hiss = (rnd() - 0.5) * 0.0016;
      dust[0][i] += hiss;
      dust[1][i] += hiss * 0.8 + (rnd() - 0.5) * 0.0005;
      if (rnd() < 7 / RATE) {
        const pop = (rnd() - 0.5) * (rnd() < 0.1 ? 0.06 : 0.022);
        const side = rnd();
        for (let k = 0; k < 26 && i + k < length; k++) (dust[0][i + k] += pop * (1 - side) * Math.exp(-k / 5)), (dust[1][i + k] += pop * side * Math.exp(-k / 5));
      }
    }
    filter(filter(dust, "high", 500), "low", 5000);
    for (const c of [0, 1]) for (let i = 0; i < length; i++) bus[c][i] += dust[c][i] * fx.crackle;
  }

  return { ...master(bus, score.total), tune: +(10 * Math.log10(power.tune / power.behind)).toFixed(1) };
}

/** the whole at -14 LUFS: a gentle squeeze, then a limiter that sees 4 ms ahead */
function master(bus, total) {
  filter(bus, "high", 30);
  const end = Math.round(total * RATE);
  let out = bus.map((c) => c.slice(0, end));
  // glue: 2:1 over -20 dB, slow
  let env = 0;
  for (let i = 0; i < end; i++) {
    const p = (out[0][i] ** 2 + out[1][i] ** 2) / 2;
    env += (p - env) * (p > env ? 0.0014 : 0.00014);
    const over = 10 * Math.log10(env + 1e-9) + 20;
    if (over > 0) for (const c of out) c[i] *= db(-over / 2);
  }
  // the end rings out within the video
  const fade = Math.round(Math.min(1.1, total / 8) * RATE);
  for (let i = 0; i < fade; i++) for (const c of out) c[end - 1 - i] *= Math.sin((i / fade) * (Math.PI / 2));
  const ceiling = db(-1.6);
  const ahead = Math.round(0.004 * RATE);
  const limit = (gain) => {
    const res = stereo(end);
    const need = new Float32Array(end);
    for (let i = 0; i < end; i++) need[i] = Math.min(1, ceiling / (Math.max(Math.abs(out[0][i]), Math.abs(out[1][i])) * gain + 1e-9));
    let g = 1;
    for (let i = 0; i < end; i++) {
      let want = 1;
      for (let k = 0; k <= ahead && i + k < end; k++) if (need[i + k] < want) want = need[i + k];
      g = want < g ? Math.max(want, g - (g - want) * 0.06) : g + (want - g) * 0.0003;
      g = Math.min(g, need[i]);
      for (const c of [0, 1]) res[c][i] = out[c][i] * gain * g;
    }
    return res;
  };
  let gain = db(-14 - lufs(out));
  let done = limit(gain);
  for (let k = 0; k < 2; k++) {
    gain *= db(-14 - lufs(done));
    done = limit(gain);
  }
  return { samples: done, lufs: +lufs(done).toFixed(1), peak: +(20 * Math.log10(done.reduce((m, c) => c.reduce((a, x) => Math.max(a, Math.abs(x)), m), 0))).toFixed(1) };
}

/** 16-bit WAV */
export function wav([l, r]) {
  const b = Buffer.alloc(44 + l.length * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4);
  }
  return b;
}
