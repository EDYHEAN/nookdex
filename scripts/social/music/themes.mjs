// The tunes, written by hand (Johan, 2027-01-01: the first ones, drawn at random, « ça colle pas du tout »; what he wants is
// Lofi Girl and the songs of the Sinnoh games). All of them are ours: nothing here quotes a known song or a game's theme.
//
// Each is three phrases of four bars, in C major or A minor:
//   a  the question (ends open), b  the answer (starts like `a`, comes home on its last bar), c  the bridge (elsewhere, then
//   leads back). compose.mjs lays them over the video, in another key, tempo and set of instruments each time.
// Melody: "note octave : length", 16 steps to a bar, r a rest, bars between |. Chords: one or two to a bar, /X the bass.
//
// A new one: write it here, then `node scripts/social/music.mjs --check`: it says which rule a phrase breaks (judge.mjs).

export const THEMES = {
  /* ---- written for the road, the towns, the snow ---- */
  "premier-jour": {
    mood: ["route", "town", "lake"], minor: false,
    a: ["g5:4 e5:2 c6:6 b5:4 | a5:2 g5:6 d5:4 e5:4 | e5:2 a5:6 g5:4 e5:4 | f5:6 e5:2 d5:8", "C | G/B | Am7 | F G"],
    b: ["g5:4 e5:2 c6:6 b5:4 | b5:4 d6:4 c6:6 a5:2 | a5:4 c6:4 b5:4 d6:4 | c6:16", "C | E7/G# Am7 | Fmaj7 G | C"],
    c: ["a5:6 g5:2 f5:4 d5:4 | g5:6 f5:2 e5:4 b4:4 | f5:4 e5:2 d5:6 a5:4 | g5:12 r:4", "Fmaj7 | Em7 | Dm7 | Gsus G"],
  },
  rivage: {
    mood: ["lake", "town", "night"], minor: false,
    a: ["a5:8 g5:4 e5:4 | d5:10 r:2 d5:2 e5:2 | g5:6 b5:2 a5:4 g5:4 | e5:12 r:4", "Fmaj7 | G | Em7 | Am7"],
    b: ["a5:8 g5:4 c6:4 | b5:10 r:2 g5:2 a5:2 | a5:4 f5:4 e5:4 d5:4 | c5:16", "Fmaj7 | G | Dm7 G7 | C"],
    c: ["c6:6 b5:2 a5:8 | g5:6 a5:2 b5:8 | a5:6 g5:2 f5:4 e5:4 | d5:12 r:4", "Am7 | Em7 | Fmaj7 | G"],
  },
  neige: {
    mood: ["snow", "lake"], minor: true,
    a: ["e5:2 a5:2 b5:2 c6:6 b5:4 | a5:6 g5:2 e5:8 | f5:2 g5:2 a5:6 f5:2 d5:4 | e5:12 r:4", "Am7 | Fmaj7 | Dm7 | Esus E"],
    b: ["e5:2 a5:2 b5:2 c6:6 d6:4 | c6:6 b5:2 a5:8 | f5:4 a5:4 g#5:4 b5:4 | a5:16", "Am7 | Fmaj7 | Dm7 E7 | Am"],
    c: ["c6:4 a5:4 f5:4 a5:4 | b5:4 g5:4 d5:4 g5:4 | c6:6 b5:2 a5:8 | g#5:8 b5:4 r:4", "Fmaj7 | G | Am7 | E7"],
  },
  cite: {
    mood: ["night", "route"], minor: false,
    a: ["c6:3 a5:3 g5:2 a5:8 | r:2 g5:2 b5:4 a5:4 g5:4 | f5:3 a5:3 c6:2 e6:4 d6:4 | b5:10 r:6", "Fmaj9 | Em7 A7 | Dm9 | G13"],
    b: ["c6:3 a5:3 g5:2 a5:8 | r:2 g5:2 b5:4 c#6:4 e6:4 | d6:4 c6:2 a5:2 b5:4 g5:4 | c6:16", "Fmaj9 | Em7 A7 | Dm9 G13 | C69"],
    c: ["d6:6 c6:2 a5:8 | c6:6 b5:2 g5:8 | c6:6 bb5:2 g5:8 | a5:4 c6:4 d6:4 r:4", "Bbmaj7 | Am7 | Abmaj7 | G9sus"],
  },
  verger: {
    mood: ["town", "route", "snow"], minor: false,
    a: ["c5:2 e5:2 g5:4 e5:2 g5:2 a5:4 | a5:6 g5:2 f5:4 a5:4 | g5:6 e5:2 c5:4 e5:4 | d5:6 f5:2 d5:4 r:4", "C | F | C/E | Dm7 G"],
    b: ["c5:2 e5:2 g5:4 e5:2 g5:2 c6:4 | a5:6 b5:2 c6:4 a5:4 | d6:6 c6:2 b5:4 g5:4 | c6:16", "C | F | Dm7 G7 | C"],
    c: ["e5:4 a5:4 c6:6 b5:2 | b5:4 g5:4 e5:8 | f5:4 a5:4 c6:4 e6:4 | d6:6 c6:2 b5:4 r:4", "Am7 | Em7 | F | D7 G"],
  },
  foret: {
    mood: ["night", "snow", "lake"], minor: true,
    a: ["e5:6 d5:2 e5:4 g5:4 | f#5:10 e5:2 d5:4 | e5:6 d5:2 e5:4 a5:4 | b5:12 r:4", "Am7 | D9 | Am7 | D9"],
    b: ["c6:6 b5:2 a5:4 e5:4 | g5:6 a5:2 b5:8 | d6:4 c6:4 b5:4 g#5:4 | a5:16", "Fmaj7 | Em7 | Dm7 E7 | Am"],
    c: ["a5:4 g5:2 a5:2 c6:8 | b5:4 a5:2 b5:2 d6:8 | e6:6 d6:2 c6:4 g5:4 | g#5:8 b5:4 r:4", "Fmaj7 | G | C | E7"],
  },
  lac: {
    mood: ["lake", "snow", "town"], minor: false,
    a: ["e5:8 d5:2 e5:2 g5:4 | a5:8 g5:2 a5:2 c6:4 | e6:8 d6:4 c6:4 | d6:12 r:4", "C | Am7 | Fmaj7 | G"],
    b: ["c6:6 b5:2 g5:4 e5:4 | a5:6 g5:2 f5:4 c5:4 | f5:4 e5:4 d5:4 b4:4 | c5:16", "C/E | F | Dm7 G | C"],
    c: ["a5:8 c6:8 | ab5:8 c6:4 d6:4 | e6:6 d6:2 c6:4 g5:4 | a5:4 f5:4 g5:4 r:4", "F | Fm6 | C/E | Dm7 G"],
  },
  fete: {
    mood: ["route", "town"], minor: false,
    a: ["g5:3 g5:3 e5:2 c5:4 e5:4 | f5:3 f5:3 d5:2 bb4:4 d5:4 | a5:3 g5:3 f5:2 c5:4 f5:4 | g5:6 a5:2 b5:4 r:4", "C | Bb | F | G"],
    b: ["g5:3 g5:3 e5:2 c5:4 g5:4 | bb5:3 a5:3 f5:2 d5:4 f5:4 | a5:3 c6:3 a5:2 b5:3 d6:3 b5:2 | c6:16", "C | Bb | Dm7 G | C"],
    c: ["c6:4 a5:6 g5:2 a5:4 | b5:4 g5:6 e5:2 g5:4 | a5:4 f5:6 e5:2 f5:4 | d5:4 g5:4 b5:4 r:4", "Fmaj7 | Em7 | Dm7 | G"],
  },
  sommet: {
    mood: ["route", "snow"], minor: false,
    a: ["e5:4 g5:4 c6:8 | d6:6 c6:2 b5:4 g5:4 | d6:6 c6:2 a5:4 f5:4 | c6:12 r:4", "C | G/B | Bbmaj7 | F/A"],
    b: ["e5:4 g5:4 c6:8 | d6:6 e6:2 d6:4 b5:4 | c6:4 eb6:4 d6:4 bb5:4 | c6:16", "C | G/B | Abmaj7 Bb | C"],
    c: ["c6:6 b5:2 a5:4 e5:4 | b5:6 a5:2 g5:8 | a5:4 c6:4 f5:4 a5:4 | g5:8 b5:4 r:4", "Am7 | Em7 | F | Gsus G"],
  },
  phare: {
    mood: ["snow", "night", "route"], minor: true,
    a: ["a5:2 b5:2 c6:4 e5:8 | g5:2 a5:2 b5:4 d5:8 | f5:2 g5:2 a5:4 c6:4 a5:4 | g5:8 d5:4 r:4", "Am | Em7 | Fmaj7 | C G"],
    b: ["a5:2 b5:2 c6:4 e6:8 | d6:4 b5:4 g5:4 b5:4 | a5:4 c6:4 b5:4 g5:4 | a5:16", "Am | Em7 | Fmaj7 G | Am"],
    c: ["d6:6 c6:2 a5:4 f5:4 | c6:6 b5:2 a5:8 | d6:4 bb5:4 a5:4 f5:4 | e5:8 g#5:4 r:4", "Dm7 | Am7 | Bbmaj7 | Esus E7"],
  },

  /* ---- written for the lamp, the rain and the record ---- */
  pluie: {
    mood: ["night", "lake"], minor: true,
    a: ["r:4 e5:2 g5:2 a5:4 g5:4 | e5:10 r:6 | r:4 c5:2 d5:2 e5:4 g5:4 | e5:2 d5:2 c5:4 a4:6 r:2", "Fmaj9 | Em7 | Am9 | Am9"],
    b: ["r:4 e5:2 g5:2 a5:4 c6:4 | b5:6 g5:2 e5:4 r:4 | f5:4 e5:2 d5:2 e5:4 g#5:4 | a5:16", "Fmaj9 | Em7 | Dm9 E7 | Am9"],
    c: ["r:2 d5:2 f5:2 a5:6 c6:4 | b5:6 a5:2 g5:8 | e5:6 g5:2 d5:8 | e5:8 b4:4 r:4", "Dm9 | G13 | Cmaj9 | E7"],
  },
  cafe: {
    mood: ["night", "town"], minor: false,
    a: ["g5:4 e5:2 d5:2 e5:4 r:4 | g5:2 a5:2 g5:2 e5:2 c5:8 | f5:4 d5:2 c5:2 d5:4 r:2 e5:2 | f5:2 e5:2 d5:6 r:6", "Cmaj9 | Am9 | Dm9 | G13"],
    b: ["g5:4 e5:2 d5:2 e5:4 g5:4 | a5:4 g5:2 e5:2 c#5:6 r:2 | d5:2 f5:2 a5:4 b5:4 a5:2 g5:2 | e5:16", "Cmaj9 | A7 | Dm9 G13 | C69"],
    c: ["a5:6 c6:2 a5:8 | c6:6 bb5:2 ab5:8 | g5:6 b5:2 a5:4 g5:4 | f5:4 a5:4 g5:4 r:4", "Fmaj7 | Bb9 | Em7 A7 | Dm7 G13"],
  },
  veilleuse: {
    mood: ["night", "snow", "lake"], minor: false,
    a: ["c6:4 a5:2 g5:6 r:4 | b5:4 g5:2 e5:6 r:4 | a5:4 f5:2 e5:4 f5:2 a5:4 | g5:10 r:6", "Fmaj9 | Em7 | Dm9 | Cmaj9"],
    b: ["c6:4 a5:2 g5:6 c6:4 | b5:4 g5:2 e5:6 g5:4 | f5:4 a5:4 e5:4 d5:4 | c5:16", "Fmaj9 | Em7 | Dm9 G13 | C69"],
    c: ["e5:2 a5:2 c6:6 b5:2 a5:4 | g5:6 b5:6 r:4 | a5:2 g5:2 a5:2 c6:6 g5:4 | a5:4 e5:4 d5:4 r:4", "Am9 | Em7 | Fmaj9 | G13"],
  },
  warwick: {
    mood: ["town", "night", "route"], minor: false,
    a: ["e5:2 g5:2 r:2 g5:2 a5:2 g5:2 e5:4 | e5:2 g5:2 r:2 g5:2 bb5:4 g5:4 | a5:2 f5:2 r:2 d5:2 f5:4 a5:4 | g5:6 f5:2 d5:4 r:4", "C | C#dim7 | Dm7 | G7"],
    b: ["e5:2 g5:2 r:2 g5:2 a5:2 g5:2 c6:4 | c#6:4 a5:4 g5:4 e5:4 | f#5:2 a5:2 c6:4 b5:2 a5:2 g5:4 | c6:16", "C | A7 | D7 G7 | C69"],
    c: ["a5:2 c6:2 r:2 a5:2 c6:8 | ab5:2 c6:2 r:2 ab5:2 d6:4 c6:4 | b5:4 g5:4 a5:4 e5:4 | f5:2 a5:2 d6:4 b5:4 r:4", "Fmaj7 | Fm6 | Em7 A7 | Dm7 G7"],
  },
  dimanche: {
    mood: ["town", "lake"], minor: false,
    a: ["e5:6 d5:2 c5:4 g5:4 | d5:10 r:6 | c5:2 d5:2 e5:6 d5:2 c5:4 | a4:8 c5:4 r:4", "Cadd9 | G/B | Am7 | Fmaj7"],
    b: ["e5:6 d5:2 c5:4 c6:4 | b5:6 g5:2 d5:4 g5:4 | a5:6 f5:2 e5:4 d5:4 | c5:16", "Cadd9 | G/B | Fmaj7 G | C"],
    c: ["a5:6 g5:2 f5:4 a5:4 | g5:10 e5:2 c5:4 | f5:6 e5:2 d5:4 f5:4 | g5:12 r:4", "F | C/E | Dm7 | G"],
  },
  minuit: {
    mood: ["night", "snow"], minor: true,
    a: ["a5:4 g5:2 e5:6 r:4 | a5:4 g5:2 c5:6 r:4 | e5:2 g5:2 b5:6 g5:2 e5:4 | d5:10 r:6", "Am9 | Fmaj9 | Cmaj9 | G"],
    b: ["a5:4 g5:2 e5:4 a5:2 b5:4 | c6:6 a5:2 g5:4 e5:4 | f5:2 a5:2 c6:4 b5:4 g#5:4 | a5:16", "Am9 | Fmaj9 | Dm9 E7 | Am9"],
    c: ["f5:2 a5:2 c6:2 e6:6 d6:4 | c6:6 b5:2 g5:8 | a5:4 f5:4 d5:4 a5:4 | g#5:8 b5:4 r:4", "Dm9 | Am9 | Bbmaj7 | E7"],
  },
  tramway: {
    mood: ["route", "night"], minor: false,
    a: ["c6:2 b5:2 c6:2 g5:4 r:2 e5:4 | d5:2 g5:2 a5:2 b5:6 r:4 | b5:2 a5:2 b5:2 g5:4 r:2 d5:4 | e5:4 c5:8 r:4", "Fmaj7 | G | Em7 | Am7"],
    b: ["c6:2 b5:2 c6:2 g5:4 r:2 c6:4 | b5:4 g#5:4 a5:4 e5:4 | f5:2 e5:2 f5:2 a5:2 g5:4 d5:4 | c5:16", "Fmaj7 | E7 Am7 | Dm7 G13 | C69"],
    c: ["c6:6 a5:2 e5:8 | f#5:2 a5:2 e6:6 d6:2 c6:4 | a5:2 c6:2 e6:6 c6:2 a5:4 | b5:12 r:4", "Am7 | D9 | Fmaj7 | G"],
  },
  cahier: {
    mood: ["lake", "town", "night"], minor: false,
    a: ["g5:4 c6:6 b5:2 g5:4 | b5:10 r:2 g5:4 | a5:4 c6:6 a5:2 e5:4 | f5:8 ab5:4 r:4", "C | Em7 | Fmaj7 | Fm6"],
    b: ["g5:4 c6:6 b5:2 g5:4 | b5:4 d6:6 b5:2 g5:4 | a5:4 c6:4 d6:4 b5:4 | c6:16", "C | Em7 | F G | C"],
    c: ["c6:4 b5:2 a5:2 g5:8 | b5:4 a5:2 g5:2 d5:8 | a5:4 g5:2 f5:2 c5:4 f5:4 | g5:12 r:4", "Am7 | G | F | G"],
  },
};
