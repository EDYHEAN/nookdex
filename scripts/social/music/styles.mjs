// How a tune (themes.mjs) is played: eight sets of clothes in two families, Lofi Girl's and the Sinnoh games' (Johan,
// 2027-01-01). Any theme can wear any of them: a road song played on a Rhodes at 74 bpm is a lofi song. compose.mjs picks one
// for each post, and its instruments, beat and bass line among its lists.
//
// Instruments: "bank:program" of GeneralUser GS (assets/GeneralUser-GS.sf2 on the social branch); the leads with the range where
// they sound good. Drums, 16 steps to a bar: X accent, x normal, o soft. Slow, soft, nothing that hits: the rules are in judge.mjs.

/** drum notes (General MIDI) */
export const D = { kick: 36, stick: 37, snare: 38, hat: 42, pedal: 44, open: 46, ride: 51, splash: 55, tamb: 54, triangle: 81, shaker: 82, cabasa: 69, congaHi: 63, congaLo: 64, wood: 76 };

/** bass over a bar of one chord: [step, tone, length, velocity]; tones: R root, 5, 8 octave, n the scale's step into the next root */
const B = (...notes) => notes.map((n) => n.split(" ")).map(([s, tone, len, v]) => ({ s: +s, tone, len: +len, v: +(v ?? 0.75) }));
/** chords: [step, length, velocity] */
const C = (...hits) => hits.map((h) => h.split(" ").map(Number)).map(([s, len, v]) => ({ s, len, v: v ?? 0.6 }));

/* the leads, where they sing */
const L = {
  piano: "0:0@60-91", rhodes: "0:4@58-88", bell: "12:4@60-90", vibes: "0:11@60-89", nylon: "0:24@57-84", jazz: "0:26@57-83", flute: "0:73@65-93", recorder: "0:74@67-91", ocarina: "0:79@65-91",
  clarinet: "0:71@60-87", oboe: "0:68@62-87", harmonica: "0:22@62-88", mute: "0:59@60-84", kalimba: "0:108@60-90", celesta: "0:8@67-96", box: "0:10@67-96", marimba: "0:12@60-88", violin: "0:40@62-90", horn: "1:60@55-79",
};

const lofi = {
  family: "lofi", swing: 0.28, lazy: 0.014,
  pad: ["0:89", "0:53", "0:49"], counter: ["0:48", "0:89"], chime: "0:11", sign: "0:11",
  kit: ["0:8", "0:40", "0:32"],
  light: [{ hat: "o...o...o...o..." }, { stick: "....o.......o...", hat: "o.o.o.o.o.o.o.o." }],
  full: [
    { kick: "X.....o...x.....", snare: "....x.......x...", hat: "x.o.x.o.x.o.x.o." },
    { kick: "X..o......x.....", snare: "....x.......x..o", hat: "o.x.o.x.o.x.o.xo" },
    { kick: "X.......o.x.....", stick: "....x.......x...", hat: "x.o.o.x.x.o.o.x.", shaker: "..o...o...o...o." },
    { kick: "X.....x...x.....", stick: "....x..o....x...", snare: "............o...", hat: "x...x.o.x...x.o." },
  ],
  bassline: [B("0 R 7", "10 5 5 .6"), B("0 R 9", "10 R 3 .6", "14 n 2 .55"), B("0 R 6", "8 8 3 .5", "11 5 4 .6")],
  fx: { crackle: 0.55, wow: 1, warm: 6400, duck: 0.22 },
};

export const STYLES = {
  "lofi-rhodes": {
    ...lofi, label: "Lofi · Rhodes", bpm: [70, 86], moods: ["night", "town", "route"],
    lead: [L.vibes, L.jazz, L.piano, L.flute], bridge: [L.nylon, L.rhodes, L.mute],
    keys: ["8:4", "0:4", "11:4"], arp: null, bass: ["0:33", "0:35"],
    comp: [C("0 10 .6", "11 4 .4"), C("0 6 .6", "7 8 .45"), C("0 15 .6")],
  },
  "lofi-piano": {
    ...lofi, label: "Lofi · piano", bpm: [68, 84], moods: ["lake", "snow", "town", "night"],
    lead: [L.piano, L.kalimba, L.clarinet, L.ocarina], bridge: [L.vibes, L.nylon, L.flute],
    keys: ["0:0"], arp: null, bass: ["0:32", "0:35"],
    comp: [C("0 7 .55", "8 7 .45"), C("0 11 .55", "12 4 .4"), C("0 3 .55", "6 9 .45")],
  },
  "lofi-guitare": {
    ...lofi, label: "Lofi · guitare", bpm: [72, 88], moods: ["town", "lake", "route"],
    lead: [L.nylon, L.vibes, L.harmonica, L.rhodes], bridge: [L.piano, L.flute, L.jazz],
    keys: ["0:26", "0:24"], arp: null, bass: ["0:32", "0:33"],
    comp: [C("0 5 .55", "6 4 .4", "10 6 .45"), C("0 9 .55", "10 5 .42")],
  },
  route: {
    family: "sinnoh", label: "Sinnoh · la route", bpm: [98, 118], swing: 0, moods: ["route"],
    lead: [L.flute, L.ocarina, L.clarinet, L.harmonica], bridge: [L.piano, L.violin, L.horn],
    keys: ["0:0"], arp: null, pad: ["0:49", "0:48"], counter: ["0:48", "1:60"], bass: ["0:33", "0:35"], chime: "0:9", sign: "0:8",
    kit: ["0:0", "0:40"],
    light: [{ kick: "x.......x.......", stick: "....o.......o...", hat: "o.o.o.o.o.o.o.o." }],
    full: [
      { kick: "X.....o.x.......", snare: "....x.......x...", hat: "x.o.x.o.x.o.x.o.", tamb: "....o.......o..." },
      { kick: "X.......x.o.....", snare: "....x.......x..o", hat: "x.ooxo..x.ooxo..", shaker: "..o...o...o...o." },
    ],
    bassline: [B("0 R 3", "4 5 3 .6", "8 8 3 .65", "12 5 3 .6"), B("0 R 5", "6 R 2 .6", "8 5 4 .65", "14 n 2 .55")],
    comp: [C("0 3 .55", "4 3 .4", "8 3 .5", "12 3 .4"), C("0 5 .55", "6 4 .42", "12 3 .42")],
    fx: {},
  },
  ville: {
    family: "sinnoh", label: "Sinnoh · le village", bpm: [84, 102], swing: 0, moods: ["town", "route"],
    lead: [L.clarinet, L.flute, L.harmonica, L.piano, L.oboe], bridge: [L.nylon, L.recorder, L.vibes],
    keys: null, arp: ["0:0@50-76", "0:24@48-74"], arpWay: [[0, 2, 3, 4, 3, 2, 3, 2], [0, 3, 2, 3, 4, 3, 2, 3], [0, 2, 4, 2, 3, 2, 4, 2]],
    pad: ["0:49", "0:48"], counter: ["0:48", "0:42"], bass: ["0:32", "0:35"], chime: "0:8", sign: "0:8",
    kit: ["0:40"],
    light: [{ shaker: "o.o.o.o.o.o.o.o." }],
    full: [
      { kick: "x.......x.......", stick: "....o.......o...", shaker: "o.o.x.o.o.o.x.o." },
      { kick: "x.......o.x.....", snare: "....o.......o...", hat: "o...o...o...o...", shaker: "..o...o...o...o." },
    ],
    bassline: [B("0 R 7", "8 5 7 .6"), B("0 R 11", "12 5 4 .55")],
    fx: {},
  },
  nuit: {
    family: "sinnoh", label: "Sinnoh · la ville la nuit", bpm: [78, 94], swing: 0.16, moods: ["night"],
    lead: [L.vibes, L.mute, L.piano, L.clarinet], bridge: [L.flute, L.bell, L.jazz],
    keys: ["0:4", "11:5", "0:5"], arp: null, pad: ["0:49", "0:89"], counter: ["0:48"], bass: ["0:35", "0:32"], chime: "0:8", sign: "0:11",
    kit: ["0:40", "0:32"],
    light: [{ ride: "o...o...o...o...", pedal: "....o.......o..." }],
    full: [
      { kick: "x.....o...o.....", stick: "....x.......x...", ride: "x...x.o.x...x.o." },
      { kick: "x.......o.......", snare: "....o..o....o...", hat: "x.o.x.o.x.o.x.o." },
    ],
    bassline: [B("0 R 7", "8 5 6 .6", "14 n 2 .5"), B("0 R 5", "6 8 2 .5", "8 5 7 .6")],
    comp: [C("0 11 .55", "12 4 .4"), C("0 5 .55", "6 9 .45")],
    fx: { warm: 9000 },
  },
  neige: {
    family: "sinnoh", label: "Sinnoh · la neige", bpm: [80, 98], swing: 0, moods: ["snow"],
    lead: [L.piano, L.celesta, L.box, L.flute], bridge: [L.violin, L.ocarina, L.oboe],
    keys: null, arp: ["0:0@55-81", "0:8@60-86", "0:46@55-81"], arpWay: [[0, 2, 4, 3, 5, 3, 4, 2], [0, 3, 2, 4, 3, 5, 4, 3], [5, 4, 3, 2, 4, 3, 2, 1]],
    pad: ["0:49", "0:52"], counter: ["0:48", "0:45"], bass: ["0:42", "0:32"], chime: "0:9", sign: "0:10",
    kit: ["0:40"],
    light: [{ triangle: "o..............." }],
    full: [{ kick: "x.......o.......", shaker: "..o...o...o...o.", triangle: "........o......." }, { kick: "x.........o.....", tamb: "....o.......o...", shaker: "o...o...o...o..." }],
    bassline: [B("0 R 15"), B("0 R 7", "8 5 7 .6")],
    fx: { hall: true },
  },
  lac: {
    family: "sinnoh", label: "Sinnoh · le lac", bpm: [70, 86], swing: 0, moods: ["lake"],
    lead: [L.piano, L.flute, L.violin, L.oboe], bridge: [L.clarinet, L.ocarina, L.horn],
    keys: null, arp: ["0:46@48-79", "0:0@48-76"], arpWay: [[0, 2, 3, 4, 5, 4, 3, 2], [0, 2, 3, 5, 4, 3, 5, 3]],
    pad: ["0:49", "0:48"], counter: ["0:48", "0:42"], bass: ["0:42", "0:32"], chime: "0:46", sign: "0:8",
    kit: ["0:40"],
    light: [{}],
    full: [{ shaker: "o...o...o...o...", kick: "o.......o......." }, { ride: "o...o...o...o..." }],
    bassline: [B("0 R 15"), B("0 R 7", "8 5 7 .55")],
    fx: { hall: true },
  },
};
