/* ============================================================
   SLENDRO ENGINES — three eras of the same gamelan
   Load BEFORE slendro.js. References tuning globals (CONFIG,
   VOICES-era data below, INSTRUMENTS, TINES, frequencyOf, …)
   at call time, so script order only matters for definitions.

   Era 1  bronze  — modal synthesis (partial banks, mallet noise,
                    tube resonators, convolution hall)
   Era 2  chip    — 4-op-style FM under YM2612 constraints
                    (sines only, stepped "ladder" envelopes,
                    9-bit output quantization, bone dry)
   Era 3  sampler — the bronze engine rendered offline at low
                    sample rate, bit-crushed, truncated & looped,
                    repitched per key, through an SPC-style echo
   ============================================================ */

/* ---------------- era 1: the bronze (modal data) ---------------- */
const VOICES = {
  saron: {
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 2.756, g: 0.42, d: 0.42 },
      { r: 5.404, g: 0.18, d: 0.22 },
      { r: 8.933, g: 0.07, d: 0.12 },
      { r: 13.34, g: 0.03, d: 0.07 },
    ],
    ombak: { beatHz: 4.0, depth: 0.35 },
    strike: { fMul: 6, q: 1.0, level: 0.35, decay: 0.015 },
    resonator: null,
    attack: 0.002, decayLow: 4.5, decayHigh: 2.0,
    tint: ['#8a6f43', '#3d2f1c'],
  },
  bonang: {
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 1.507, g: 0.55, d: 0.60 },
      { r: 2.330, g: 0.25, d: 0.35 },
      { r: 2.760, g: 0.20, d: 0.30 },
      { r: 4.100, g: 0.10, d: 0.18 },
      { r: 5.900, g: 0.05, d: 0.10 },
    ],
    ombak: { beatHz: 5.5, depth: 0.4 },
    strike: { fMul: 5, q: 1.2, level: 0.3, decay: 0.012 },
    resonator: null,
    attack: 0.003, decayLow: 3.5, decayHigh: 2.2,
    tint: ['#7d6340', '#332715'],
  },
  gender: {
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 2.760, g: 0.12, d: 0.50 },
      { r: 5.400, g: 0.04, d: 0.25 },
    ],
    ombak: { beatHz: 3.2, depth: 0.3 },
    strike: { fMul: 3, q: 0.8, level: 0.08, decay: 0.02 },
    resonator: { gain: 0.5, attack: 0.05, decayMul: 1.2 },
    attack: 0.006, decayLow: 6.0, decayHigh: 3.5,
    tint: ['#937952', '#3a2d1a'],
  },
  celempung: {
    // paired string courses: harmonic partials, sharp pluck, and the
    // courses' slight detune gives a slow natural shimmer
    partials: [
      { r: 1.0, g: 1.00, d: 1.00 },
      { r: 2.0, g: 0.50, d: 0.50 },
      { r: 3.0, g: 0.30, d: 0.35 },
      { r: 4.0, g: 0.18, d: 0.25 },
      { r: 5.0, g: 0.10, d: 0.18 },
      { r: 7.0, g: 0.05, d: 0.10 },
    ],
    ombak: { beatHz: 1.8, depth: 0.35 },
    strike: { fMul: 8, q: 0.6, level: 0.28, decay: 0.006 },
    resonator: null,
    attack: 0.001, decayLow: 2.2, decayHigh: 1.0,
    tint: ['#ad8c5a', '#443318'],
  },
  gambang: {
    // wood, not bronze: quint-ish overtone, big knock, short dry ring,
    // no ombak (wood doesn't beat), a whisper of trough resonance
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 2.970, g: 0.25, d: 0.35 },
      { r: 6.500, g: 0.06, d: 0.15 },
    ],
    ombak: { beatHz: 0, depth: 0 },
    strike: { fMul: 2.5, q: 0.7, level: 0.5, decay: 0.02 },
    resonator: { gain: 0.25, attack: 0.03, decayMul: 1.0 },
    attack: 0.001, decayLow: 1.1, decayHigh: 0.5,
    tint: ['#9c6b3f', '#3b2a17'],
  },
};

// living metal: partials this loud get a faintly detuned twin
const DETUNE_TWINS = { minGain: 0.15, offsetHz: 2.2, gainMul: 0.45 };

const SPACE = {
  seconds: 2.8, decayPow: 3.2, wet: 0.26, predelayS: 0.018,
};

/* ---- the kendhang: three strokes, always rendered as skin ----
   The drum bypasses the eras: a membrane is a membrane on every
   machine (and the chip generations sampled their drums anyway). */
const KENDHANG_STROKES = {
  dah:  { kind: 'membrane', f: 82,  decay: 0.30, noise: 0.12, gain: 1.0 },
  tong: { kind: 'membrane', f: 168, decay: 0.32, noise: 0.08, gain: 0.75 },
  tak:  { kind: 'slap',     f: 1150, decay: 0.07, thump: 0.3, gain: 0.9 },
};

function strikeDrumKey(name, i, vel, when) {
  ensureAudio();
  const stroke = INSTRUMENTS[name].keys[i].stroke;
  const d = KENDHANG_STROKES[stroke];
  const now = (when !== undefined) ? when : ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = d.gain * Math.pow(vel, 0.8);
  out.connect(eraBus.bronze);

  if (d.kind === 'membrane') {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(d.f * 1.6, now);          // the skin's pitch-drop
    osc.frequency.exponentialRampToValueAtTime(d.f, now + 0.03);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, now);
    gn.gain.exponentialRampToValueAtTime(1.0, now + 0.002);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + d.decay);
    osc.connect(gn).connect(out);
    osc.start(now); osc.stop(now + d.decay + 0.05);

    const src2 = ctx.createBufferSource();
    src2.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = d.f * 3; bp.Q.value = 1;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(d.noise * vel, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    src2.connect(bp).connect(ng).connect(out);
    src2.start(now); src2.stop(now + 0.08);
  } else {
    // the slap: mostly air
    const src2 = ctx.createBufferSource();
    src2.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = d.f; bp.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.5 * vel, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + d.decay);
    src2.connect(bp).connect(ng).connect(out);
    src2.start(now); src2.stop(now + d.decay + 0.05);

    const osc = ctx.createOscillator();
    osc.frequency.value = 300;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(d.thump * vel, now);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(gn).connect(out);
    osc.start(now); osc.stop(now + 0.1);
  }

  visualAt(now, () => noteVisual(i, d.decay, 0, 0, name));
}

/* ---- playback-only colotomic voices (always bronze) ---- */
/* ---- every wobble earned: silence the synthetic partners ----
   A lone saron/slenthem/gendèr/bonang does not beat — the beating of
   real gamelan comes from PAIRS of instruments forged apart, which the
   tuning dial now provides per track. Two exceptions stand on physics:
   the celempung (each course is two strings on one instrument — its
   shimmer is its own) and the gong family below (a great gong beats
   alone, from the asymmetries of a single cast). */
for (const [name, v] of Object.entries(VOICES)) {
  if (name !== 'celempung' && v.ombak) v.ombak = { beatHz: v.ombak.beatHz, depth: 0 };
}

const PUNCT_VOICES = {
  gong: {
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 1.480, g: 0.35, d: 0.80 },
      { r: 2.310, g: 0.12, d: 0.50 },
    ],
    ombak: { beatHz: 3.5, depth: 0.6 },
    strike: { fMul: 2.5, q: 0.8, level: 0.12, decay: 0.03 },
    resonator: null, attack: 0.012, decayLow: 8, decayHigh: 8,
  },
  kettle: {
    partials: [
      { r: 1.000, g: 1.00, d: 1.00 },
      { r: 1.507, g: 0.50, d: 0.60 },
      { r: 2.330, g: 0.20, d: 0.35 },
    ],
    ombak: { beatHz: 4.5, depth: 0.5 },
    strike: { fMul: 4, q: 1.0, level: 0.2, decay: 0.015 },
    resonator: null, attack: 0.005, decayLow: 5, decayHigh: 5,
  },
};

// the punctuation is form, not composition: kenong at the kenongan,
// kempul between (wela observed), gong at the close — all tone 6
// how long after we hand audio to the browser it physically leaves
// the speakers — visuals must wait for the ears, not the code
function outputLatencyMs() {
  if (!ctx) return 0;
  return ((ctx.outputLatency || 0) || (ctx.baseLatency || 0)) * 1000;
}

// run a visual at the moment the EAR receives the strike
function visualAt(when, fn) {
  const ms = Math.max(0, (when - ctx.currentTime) * 1000 + outputLatencyMs());
  if (ms < 4) fn(); else setTimeout(fn, ms);
}

function strikePunct(kind, degree = 0, vel = 0.85, when) {
  ensureAudio();
  const oct = kind === 'gong' ? -2 : kind === 'kempul' ? -1 : 0;
  const cents = oct * 1200 + centsAboveAnchor(degree) + degreeLeanCents(degree);
  const f = founding.anchorHz * Math.pow(2, cents / 1200);
  const now = (when !== undefined) ? when : ctx.currentTime;
  const voice = kind === 'gong' ? PUNCT_VOICES.gong : PUNCT_VOICES.kettle;
  bronzeStrikeInto(ctx, eraBus.bronze, voice, f, voice.decayLow, vel, noiseBuf, now);
}

function instKeys(name) { return INSTRUMENTS[name].keys; }

/* ---------------- era 2: the chip — a 4-operator OPN2 ----------------
   Patches are YM2612-shaped: an algorithm (how the four operators
   wire together) and four operators, each {r: ratio, l: level 0..1,
   a: attack s, d: decay s (fraction of note decay when dNote:true)}.

   Algorithms (the four we use, numbered as on the chip):
     0:  1→2→3→4→out                (single chain)
     3:  (1→2, 3) → 4 → out          (two branches into one carrier)
     4:  1→2→out, 3→4→out           (two independent pairs)
     7:  1,2,3,4 → out                (pure additive)

   Levels on modulators = FM index (Hz of deviation, scaled by pitch);
   levels on carriers = output gain. dNote:true means the operator's
   decay stretches with the note's register-derived decay. */
const FM_PATCHES = {
  saron: {
    algorithm: 4,
    ops: [
      // pair A: the body — inharmonic modulator into the fundamental
      { r: 1.41, l: 0.9,  a: 0.000, d: 0.35, dNote: true  },   // op1: modulator
      { r: 1.00, l: 1.0,  a: 0.002, d: 1.00, dNote: true  },   // op2: carrier
      // pair B: the strike — high partial pair that dies fast
      { r: 6.30, l: 0.5,  a: 0.000, d: 0.06, dNote: false },   // op3: modulator
      { r: 2.76, l: 0.30, a: 0.000, d: 0.14, dNote: false },   // op4: carrier
    ],
    ombak: { beatHz: 4.0, depth: 0.5 },
  },
  bonang: {
    algorithm: 3,
    ops: [
      { r: 1.00, l: 0.5,  a: 0.000, d: 0.30, dNote: true  },   // op1 → op2
      { r: 1.51, l: 0.8,  a: 0.120, d: 0.55, dNote: true  },   // op2: kettle hollow, blooms
      { r: 3.20, l: 0.35, a: 0.000, d: 0.10, dNote: false },   // op3: strike branch
      { r: 1.00, l: 1.0,  a: 0.003, d: 1.00, dNote: true  },   // op4: carrier
    ],
    ombak: { beatHz: 5.5, depth: 0.45 },
  },
  celempung: {
    // paired string courses: harmonic partials, sharp pluck, and the
    // courses' slight detune gives a slow natural shimmer
    partials: [
      { r: 1.0, g: 1.00, d: 1.00 },
      { r: 2.0, g: 0.50, d: 0.50 },
      { r: 3.0, g: 0.30, d: 0.35 },
      { r: 4.0, g: 0.18, d: 0.25 },
      { r: 5.0, g: 0.10, d: 0.18 },
      { r: 7.0, g: 0.05, d: 0.10 },
    ],
    ombak: { beatHz: 1.8, depth: 0.35 },
    strike: { fMul: 8, q: 0.6, level: 0.28, decay: 0.006 },
    resonator: null,
    attack: 0.001, decayLow: 2.2, decayHigh: 1.0,
    tint: ['#ad8c5a', '#443318'],
  },
  celempung: {
    algorithm: 4,
    ops: [
      { r: 2.00, l: 0.55, a: 0.000, d: 0.30, dNote: true  },   // harmonic body drive
      { r: 1.00, l: 1.0,  a: 0.001, d: 1.00, dNote: true  },   // carrier
      { r: 7.00, l: 0.5,  a: 0.000, d: 0.010, dNote: false },  // the pluck pair
      { r: 3.00, l: 0.20, a: 0.000, d: 0.05,  dNote: false },
    ],
    ombak: { beatHz: 1.8, depth: 0.35 },
  },
  gambang: {
    algorithm: 4,
    ops: [
      { r: 2.97, l: 0.5,  a: 0.000, d: 0.25, dNote: true  },   // woody overtone drive
      { r: 1.00, l: 1.0,  a: 0.001, d: 1.00, dNote: true  },   // carrier
      { r: 5.10, l: 0.6,  a: 0.000, d: 0.03, dNote: false },   // the knock pair
      { r: 3.00, l: 0.25, a: 0.000, d: 0.06, dNote: false },
    ],
    ombak: { beatHz: 0, depth: 0 },
  },
  gender: {
    algorithm: 4,
    ops: [
      { r: 2.76, l: 0.28, a: 0.020, d: 0.45, dNote: true  },   // gentle sheen
      { r: 1.00, l: 1.0,  a: 0.008, d: 1.00, dNote: true  },   // singing fundamental
      { r: 2.40, l: 0.15, a: 0.000, d: 0.10, dNote: false },   // soft tok pair
      { r: 1.00, l: 0.35, a: 0.050, d: 1.15, dNote: true  },   // resonator hum carrier
    ],
    ombak: { beatHz: 3.2, depth: 0.4 },
  },
};
/* every wobble earned — the FM era obeys the same physics: keyed
   voices lose their synthetic twin; the celempung course keeps its own */
for (const [name, p] of Object.entries(FM_PATCHES)) {
  if (name !== 'celempung' && p.ombak) p.ombak = { beatHz: p.ombak.beatHz, depth: 0 };
}


const CHIP = {
  envSteps: 18,        // stepped decay — the YM2612 "ladder"
  envLevels: 32,       // envelope level quantization
  bits: 9,             // the chip's 9-bit DAC
};

/* ---------------- era 3: the sampler (crush pipeline) ---------------- */
/* sampler-era specifics live per chip in slendro-chips.js (CHIP_PRESETS) */

/* ---------------- fidelity state ---------------- */
const FIDELITIES = [
  { id: 'bronze',  label: 'Bronze',  blurb: 'the metal itself' },
  { id: 'chip',    label: 'FM Chip', blurb: 'four operators, one Mega Drive' },
  { id: 'sampler', label: 'Sampler', blurb: 'the bronze, crushed into 16 kHz' },
];

let currentFidelity = loadFidelity();

function loadFidelity() {
  try {
    const v = localStorage.getItem('slendro-fidelity');
    return FIDELITIES.some(f => f.id === v) ? v : 'bronze';
  } catch (e) { return 'bronze'; }
}

function setFidelity(id) {
  if (!FIDELITIES.some(f => f.id === id)) return;
  currentFidelity = id;
  try { localStorage.setItem('slendro-fidelity', id); } catch (e) {}
  if (id === 'sampler' && ctx) { ensureChipBus(chipPreset()); ensureSample(currentName); }
}

/* ---------------- shared audio plumbing ---------------- */
let ctx = null;
let noiseBuf = null;
const eraBus = {};       // era id -> input gain node

let sharedComp = null;
function samplerComp() { return sharedComp; }

function ensureAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 20;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    sharedComp = comp;

    /* bronze: dry + convolution hall */
    const b = ctx.createGain(); b.gain.value = CONFIG.masterGain;
    const dryB = ctx.createGain(); dryB.gain.value = 1 - SPACE.wet;
    b.connect(dryB).connect(comp);
    const pre = ctx.createDelay(0.1); pre.delayTime.value = SPACE.predelayS;
    const conv = ctx.createConvolver(); conv.buffer = buildImpulse();
    const wetB = ctx.createGain(); wetB.gain.value = SPACE.wet;
    b.connect(pre).connect(conv).connect(wetB).connect(comp);
    eraBus.bronze = b;

    /* chip: 9-bit quantizer, bone dry */
    const c = ctx.createGain(); c.gain.value = CONFIG.masterGain;
    const shaper = ctx.createWaveShaper();
    shaper.curve = bitCurve(CHIP.bits);
    c.connect(shaper).connect(comp);
    eraBus.chip = c;

    /* sampler: the output stage is per-chip — built in slendro-chips.js */

    noiseBuf = makeNoise(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function makeNoise(c) {
  const buf = c.createBuffer(1, c.sampleRate * 0.1, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function bitCurve(bits) {
  const levels = Math.pow(2, bits - 1);
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.round(x * levels) / levels;
  }
  return curve;
}

function buildImpulse() {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * SPACE.seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const alpha = 0.42 - 0.34 * t;
      const x = (Math.random() * 2 - 1) * Math.pow(1 - t, SPACE.decayPow);
      lp += alpha * (x - lp);
      data[i] = lp;
    }
  }
  return buf;
}

/* ---------------- register scaling (shared) ---------------- */
function derivedVoice(name) {
  const inst = INSTRUMENTS[name];
  const base = VOICES[inst.voice];
  const bo = inst.baseOctave;
  const s = CONFIG.registerScaling;
  const decayMul = Math.pow(s.decayPerOctaveDown, -bo);
  const bright = Math.max(0, 1 + s.fmIndexPerOctaveUp * bo);
  return {
    ...base,
    partials: base.partials.map((p, idx) => idx === 0 ? p : ({ ...p, g: p.g * bright })),
    strike: { ...base.strike, level: Math.max(0, base.strike.level * (1 + s.tokPerOctaveUp * bo)) },
    decayLow:  base.decayLow  * decayMul,
    decayHigh: base.decayHigh * decayMul,
  };
}

function derivedChipVoice(name) {
  const inst = INSTRUMENTS[name];
  const base = CHIP_VOICES[inst.voice];
  const modal = derivedVoice(name);   // borrow its scaled decays
  const bo = inst.baseOctave;
  const s = CONFIG.registerScaling;
  return {
    ...base,
    fmIndex: base.fmIndex * Math.max(0, 1 + s.fmIndexPerOctaveUp * bo),
    strikeLevel: Math.max(0, base.strikeLevel * (1 + s.tokPerOctaveUp * bo)),
    decayLow: modal.decayLow, decayHigh: modal.decayHigh,
  };
}

function decayFor(i, v, n = TINES.length) {
  const t = n <= 1 ? 0 : i / (n - 1);
  return v.decayLow + (v.decayHigh - v.decayLow) * t;
}

/* ---------------- the strike: dispatch by era ---------------- */
function strike(i, vel = 1, name = currentName, detuneCents = 0, when) {
  if (i == null || i < 0 || i >= instKeys(name).length) return;
  ensureAudio();
  vel = Math.min(1, Math.max(0.2, vel));
  if (INSTRUMENTS[name].percussion) return strikeDrumKey(name, i, vel, when);
  if (currentFidelity === 'chip') strikeChip(i, vel, name, detuneCents, when);
  else if (currentFidelity === 'sampler') strikeSampler(i, vel, name, detuneCents, when);
  else strikeBronze(i, vel, name, detuneCents, when);
}

/* ---------------- era 1: bronze ---------------- */
// builds the modal graph into any context (live or offline render)
function bronzeStrikeInto(c, dest, v, f, decay, vel, noise, when) {
  const t0 = (when !== undefined) ? when : c.currentTime;
  const out = c.createGain();
  out.gain.value = Math.pow(vel, 0.7);
  out.connect(dest);

  const spawn = (freq, gain, dec, att) => {
    if (freq > c.sampleRate * 0.45 || gain <= 0.0002) return;
    const osc = c.createOscillator();
    osc.frequency.value = freq;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(gain, t0 + att);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dec);
    osc.connect(gn).connect(out);
    osc.start(t0); osc.stop(t0 + att + dec + 0.05);
  };

  // the metal — velocity excites the high partials disproportionately
  v.partials.forEach((p, idx) => {
    const g = idx === 0 ? p.g : p.g * Math.pow(vel, 1 + (p.r - 1) * 0.25);
    const dec = Math.max(0.05, decay * p.d);
    spawn(f * p.r, g, dec, v.attack);
    // living metal: strong partials carry a faintly detuned twin
    if (idx > 0 && p.g >= DETUNE_TWINS.minGain) {
      spawn(f * p.r + DETUNE_TWINS.offsetHz, g * DETUNE_TWINS.gainMul, dec, v.attack);
    }
  });

  // the ombak (wood has none)
  if (v.ombak.depth > 0) spawn(f + v.ombak.beatHz, v.ombak.depth, decay, v.attack);

  // the mallet
  if (noise) {
    const src = c.createBufferSource();
    src.buffer = noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(f * v.strike.fMul, c.sampleRate * 0.4);
    bp.Q.value = v.strike.q;
    const gn = c.createGain();
    gn.gain.setValueAtTime(v.strike.level * Math.pow(vel, 1.5), t0);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + v.strike.decay);
    src.connect(bp).connect(gn).connect(out);
    src.start(t0); src.stop(t0 + v.strike.decay + 0.05);
  }

  // the resonator (gendèr family)
  if (v.resonator) {
    const res = v.resonator;
    const osc = c.createOscillator();
    osc.frequency.value = f;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.linearRampToValueAtTime(res.gain, t0 + res.attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + res.attack + decay * res.decayMul);
    osc.connect(gn).connect(out);
    osc.start(t0); osc.stop(t0 + res.attack + decay * res.decayMul + 0.05);
  }
}

function strikeBronze(i, vel, name = currentName, detuneCents = 0, when) {
  const now = (when !== undefined) ? when : ctx.currentTime;
  const v = derivedVoice(name);
  const f = frequencyForInst(name, i) * Math.pow(2, detuneCents / 1200);
  const decay = decayFor(i, v, instKeys(name).length);
  bronzeStrikeInto(ctx, eraBus.bronze, v, f, decay, vel, noiseBuf, now);
  visualAt(now, () => noteVisual(i, decay, v.ombak.beatHz, v.ombak.depth, name));
}

/* ---------------- era 2: strike ---------------- */
// a stepped (quantized) decay: THE chip signature
function ladderEnvelope(gainParam, now, attack, peak, decaySeconds,
                        steps = CHIP.envSteps, levels = CHIP.envLevels) {
  gainParam.setValueAtTime(0.0001, now);
  gainParam.linearRampToValueAtTime(Math.max(peak, 0.0001), now + attack);
  for (let s = 1; s <= steps; s++) {
    const raw = Math.exp(-4 * s / steps) * peak;
    const lvl = Math.max(Math.round(raw * levels) / levels, 0.0001);
    gainParam.setValueAtTime(lvl, now + attack + decaySeconds * (s / steps));
  }
}

function derivedChipVoice(name) {
  const inst = INSTRUMENTS[name];
  const patch = FM_PATCHES[inst.voice];
  const modal = derivedVoice(name);   // borrow register-scaled decays
  const bo = inst.baseOctave;
  const s = CONFIG.registerScaling;
  const bright = Math.max(0, 1 + s.fmIndexPerOctaveUp * bo);
  return { patch, bright, decayLow: modal.decayLow, decayHigh: modal.decayHigh };
}

function strikeChip(i, vel, name = currentName, detuneCents = 0, when) {
  const preset = (typeof fmPreset === 'function') ? fmPreset()
    : { id: 'opn2', kind: 'fm4', envSteps: CHIP.envSteps, envLevels: CHIP.envLevels, dac: 'ladder9' };
  if (preset.kind === 'psg') return strikePsg(i, vel, preset, name, detuneCents, when);
  if (preset.kind === 'fm2') return strikeFm2(i, vel, preset, name, detuneCents, when);
  return strike4op(i, vel, preset, name, detuneCents, when);
}

function strike4op(i, vel, preset, name = currentName, detuneCents = 0, when) {
  const v = derivedChipVoice(name);
  const patch = v.patch;
  const f = frequencyForInst(name, i) * Math.pow(2, detuneCents / 1200);
  const now = (when !== undefined) ? when : ctx.currentTime;
  const noteDecay = decayFor(i, v, instKeys(name).length);
  let stopAt = now + noteDecay + 0.2;

  // build the four operators
  const ops = patch.ops.map((o, idx) => {
    const osc = ctx.createOscillator();
    osc.frequency.value = f * o.r;
    const gn = ctx.createGain();
    const dec = o.dNote ? noteDecay * o.d : o.d;
    stopAt = Math.max(stopAt, now + o.a + dec + 0.1);
    return { def: o, osc, gn, dec };
  });

  // wiring per algorithm; carriers sum into the note envelope
  const noteOut = ctx.createGain();
  noteOut.gain.value = Math.pow(vel, 0.7);
  noteOut.connect((typeof ensureFmBus === 'function') ? ensureFmBus(preset) : eraBus.chip);

  const isCarrier = [];
  const wire = (from, to) => { ops[from].osc.connect(ops[from].gn); ops[from].gn.connect(ops[to].osc.frequency); };
  const toOut = (k) => { ops[k].osc.connect(ops[k].gn); ops[k].gn.connect(noteOut); isCarrier[k] = true; };

  switch (patch.algorithm) {
    case 0: wire(0, 1); wire(1, 2); wire(2, 3); toOut(3); break;
    case 3: wire(0, 1); wire(1, 3); wire(2, 3); toOut(3); break;
    case 7: toOut(0); toOut(1); toOut(2); toOut(3); break;
    case 4: default: wire(0, 1); toOut(1); wire(2, 3); toOut(3); break;
  }

  // envelopes: carriers get output levels, modulators get FM depth in Hz
  // OPM-style hardware vibrato: one LFO leaning on every carrier
  let lfoGain = null;
  if (preset.lfo) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = preset.lfo.rateHz;
    lfoGain = ctx.createGain();
    lfoGain.gain.value = f * (Math.pow(2, preset.lfo.cents / 1200) - 1);
    lfo.connect(lfoGain);
    lfo.start(now); lfo.stop(stopAt);
  }

  ops.forEach((op, k) => {
    const o = op.def;
    if (isCarrier[k]) {
      const peak = o.l * (o.r > 1.5 ? Math.pow(vel, 1.4) : 1);   // bright carriers respond to velocity
      ladderEnvelope(op.gn.gain, now, o.a, peak, op.dec, preset.envSteps, preset.envLevels);
      if (lfoGain) lfoGain.connect(op.osc.frequency);
    } else {
      // FM index scales with pitch and brightness; velocity excites it
      const idxHz = o.l * f * 0.9 * v.bright * (0.6 + 0.4 * vel);
      ladderEnvelope(op.gn.gain, now, o.a, idxHz, op.dec, preset.envSteps, preset.envLevels);
    }
    op.osc.start(now);
    op.osc.stop(stopAt);
  });

  // the ombak twin of the loudest carrier (skipped for wood)
  if (patch.ombak.depth > 0) {
    const osc = ctx.createOscillator();
    osc.frequency.value = f + patch.ombak.beatHz;
    const gn = ctx.createGain();
    ladderEnvelope(gn.gain, now, 0.004, patch.ombak.depth, noteDecay, preset.envSteps, preset.envLevels);
    osc.connect(gn).connect(noteOut);
    osc.start(now); osc.stop(stopAt);
  }

  visualAt(now, () => noteVisual(i, noteDecay, patch.ombak.beatHz, patch.ombak.depth, name));
}

/* ---------------- era 3: sampler ---------------- */
const sampleCache = new Map();   // cacheKey -> { buffer, refHz } | 'rendering'

function sampleKey(name) {
  return [name, currentLarasId(), founding.anchorHz, founding.characterCents, founding.seed].join('|');
}

function sampleKeyChip(name) {
  return sampleKey(name) + '|' + currentChip;
}

async function ensureSample(name) {
  const chip = chipPreset();
  const key = sampleKeyChip(name);
  if (sampleCache.has(key)) return sampleCache.get(key);
  sampleCache.set(key, 'rendering');

  const inst = INSTRUMENTS[name];
  const k0 = inst.keys[0];
  const refHz = founding.anchorHz *
    Math.pow(2, (k0.octave * 1200 + centsAboveAnchor(k0.degree) + degreeLeanCents(k0.degree)) / 1200);

  const v = derivedVoice(name);
  const dur = chip.sampleSeconds;
  const off = new OfflineAudioContext(1, Math.ceil(chip.rateHz * dur), chip.rateHz);
  bronzeStrikeInto(off, off.destination, v, refHz, dur * 0.9, 1, makeNoise(off));
  const rendered = await off.startRendering();

  // the codec: what the RAM chip did to your recording
  const d = rendered.getChannelData(0);
  if (chip.codec === 'brr') {
    brrRoundTrip(d);
  } else {
    const levels = Math.pow(2, (chip.bits || 8) - 1);
    for (let i = 0; i < d.length; i++) d[i] = Math.round(d[i] * levels) / levels;
  }

  // pick loop points near zero-crossings so the loop clicks less
  let loopStart = Math.floor(d.length * chip.loopFrom);
  while (loopStart < d.length - 2 && !(d[loopStart] <= 0 && d[loopStart + 1] > 0)) loopStart++;
  let loopEnd = d.length - 2;
  while (loopEnd > loopStart + 2 && !(d[loopEnd] <= 0 && d[loopEnd + 1] > 0)) loopEnd--;

  const entry = {
    buffer: rendered, refHz, chip: chip.id,
    loopStart: loopStart / chip.rateHz,
    loopEnd: loopEnd / chip.rateHz,
  };
  sampleCache.set(key, entry);
  return entry;
}

async function strikeSampler(i, vel, name = currentName, detuneCents = 0, when) {
  const chip = chipPreset();
  const bus = ensureChipBus(chip);
  const entry = await ensureSample(name);
  if (!entry || entry === 'rendering') return;   // a render already in flight
  const now = (when !== undefined) ? when : ctx.currentTime;
  const f = frequencyForInst(name, i) * Math.pow(2, detuneCents / 1200);
  const rate = f / entry.refHz;
  const v = derivedVoice(name);
  const decay = decayFor(i, v, instKeys(name).length) / Math.max(0.25, rate);   // repitching shortens the ring — authentic
  playSample(entry, rate, vel, decay, chip, bus, 0, now);

  // MD-style software echo: the sequencer strikes again, quieter
  if (chip.softEcho) {
    playSample(entry, rate, vel * chip.softEchoGain, decay * 0.8, chip, bus, chip.softEchoDelayS, now);
  }

  // the baked ombak repitches with the sample — the sampler-era fingerprint
  visualAt(now, () => noteVisual(i, decay, v.ombak.beatHz * rate, v.ombak.depth, name));
}

function playSample(entry, rate, vel, decay, chip, bus, delayS, baseWhen) {
  const now = ((baseWhen !== undefined) ? baseWhen : ctx.currentTime) + delayS;
  const src = ctx.createBufferSource();
  src.buffer = entry.buffer;
  src.playbackRate.value = rate;
  src.loop = true;
  src.loopStart = entry.loopStart;
  src.loopEnd = entry.loopEnd;

  const env = ctx.createGain();
  env.gain.setValueAtTime(Math.max(0.0001, Math.pow(vel, 0.7)), now);
  env.gain.exponentialRampToValueAtTime(0.0001, now + decay);

  let head = src;
  if (chip.repitchFilter && rate < 1) {
    // gaussian-ish interpolation: pitching down darkens the sample
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(1200, (chip.rateHz / 2) * rate);
    src.connect(lp);
    head = lp;
  }
  head.connect(env).connect(bus);
  src.start(now);
  src.stop(now + decay + 0.05);
}

/* ---------------- visuals hook ---------------- */
function noteVisual(i, decay, beatHz, depth, name = currentName) {
  activeStrikes.push({
    key: i, inst: name, start: performance.now() / 1000,
    decay, beatHz, depth,
  });
  if (activeStrikes.length > 24) activeStrikes.shift();
}

/* ---------------- lifecycle ---------------- */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ctx && ctx.state === 'suspended') ctx.resume();
});
['pointerdown', 'keydown', 'touchstart'].forEach(evt =>
  window.addEventListener(evt, () => {
    if (ctx && ctx.state !== 'running') ctx.resume();
  }, { capture: true })
);