/* ============================================================
   SLENDRO FORM — the gongan's architecture: beats, gatra,
   colotomic positions. Pure structure; no sound, no DOM.
   ============================================================ */

/* ============================================================
   SLENDRO PATTERN — one gongan, as many tracks as you need
   Load AFTER the engines/chips, BEFORE slendro.js.

   A track = { inst, perBeat (1|2|4), cells, cursor }.
   Cells store TONES ({degree, oct} | 'rest' | null), so every
   track plays back on its own chair, in any era.

   Structure lives in the FORM RULER — a thin row above each
   gatra carrying the seleh underline and the colotomic marks
   (∩ kenong, ∪ kempul, ◯ gong) — so all tracks are equal
   peers beneath the same form. The colotomy itself is a
   toggle, never a track: it is not composed, it is the form.

   The ARMED track is the pen: its chip glows, its row is
   bright, the tines wear its instrument.
   ============================================================ */


const PATTERN = {
  beats: 32,
  gatra: 4,
  tempoMin: 30,
  tempoMax: 160,
  maxTracks: 7,
  densities: [1, 2, 4],
  storageKey: 'slendro-pattern-v4',
  kenongAt: [7, 15, 23, 31],
  kempulAt: [11, 19, 27],           // beat 4 is the wela: observed silence
  gongAt: 31,
};

