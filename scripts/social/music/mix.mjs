// Plays a score (compose.mjs) and mixes it: sampled instruments (GeneralUser GS through spessasynth_core), a few voices of our
// own (the Game Boy's pulse waves, an 808), each part on its own track with its level, place, filter, echo and room, then the
// master at the loudness TikTok and Instagram play at (-14 LUFS). Nothing but numbers: no sound card, no random.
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

/* ---------------- our own voices ---------------- */

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
/** softens a pulse's edge over one sample: no aliasing */
const blep = (t, dt) => (t < dt ? ((t /= dt), t + t - t * t - 1) : t > 1 - dt ? ((t = (t - 1) / dt), t * t + t + t + 1) : 0);

const VOICES = {
  /** the Game Boy's square channels: a duty cycle, a stepped fade, a late vibrato */
  pulse(out, note, duty) {
    const [from, to] = [Math.round(note.t * RATE), Math.round((note.t + note.d) * RATE)];
    let ph = 0;
    for (let i = from; i < Math.min(to + 480, out.length); i++) {
      const t = (i - from) / RATE;
      const f = hz(note.n) * (t > 0.16 ? 1 + Math.sin(t * 36) * 0.006 : 1);
      const dt = f / RATE;
      ph = (ph + dt) % 1;
      const wave = (ph < duty ? 1 : -1) + blep(ph, dt) - blep((ph - duty + 1) % 1, dt);
      const env = Math.ceil(Math.max(0.35, 1 - t * 2.2) * 15) / 15;
      out[i] += (wave - (2 * duty - 1)) * env * note.v * 0.3 * (i > to ? 1 - (i - to) / 480 : Math.min(1, (i - from) / 40));
    }
  },
  /** its wave channel: a triangle in 16 steps */
  wave(out, note) {
    const [from, to] = [Math.round(note.t * RATE), Math.round((note.t + note.d) * RATE)];
    let ph = 0;
    for (let i = from; i < Math.min(to + 240, out.length); i++) {
      ph = (ph + hz(note.n + 12) / RATE) % 1;
      const tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4;
      out[i] += ((Math.round(tri * 7.5) / 7.5) * 0.35 + tri * 0.3) * note.v * (i > to ? 1 - (i - to) / 240 : Math.min(1, (i - from) / 60));
    }
  },
  /** an 808: a sine that falls into its note and rings, driven enough for a phone's speaker to show it */
  808(out, note) {
    const from = Math.round(note.t * RATE);
    const len = Math.round(Math.max(note.d, 0.25) * RATE);
    let ph = 0;
    for (let i = 0; i < len + 1200 && from + i < out.length; i++) {
      const t = i / RATE;
      ph += (hz(note.n) * (1 + 1.6 * Math.exp(-t * 45))) / RATE;
      const env = Math.exp(-t * 1.5) * Math.min(1, i / 60) * (i > len ? 1 - (i - len) / 1200 : 1);
      out[from + i] += Math.tanh(Math.sin(2 * Math.PI * ph) * 2.6) * env * note.v * 0.6;
    }
  },
};

/** the Game Boy's noise channel as a drum kit */
function chipDrum(out, note, rnd) {
  const from = Math.round(note.t * RATE);
  const shape = { [D.kick]: [0.13, 1], [D.snare]: [0.14, 5], [D.hat]: [0.035, 1], [D.crash]: [0.55, 3], [D.tamb]: [0.05, 2], [D.tomHi]: [0.1, 1], [D.tomMid]: [0.1, 1], [D.tomLo]: [0.12, 1] }[note.n] ?? [0.05, 2];
  let ph = 0, hold = 0, noise = 0;
  const pitch = { [D.kick]: 150, [D.tomHi]: 330, [D.tomMid]: 250, [D.tomLo]: 180 }[note.n];
  for (let i = 0; i < shape[0] * RATE && from + i < out.length; i++) {
    const t = i / RATE;
    const env = Math.ceil((1 - t / shape[0]) * 15) / 15;
    if (pitch) {
      ph = (ph + (pitch * Math.exp(-t * 16) + 42) / RATE) % 1;
      out[from + i] += (ph < 0.5 ? 1 : -1) * env * note.v * 0.5;
    } else {
      if (--hold < 0) (hold = shape[1]), (noise = rnd() * 2 - 1);
      out[from + i] += noise * env * env * note.v * 0.45;
    }
  }
}

/** a slam on screen: a soft thump, and its dust */
function thump(out, note, rnd) {
  const from = Math.round(note.t * RATE);
  let ph = 0, low = 0;
  for (let i = 0; i < 0.28 * RATE && from + i < out.length; i++) {
    const t = i / RATE;
    ph += (58 + 110 * Math.exp(-t * 38)) / RATE;
    low += ((rnd() * 2 - 1) - low) * 0.22;
    out[from + i] += (Math.sin(2 * Math.PI * ph) * Math.exp(-t * 15) + low * Math.exp(-t * 42) * 0.8) * note.v * 0.7;
  }
}
/** the 3-2-1: a wooden tick */
function tick(out, note) {
  const from = Math.round(note.t * RATE);
  const f = note.n === D.wood ? 1180 : 880;
  for (let i = 0; i < 0.09 * RATE && from + i < out.length; i++) {
    const t = i / RATE;
    out[from + i] += (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 2.7 * t)) * Math.exp(-t * 62) * note.v * 0.5;
  }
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
  drums: { level: -17, pan: 0, room: 0.06 },
  bass: { level: -18.5, pan: 0, above: 3500 },
  keys: { level: -23, pan: -0.18, below: 170, room: 0.16 },
  pad: { level: -30, pan: 0.1, below: 260, room: 0.3 },
  arp: { level: -28.5, pan: 0.35, below: 320, room: 0.2, echo: 0.25 },
  lead: { level: -19.5, pan: 0.04, below: 240, room: 0.16, echo: 0.16 },
  sign: { level: -19, pan: 0, below: 300, room: 0.3, echo: 0.2 },
  tick: { level: -27, pan: 0.12, below: 500, room: 0.15, echo: 0.1 },
  hit: { level: -23, pan: 0, room: 0.05 },
  clock: { level: -25, pan: -0.1, room: 0.12 },
};

/** the tune as stereo samples, and its measures */
export function mix(score, recipe, seed, bankFile) {
  const { fx } = STYLES[recipe.style];
  const rnd = dice(`${seed}/mix`);
  const length = Math.ceil((score.total + TAIL) * RATE / 128) * 128;
  const of = (part) => score.notes.filter((n) => n.part === part);
  const chip = recipe.kit === "chip";
  const tracks = {};
  const sampled = [];
  const sounds = { bass: recipe.bass, keys: recipe.keys, pad: recipe.pad, arp: recipe.arp, lead: recipe.lead,
    sign: chip ? "pulse25" : "0:8", tick: chip ? "pulse12" : recipe.style === "lofi" || recipe.style === "tropical" ? "0:108" : "0:9" };
  Object.entries(sounds).forEach(([part, sound], channel) => {
    const notes = of(part);
    if (!sound || !notes.length) return;
    const own = sound.split("@")[0];
    if (own.includes(":")) return void sampled.push({ part, channel, sound, notes });
    const [l, r] = (tracks[part] = stereo(length));
    for (const n of notes) own.startsWith("pulse") ? VOICES.pulse(l, n, +own.slice(5) / 100) : VOICES[own](l, n);
    r.set(l);
  });
  if (!chip) sampled.push({ part: "drums", channel: 9, sound: recipe.kit, notes: of("drums") });
  const outs = play(sampled, length, bankFile);
  for (const s of sampled) tracks[s.part] = outs[s.channel];
  const made = (part, draw) => {
    const [l, r] = (tracks[part] = stereo(length));
    for (const n of of(part)) draw(l, n, rnd);
    r.set(l);
  };
  if (chip) made("drums", chipDrum);
  made("hit", thump);
  made("clock", tick);

  /* levels, places, sends */
  const bus = stereo(length);
  const roomIn = new Float32Array(length);
  const echoIn = stereo(length);
  // everything gives way a moment to the kick
  const duck = new Float32Array(length).fill(1);
  if (fx.duck)
    for (const k of of("drums").filter((n) => n.n === D.kick)) {
      const from = Math.round(k.t * RATE);
      for (let i = 0; i < 0.24 * RATE && from + i < length; i++) duck[from + i] = Math.min(duck[from + i], 1 - fx.duck * (1 - i / (0.24 * RATE)) ** 1.6);
    }
  const measures = {};
  for (const [part, track] of Object.entries(tracks)) {
    const set = TRACKS[part];
    if (!of(part).length) continue;
    if (set.below) filter(track, "high", set.below);
    if (set.above && !chip) filter(track, "low", set.above);
    if (part === "drums" && fx.warm) filter(track, "low", fx.warm);
    const gain = db(set.level - loudness(track));
    measures[part] = +(20 * Math.log10(gain)).toFixed(1);
    const [gl, gr] = [Math.cos(((set.pan + 1) * Math.PI) / 4) * Math.SQRT2, Math.sin(((set.pan + 1) * Math.PI) / 4) * Math.SQRT2];
    const ducked = ["bass", "keys", "pad", "arp"].includes(part);
    const wet = (set.room ?? 0) * (fx.dry ? 0.35 : fx.hall ? 1.5 : 1);
    for (let i = 0; i < length; i++) {
      const g = gain * (ducked ? duck[i] : 1);
      const [l, r] = [track[0][i] * g * gl, track[1][i] * g * gr];
      bus[0][i] += l;
      bus[1][i] += r;
      roomIn[i] += (l + r) * 0.5 * wet;
      if (set.echo) (echoIn[0][i] += l * set.echo), (echoIn[1][i] += r * set.echo);
    }
  }
  const wetRoom = room(roomIn, fx.hall ? 0.9 : 0.8, 0.35);
  const wetEcho = echo(echoIn, score.beat * 0.75, 0.35);
  for (const c of [0, 1]) for (let i = 0; i < length; i++) bus[c][i] += wetRoom[c][i] * 1.6 + wetEcho[c][i];

  /* a breath of noise into each cut, longer before the big scene */
  const big = score.energy.findIndex((e, i) => i && e === 4);
  score.starts.slice(1).forEach((at, i) => {
    const long = i + 1 === big;
    const len = Math.round((long ? Math.min(score.beat * 4, 1.6) : 0.28) * RATE);
    const from = Math.round(at * RATE) - len;
    const noise = stereo(len);
    for (const c of noise) for (let k = 0; k < len; k++) c[k] = (rnd() * 2 - 1) * (k / len) ** 2.2;
    filter(filter(noise, "high", long ? 900 : 1500), "low", fx.warm ? 5000 : 8500);
    for (const c of [0, 1]) for (let k = 0; k < len; k++) if (from + k >= 0) bus[c][from + k] += noise[c][k] * (long ? 0.06 : 0.035);
  });

  /* colour: a worn tape and a vinyl's dust, or a filter opening */
  if (fx.wow) {
    const dry = bus.map((c) => Float32Array.from(c));
    for (let i = 0; i < length; i++) {
      const t = i / RATE;
      const back = (0.0022 + 0.0011 * Math.sin(2 * Math.PI * 0.55 * t) + 0.00012 * Math.sin(2 * Math.PI * 6.3 * t)) * RATE;
      const p = Math.max(0, i - back);
      const k = Math.floor(p);
      for (const c of [0, 1]) bus[c][i] = dry[c][k] + ((dry[c][k + 1] ?? 0) - dry[c][k]) * (p - k);
    }
  }
  if (fx.warm) filter(bus, "low", fx.warm * 1.5);
  if (fx.bright) filter(bus, "highshelf", 7000, 0.707, 2);
  if (fx.crackle) {
    const dust = stereo(length);
    for (let i = 0; i < length; i++) {
      const hiss = (rnd() - 0.5) * 0.0016;
      dust[0][i] += hiss;
      dust[1][i] += hiss * 0.8 + (rnd() - 0.5) * 0.0005;
      if (rnd() < 9 / RATE) {
        const pop = (rnd() - 0.5) * (rnd() < 0.12 ? 0.07 : 0.025);
        const side = rnd();
        for (let k = 0; k < 26 && i + k < length; k++) (dust[0][i + k] += pop * (1 - side) * Math.exp(-k / 5)), (dust[1][i + k] += pop * side * Math.exp(-k / 5));
      }
    }
    filter(filter(dust, "high", 500), "low", 5500);
    for (const c of [0, 1]) for (let i = 0; i < length; i++) bus[c][i] += dust[c][i] * fx.crackle;
  }

  return { ...master(bus, score.total), measures };
}

/** the whole at -14 LUFS: a gentle squeeze, then a limiter that sees 4 ms ahead */
function master(bus, total) {
  filter(bus, "high", 30);
  const end = Math.round(total * RATE);
  let out = bus.map((c) => c.slice(0, end));
  // glue: 2:1 over -20 dB, slow enough to let the hits through
  let env = 0;
  for (let i = 0; i < end; i++) {
    const p = (out[0][i] ** 2 + out[1][i] ** 2) / 2;
    env += (p - env) * (p > env ? 0.0014 : 0.00014);
    const over = 10 * Math.log10(env + 1e-9) + 20;
    if (over > 0) for (const c of out) c[i] *= db(-over / 2);
  }
  // the end rings out within the video
  for (let i = 0; i < 0.35 * RATE; i++) for (const c of out) c[end - 1 - i] *= i / (0.35 * RATE);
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
