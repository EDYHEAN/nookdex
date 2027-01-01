// The styles the composer (compose.mjs) writes in. One is a pool, not a song: tempo range, chord progressions, instruments,
// drum, bass and comping patterns, each picked anew for every post.
//
// Instruments: "bank:program@low-high" of GeneralUser GS (assets/GeneralUser-GS.sf2 on the social branch), or a voice of our own
// ("pulse25", "wave", "808": mix.mjs). Patterns: 16 steps to a bar (12 in 3/4), X accent, x normal, o soft.

/** drum notes (General MIDI) */
export const D = { kick: 36, kick2: 35, stick: 37, snare: 38, clap: 39, snare2: 40, hat: 42, pedal: 44, open: 46, crash: 49, ride: 51, bell: 53, tamb: 54,
  splash: 55, cowbell: 56, bongoHi: 60, bongoLo: 61, congaMute: 62, congaHi: 63, congaLo: 64, cabasa: 69, maracas: 70, claves: 75, wood: 76, woodLo: 77,
  triangle: 81, shaker: 82, tomLo: 45, tomMid: 47, tomHi: 50 };

/* Chords: semitones above the tonic, quality. `minor`: the scale the melody takes. */
const P = (name, minor, ...chords) => ({ name, minor, chords: chords.map((c) => c.split(" ")).map(([r, q]) => [+r, q]) });
export const PROGRESSIONS = {
  royal: P("royal", false, "5 maj7", "7 7", "4 m7", "9 m7"),
  royalJazz: P("royalJazz", false, "5 maj9", "4 7#5", "9 m9", "7 9sus"),
  turnaround: P("turnaround", false, "0 maj9", "9 m7", "2 m9", "7 13"),
  descent: P("descent", false, "5 maj7", "4 m7", "2 m7", "0 maj7"),
  dusk: P("dusk", false, "0 maj7", "4 m7", "5 maj7", "5 m6"),
  sunny: P("sunny", false, "0 add9", "7 add4", "9 m7", "5 maj7"),
  sunnyTwo: P("sunnyTwo", false, "9 m7", "5 maj7", "0 add9", "7 sus4"),
  stroll: P("stroll", false, "0 6", "9 7", "2 m7", "7 7"),
  float: P("float", false, "0 maj9", "10 maj7", "5 maj9", "7 9sus"),
  bossa: P("bossa", false, "0 maj9", "2 9", "2 m9", "7 13"),
  lullaby: P("lullaby", false, "0 add9", "4 m7", "5 maj7", "7 sus4"),
  parade: P("parade", false, "0 add9", "5 add9", "9 m7", "7 add4"),
  night: P("night", true, "0 m9", "8 maj7", "3 maj7", "10 add9"),
  chase: P("chase", true, "0 m", "10 add9", "8 maj7", "7 7"),
  circle: P("circle", true, "0 m7", "5 m7", "10 7", "3 maj7"),
  dorian: P("dorian", true, "0 m9", "5 9", "0 m9", "5 9"),
  rainy: P("rainy", true, "5 m9", "10 13", "3 maj9", "8 maj7"),
  mystery: P("mystery", true, "0 m9", "8 maj7", "5 m9", "7 7b9"),
  hero: P("hero", true, "8 maj7", "10 add9", "0 m7", "0 m7"),
  heroTwo: P("heroTwo", true, "8 maj7", "10 add9", "7 m7", "0 m7"),
  andalusian: P("andalusian", true, "0 m", "10 add9", "8 maj7", "10 add9"),
  blues: P("blues", true, "0 m7", "0 m7", "5 9", "3 maj7"),
};

/* Bass: [step, tone, length in steps, velocity]; tones: R root, 5, 8 octave, 3, 7, a (leads into the next root). */
const B = (...notes) => notes.map((n) => n.split(" ")).map(([s, tone, len, v]) => ({ s: +s, tone, len: +len, v: +(v ?? 0.8) }));
/** chord comping: [step, length, velocity] */
const C = (...hits) => hits.map((h) => h.split(" ").map(Number)).map(([s, len, v]) => ({ s, len, v: v ?? 0.7 }));

export const STYLES = {
  lofi: {
    label: "Lofi", bpm: [80, 94], meter: 4, swing: 0.3,
    prog: ["royalJazz", "turnaround", "descent", "dusk", "night", "rainy", "float", "circle"],
    kit: ["0:8", "0:0", "0:32"], bass: ["0:33", "0:32", "0:35"], keys: ["8:4", "0:4", "12:4", "0:0", "0:5"], pad: ["0:89", "0:53", "0:49"],
    lead: ["0:11@65-84", "0:73@70-88", "0:108@64-84", "0:59@62-80", "0:24@62-80", "0:79@70-86"], arp: ["0:26@57-76", "0:108@60-84", "0:8@72-91"],
    light: [{ stick: "....o.......o...", hat: "o.o.o.o.o.o.o.o." }, { kick: "x.........o.....", hat: "o.o.o.o.o.o.o.o." }],
    full: [
      { kick: "X......o..x.....", snare: "....x.......x..o", hat: "x.o.x.o.x.o.x.oo" },
      { kick: "X.....x...x.....", snare: "....x..o....x...", hat: "x.o.x.oox.o.x.o." },
      { kick: "X..o....x.x.....", snare: "....x.......x...", hat: "x.ooo.x.x.o.o.x.", shaker: "..o...o...o...o." },
    ],
    bassline: [B("0 R 5", "7 R 2 .6", "10 5 4 .7"), B("0 R 7", "8 8 2 .6", "10 5 3 .7", "14 a 2 .6"), B("0 R 3", "6 R 3 .7", "11 5 2 .6", "14 a 2 .6")],
    comp: [C("0 10 .8", "11 4 .5"), C("0 6 .75", "7 8 .55"), C("2 5 .6", "8 7 .7")],
    rhythm: "lazy", fx: { crackle: 1, wow: 1, duck: 0.35, warm: 7500 },
  },
  jazzhop: {
    label: "Jazz hop", bpm: [88, 100], meter: 4, swing: 0.34,
    prog: ["turnaround", "stroll", "dorian", "circle", "rainy", "royalJazz", "blues"],
    kit: ["0:32", "0:8"], bass: ["0:32", "0:43"], keys: ["0:0", "0:1", "0:26", "0:17"], pad: ["0:49", "0:71"],
    lead: ["0:59@62-80", "0:71@62-82", "0:11@65-84", "0:26@60-78", "0:73@70-88"], arp: ["0:11@60-82", "0:45@55-76"],
    light: [{ ride: "x...x.ox..o.x.ox", pedal: "....o.......o..." }, { stick: "....x.......x...", ride: "x.o.x.o.x.o.x.o." }],
    full: [
      { kick: "X..o..x...x.....", snare: "....X..o.o..X...", ride: "x.o.x.oox.o.x.oo" },
      { kick: "X.x.......x..o..", snare: "....X.......X.o.", hat: "x.x.x.x.x.x.x.x.", pedal: "....o.......o..." },
    ],
    bassline: [B("0 R 4", "4 3 4 .7", "8 5 4 .75", "12 a 4 .7"), B("0 R 6", "6 5 2 .6", "8 8 4 .7", "12 a 4 .7"), B("0 R 3", "3 R 1 .5", "4 5 4 .7", "8 7 4 .7", "12 a 4 .7")],
    comp: [C("3 3 .7", "10 4 .6"), C("0 3 .7", "6 2 .5", "11 4 .65"), C("2 2 .6", "7 5 .7", "14 2 .5")],
    rhythm: "jazzy", fx: { crackle: 0.6, duck: 0.15, warm: 10000 },
  },
  chip: {
    label: "Game Boy", bpm: [118, 144], meter: 4, swing: 0,
    prog: ["sunny", "parade", "chase", "hero", "heroTwo", "sunnyTwo", "andalusian", "royal"],
    kit: ["chip"], bass: ["wave"], keys: ["pulse50"], pad: [null],
    lead: ["pulse25@69-88", "pulse12@69-88", "pulse50@67-86"], arp: ["pulse12@64-88", "pulse25@60-84"],
    light: [{ hat: "x.x.x.x.x.x.x.x." }, { kick: "x.......x.......", hat: "..x...x...x...x." }],
    full: [
      { kick: "X.....x.X.......", snare: "....X.......X..o", hat: "x.xxx.x.x.xxx.x." },
      { kick: "X...X...X...X...", snare: "....X.......X...", hat: "..x...x...x...xx" },
      { kick: "X..x..x...x.....", snare: "....X.......X.oo", hat: "x.x.x.x.x.x.x.x." },
    ],
    bassline: [B("0 R 2", "2 8 2 .7", "4 R 2", "6 8 2 .7", "8 R 2", "10 8 2 .7", "12 5 2", "14 8 2 .7"), B("0 R 3", "3 R 3", "6 R 2", "8 5 3", "11 5 3", "14 a 2"), B("0 R 4", "4 5 4", "8 8 4", "12 5 4")],
    comp: [C("2 2 .5", "6 2 .5", "10 2 .5", "14 2 .5"), C("0 3 .5", "3 3 .5", "6 2 .5", "8 3 .5", "11 3 .5", "14 2 .5")],
    rhythm: "driving", fx: { dry: 1, duck: 0, chipBus: 1 },
  },
  bossa: {
    label: "Bossa", bpm: [116, 138], meter: 4, swing: 0,
    prog: ["bossa", "turnaround", "stroll", "descent", "rainy", "mystery", "float"],
    kit: ["0:40", "0:32"], bass: ["0:32", "0:35"], keys: ["0:24", "0:26", "0:4"], pad: ["0:49", "0:53"],
    lead: ["0:73@70-90", "0:78@74-91", "0:11@65-84", "0:71@62-82", "0:24@62-81"], arp: ["0:11@62-84", "0:24@55-76"],
    light: [{ shaker: "xoxoxoxoxoxoxoxo" }, { stick: "x..x..x...x..x..", shaker: "o.o.o.o.o.o.o.o." }],
    full: [
      { kick: "x..xx..xx..xx..x", stick: "x..x..x...x..x..", shaker: "xoxoxoxoxoxoxoxo" },
      { kick: "x..xx..xx..xx..x", stick: "..x..x....x..x..", hat: "x.x.x.x.x.x.x.x.", triangle: "o.....o.....o..." },
    ],
    bassline: [B("0 R 6", "6 5 2 .6", "8 5 6 .75", "14 R 2 .6"), B("0 R 6", "6 5 2 .6", "8 8 6 .7", "14 a 2 .6")],
    comp: [C("0 3 .7", "3 3 .6", "6 4 .65", "10 3 .6", "13 3 .6"), C("2 3 .65", "5 4 .6", "10 3 .7", "13 2 .5")],
    rhythm: "airy", fx: { duck: 0 },
  },
  citypop: {
    label: "City pop", bpm: [100, 118], meter: 4, swing: 0.08,
    prog: ["royal", "royalJazz", "circle", "descent", "heroTwo", "turnaround", "float"],
    kit: ["0:0", "0:1", "0:16"], bass: ["0:36", "0:37", "0:33"], keys: ["0:5", "8:5", "0:2", "8:4"], pad: ["0:50", "8:50", "0:61"],
    lead: ["0:65@62-79", "0:82@67-86", "12:80@67-86", "0:11@67-86", "0:56@62-79"], arp: ["8:28@52-72", "0:28@52-72", "12:27@55-74"],
    light: [{ kick: "x.......x.......", hat: "x.x.x.x.x.x.x.x." }, { tamb: "....x.......x...", hat: "xoxoxoxoxoxoxoxo" }],
    full: [
      { kick: "X.....x.X.......", snare: "....X.......X...", hat: "xoxoxoxoxoxoxoxo", open: "..............x." },
      { kick: "X...X...X...X...", snare: "....X.......X...", open: "..x...x...x...x.", hat: "x...x...x...x..." },
      { kick: "X..x....x.x.....", snare: "....X..o....X...", hat: "xoxoxoxoxoxoxoxo", tamb: "....x.......x..." },
    ],
    bassline: [
      B("0 R 2", "3 8 1 .7", "4 R 2 .7", "7 5 1 .6", "8 R 2", "10 8 1 .7", "12 5 2 .7", "14 a 2 .7"),
      B("0 R 3", "3 R 1 .6", "6 8 2 .8", "8 5 2 .7", "11 7 1 .6", "12 8 2 .8", "14 a 2"),
      B("0 R 1", "2 8 1 .8", "4 R 1", "6 8 1 .8", "8 R 1", "10 8 1 .8", "12 R 1", "14 8 1 .8"),
    ],
    comp: [C("0 3 .75", "6 3 .65", "10 5 .6"), C("3 3 .7", "8 2 .6", "11 4 .65"), C("0 7 .7", "7 8 .6")],
    rhythm: "funky", fx: { duck: 0.1, bright: 1 },
  },
  house: {
    label: "House", bpm: [116, 126], meter: 4, swing: 0.1,
    prog: ["night", "circle", "royalJazz", "heroTwo", "dorian", "float", "rainy"],
    kit: ["0:25", "0:26"], bass: ["0:38", "8:39", "0:39"], keys: ["0:0", "0:17", "11:5", "0:4"], pad: ["0:89", "0:50", "0:95"],
    lead: ["0:11@67-86", "0:98@69-88", "1:98@67-86", "0:73@72-90", "0:12@64-84"], arp: ["1:98@64-86", "0:12@60-82", "0:45@60-80"],
    light: [{ hat: "..x...x...x...x." }, { clap: "....x.......x...", hat: "..x...x...x...x." }],
    full: [
      { kick: "X...X...X...X...", clap: "....X.......X...", open: "..x...x...x...x.", shaker: "xoxoxoxoxoxoxoxo" },
      { kick: "X...X...X...X...", clap: "....X.......X..o", open: "..x...x...x...x.", hat: "xooxxooxxooxxoox" },
    ],
    bassline: [B("2 R 2", "6 R 2", "10 R 2", "14 8 2 .7"), B("0 R 2", "3 R 2 .7", "6 R 2", "10 8 2 .7", "13 5 2 .7"), B("2 R 1", "3 R 2 .7", "6 8 2", "10 R 1", "11 R 2 .7", "14 5 2")],
    comp: [C("0 2 .8", "3 2 .7", "6 3 .75", "10 2 .7", "13 2 .6"), C("3 2 .75", "6 2 .7", "11 2 .75", "14 2 .6"), C("2 2 .7", "5 2 .6", "8 2 .7", "11 3 .7")],
    rhythm: "driving", fx: { duck: 0.75, sweep: 1 },
  },
  waltz: {
    label: "Valse boîte à musique", bpm: [126, 168], meter: 3, swing: 0,
    prog: ["lullaby", "parade", "turnaround", "sunny", "night", "mystery", "stroll"],
    kit: ["0:48", "0:40"], bass: ["0:43", "0:45", "0:58"], keys: ["0:46", "0:45", "0:21", "0:24"], pad: ["0:49", "13:48", "0:53"],
    lead: ["0:10@74-93", "0:8@72-93", "0:9@76-95", "0:73@72-90", "0:71@64-84", "0:79@72-88"], arp: ["0:46@60-88", "0:8@72-93", "0:10@72-91"],
    light: [{ triangle: "x..........." }, { shaker: "x...o...o..." }],
    full: [{ kick2: "x...........", tamb: "....x...x...", triangle: "x..........." }, { kick2: "X...........", stick: "....x...x...", shaker: "x.o.x.o.x.o." }],
    bassline: [B("0 R 4"), B("0 R 4", "8 5 4 .55")],
    comp: [C("4 3 .6", "8 3 .55"), C("4 2 .6", "6 2 .4", "8 3 .6")],
    rhythm: "waltz", fx: { hall: 1, duck: 0 },
  },
  synthwave: {
    label: "Synthwave", bpm: [96, 116], meter: 4, swing: 0,
    prog: ["night", "hero", "heroTwo", "chase", "sunnyTwo", "andalusian"],
    kit: ["0:24", "0:16", "0:25"], bass: ["1:38", "0:38", "11:39"], keys: ["0:90", "0:62", "0:63"], pad: ["0:89", "0:95", "0:51"],
    lead: ["12:81@64-83", "0:81@64-83", "13:80@67-86", "8:81@64-83"], arp: ["1:98@64-88", "0:38@52-76", "0:98@69-90"],
    light: [{ kick: "x...x...x...x..." }, { hat: "x.x.x.x.x.x.x.x.", kick: "x.......x......." }],
    full: [
      { kick: "X...X...X...X...", snare: "....X.......X...", hat: "xoxoxoxoxoxoxoxo" },
      { kick: "X.....x.X.......", snare: "....X.......X...", hat: "x.x.x.x.x.x.x.x.", tomLo: "..............x." },
    ],
    bassline: [
      B("0 R 2", "2 R 2 .6", "4 R 2 .7", "6 R 2 .6", "8 R 2", "10 R 2 .6", "12 R 2 .7", "14 R 2 .6"),
      B("0 R 1", "1 R 1 .5", "2 8 1 .7", "4 R 1", "5 R 1 .5", "6 8 1 .7", "8 R 1", "9 R 1 .5", "10 8 1 .7", "12 R 1", "13 R 1 .5", "14 8 1 .7"),
    ],
    comp: [C("0 14 .6"), C("0 6 .65", "6 8 .6"), C("0 3 .6", "3 3 .6", "6 8 .6")],
    rhythm: "long", fx: { duck: 0.45, hall: 1, gate: 1 },
  },
  tropical: {
    label: "Tropical", bpm: [98, 114], meter: 4, swing: 0.06,
    prog: ["sunny", "sunnyTwo", "parade", "royal", "float", "dusk"],
    kit: ["0:26", "0:0"], bass: ["0:39", "0:33", "8:39"], keys: ["8:24", "0:12", "0:24"], pad: ["0:89", "0:53"],
    lead: ["0:114@64-84", "0:12@64-86", "0:108@64-86", "0:78@74-91", "0:75@69-88"], arp: ["0:108@62-84", "0:12@60-82", "0:114@62-81"],
    light: [{ shaker: "x.o.x.o.x.o.x.o.", congaHi: "......x.......x." }, { kick: "x.......x.......", maracas: "x.o.x.o.x.o.x.o." }],
    full: [
      { kick: "X...X...X...X...", clap: "...x..x....x..x.", shaker: "xoxoxoxoxoxoxoxo" },
      { kick: "X..x..x.X..x..x.", stick: "...x..x....x..x.", congaLo: "..............oo", congaHi: "....o.....o.....", shaker: "x.o.x.o.x.o.x.o." },
    ],
    bassline: [B("0 R 3", "3 R 3 .7", "6 8 2 .7", "8 R 3", "11 5 3 .7", "14 8 2 .6"), B("0 R 5", "6 5 2 .7", "8 R 4", "14 a 2 .7")],
    comp: [C("0 2 .7", "3 2 .65", "6 2 .7", "8 2 .6", "11 2 .65", "14 2 .6"), C("3 2 .7", "6 2 .7", "11 2 .7", "14 2 .65")],
    rhythm: "bouncy", fx: { duck: 0.3 },
  },
  ska: {
    label: "Ska des îles", bpm: [126, 150], meter: 4, swing: 0.05,
    prog: ["parade", "sunny", "stroll", "circle", "andalusian", "sunnyTwo"],
    kit: ["0:0", "0:2"], bass: ["0:33", "0:34", "0:32"], keys: ["0:16", "0:27", "0:3"], pad: ["0:17"],
    lead: ["0:57@55-72", "0:56@62-79", "0:82@67-86", "0:78@74-91", "0:22@64-82"], arp: ["0:61@55-74", "0:13@67-88"],
    light: [{ stick: "........x.......", hat: "..x...x...x...x." }, { kick: "x.......x.......", hat: "..x...x...x...x." }],
    full: [
      { kick: "X.......X.......", snare: "....X.......X...", hat: "x.X.x.X.x.X.x.X." },
      { kick: "........X.......", stick: "........X.......", hat: "x.X.x.X.x.X.x.Xo", tamb: "....x.......x..." },
    ],
    bassline: [B("0 R 4", "4 3 4 .75", "8 5 4", "12 a 4 .75"), B("0 R 2", "2 R 2 .6", "4 5 4", "8 8 4 .8", "12 5 4 .75")],
    comp: [C("2 1 .8", "6 1 .75", "10 1 .8", "14 1 .75")],
    rhythm: "bouncy", fx: { duck: 0 },
  },
  trap: {
    label: "Trap douce", bpm: [128, 152], meter: 4, swing: 0,
    prog: ["night", "mystery", "andalusian", "hero", "chase", "rainy"],
    kit: ["0:25"], bass: ["808"], keys: ["0:0", "0:10", "0:107", "0:46"], pad: ["0:53", "0:91", "0:94"],
    lead: ["0:108@66-86", "0:107@64-84", "0:73@72-90", "0:14@67-84", "0:77@69-86", "0:11@67-86"], arp: ["0:8@74-95", "0:10@74-93", "0:106@62-81"],
    light: [{ hat: "x.x.x.x.x.x.x.x." }, { stick: "........x.......", hat: "x...x...x...x..." }],
    full: [
      { kick: "X.....x...x.....", clap: "........X.......", hat: "x.x.x.xxx.x.xoxo" },
      { kick: "X..x......x..x..", clap: "........X.......", hat: "x.x.x.x.xxx.x.x.", open: "..............x." },
      { kick: "X.........X.x...", clap: "........X......o", hat: "xoxox.x.x.xxx.x.", wood: "......o.....o..." },
    ],
    bassline: [B("0 R 6", "6 R 4 .8", "10 R 6 .9"), B("0 R 9", "10 8 2 .7", "13 R 3 .8"), B("0 R 8", "10 R 3 .8", "13 5 3 .8")],
    comp: [C("0 15 .65"), C("0 7 .65", "8 7 .5"), C("0 5 .65", "6 5 .55", "12 4 .5")],
    rhythm: "sparse", fx: { duck: 0.5, hall: 1 },
  },
  funk: {
    label: "Funk", bpm: [98, 112], meter: 4, swing: 0.12,
    prog: ["dorian", "blues", "circle", "stroll", "royal", "float"],
    kit: ["0:0", "0:2", "0:8"], bass: ["0:36", "0:33", "0:37"], keys: ["0:7", "0:17", "0:18", "0:4"], pad: ["0:61", "8:61"],
    lead: ["0:7@60-79", "0:65@62-79", "0:56@62-79", "0:66@55-74", "0:82@67-84"], arp: ["8:28@52-72", "0:28@52-72", "0:45@55-76"],
    light: [{ hat: "xoxoxoxoxoxoxoxo", stick: "....x.......x..." }, { kick: "X.........x.....", hat: "x.x.x.x.x.x.x.x." }],
    full: [
      { kick: "X.x.......x..x..", snare: "....X..o.o..X..o", hat: "x.x.x.x.x.x.x.x." },
      { kick: "X..x..x...x.....", snare: "....X..o....X.o.", hat: "xoxoxoxoxoxoxo..", open: "..............x." },
      { kick: "X.....x.x..x....", snare: "....X.......X..o", hat: "xoxoxoxoxoxoxoxo", cowbell: "x...x...x...x..." },
    ],
    bassline: [
      B("0 R 2 .95", "3 R 1 .6", "6 8 1 .8", "7 7 1 .6", "10 5 2 .8", "13 7 1 .7", "14 8 2 .8"),
      B("0 R 1 1", "2 R 1 .7", "5 8 1 .8", "8 R 1", "10 7 1 .7", "11 8 1 .7", "14 a 2 .8"),
      B("0 R 3 .95", "4 8 1 .8", "7 5 1 .7", "8 R 2", "11 R 1 .6", "12 5 1 .8", "14 7 1 .7", "15 8 1 .6"),
    ],
    comp: [C("3 1 .7", "6 2 .75", "11 1 .6", "14 2 .7"), C("2 1 .6", "4 2 .75", "10 1 .65", "12 2 .7"), C("0 1 .8", "7 1 .7", "10 3 .7")],
    rhythm: "funky", fx: { duck: 0 },
  },
};

/** the melody's rhythms, by character: one-bar motifs as [step, length] (16 steps to a bar, 12 in a waltz) */
export const RHYTHMS = {
  lazy: [[[0, 3], [3, 3], [8, 6]], [[2, 2], [4, 4], [10, 6]], [[0, 2], [2, 2], [4, 6], [12, 4]], [[4, 2], [6, 2], [8, 4], [14, 2]], [[0, 6], [7, 2], [10, 5]], [[3, 1], [4, 3], [7, 3], [12, 4]]],
  jazzy: [[[0, 2], [2, 1], [3, 3], [8, 2], [11, 5]], [[2, 2], [4, 2], [6, 2], [8, 6]], [[0, 3], [3, 1], [4, 2], [7, 3], [12, 4]], [[3, 3], [6, 2], [10, 2], [12, 4]], [[0, 2], [3, 2], [6, 2], [8, 3], [14, 2]]],
  driving: [[[0, 2], [2, 2], [4, 3], [7, 1], [8, 4], [12, 4]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 6]], [[0, 1], [2, 1], [3, 1], [4, 2], [8, 2], [10, 2], [12, 3]]],
  airy: [[[0, 6], [6, 2], [8, 8]], [[2, 4], [6, 4], [10, 6]], [[0, 3], [3, 3], [6, 10]], [[3, 3], [6, 4], [10, 3], [13, 3]], [[0, 4], [5, 3], [8, 3], [11, 5]]],
  funky: [[[0, 1], [3, 2], [6, 2], [10, 1], [11, 4]], [[2, 1], [3, 3], [7, 1], [8, 2], [14, 2]], [[0, 2], [3, 1], [4, 2], [7, 3], [12, 2], [14, 2]], [[4, 1], [6, 1], [7, 3], [12, 1], [13, 3]], [[0, 3], [6, 1], [7, 1], [8, 4], [13, 3]]],
  long: [[[0, 8], [8, 8]], [[0, 6], [6, 6], [12, 4]], [[0, 12], [12, 2], [14, 2]], [[0, 4], [4, 12]], [[2, 6], [8, 4], [12, 4]]],
  bouncy: [[[0, 2], [3, 2], [6, 2], [8, 2], [11, 2], [14, 2]], [[0, 2], [2, 2], [6, 2], [8, 4], [14, 2]], [[2, 2], [4, 2], [6, 4], [12, 2], [14, 2]], [[0, 3], [3, 3], [6, 4], [12, 4]], [[0, 2], [4, 1], [6, 2], [10, 2], [12, 4]]],
  sparse: [[[0, 4], [6, 4], [12, 4]], [[0, 2], [2, 2], [4, 6], [12, 2]], [[4, 2], [6, 4], [12, 4]], [[0, 3], [3, 3], [6, 8]], [[0, 6], [8, 2], [10, 6]]],
  waltz: [[[0, 4], [4, 4], [8, 4]], [[0, 8], [8, 4]], [[0, 6], [6, 2], [8, 4]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 2], [2, 2], [4, 4], [8, 4]], [[0, 12]]],
};
