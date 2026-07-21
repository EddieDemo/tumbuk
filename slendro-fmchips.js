/* ============================================================
   SLENDRO FM CHIPS — synthesis-era hardware presets
   Load AFTER slendro-engines.js, BEFORE slendro.js.

   Five machines, one gamelan:
     PSG  1978 — square waves and hope (not FM at all: the floor)
     OPM  1983 — arcade silk: clean DAC, hardware vibrato
     OPLL 1986 — cheap FM: 2 operators, ONE user patch for everything
     OPN2 1988 — the Mega Drive: 4 ops through a 9-bit ladder
     OPL3 1990 — DOS brass: rectified sine waves, brash and bright

   kind 'fm4' uses the engines' 4-op core with this preset's
   envelope resolution / DAC / LFO. 'fm2' and 'psg' are the
   poverty architectures, implemented here.
   ============================================================ */

const FM_PRESETS = [
  {
    id: 'psg', label: 'PSG', year: 1978,
    blurb: 'square waves, 4-bit volume, a noise tick',
    kind: 'psg',
    envSteps: 12, envLevels: 15,       // 4-bit volume register
    dac: 'clean',
  },
  {
    id: 'opm', label: 'OPM', year: 1983,
    blurb: 'arcade silk — clean DAC, hardware vibrato',
    kind: 'fm4',
    envSteps: 32, envLevels: 64,       // smooth for its day
    dac: 'clean',
    lfo: { rateHz: 5.6, cents: 5 },    // the famous hardware LFO
  },
  {
    id: 'opll', label: 'OPLL', year: 1986,
    blurb: '2 operators, one user patch for the whole gamelan',
    kind: 'fm2',
    envSteps: 10, envLevels: 16,       // coarse
    dac: 'clean',
    singlePatch: true,                 // the poverty: every chair shares one patch
    indexMul: 0.75,                    // thin, hollow
    waves: 'sine',
  },
  {
    id: 'opn2', label: 'OPN2', year: 1988,
    blurb: 'four operators, one Mega Drive',
    kind: 'fm4',
    envSteps: 18, envLevels: 32,
    dac: 'ladder9',
  },
  {
    id: 'opl3', label: 'OPL3', year: 1990,
    blurb: 'rectified sines — the sound of DOS',
    kind: 'fm2',
    envSteps: 14, envLevels: 32,
    dac: 'clean',
    indexMul: 1.2,                     // brash
    waves: 'opl',                      // half-rectified carrier
  },
];

let currentFmChip = loadFmChip();

function loadFmChip() {
  try {
    const v = localStorage.getItem('slendro-fmchip');
    return FM_PRESETS.some(c => c.id === v) ? v : 'opn2';
  } catch (e) { return 'opn2'; }
}

function setFmChip(id) {
  if (!FM_PRESETS.some(c => c.id === id)) return;
  currentFmChip = id;
  try { localStorage.setItem('slendro-fmchip', id); } catch (e) {}
}

function fmPreset() {
  return FM_PRESETS.find(c => c.id === currentFmChip);
}

/* ---------------- per-preset output stage ---------------- */
const fmBusCache = new Map();

function ensureFmBus(preset) {
  if (preset.dac === 'ladder9') return eraBus.chip;   // the OPN2 path built in the engines
  if (fmBusCache.has(preset.dac)) return fmBusCache.get(preset.dac);
  const input = ctx.createGain();
  input.gain.value = CONFIG.masterGain;
  input.connect(samplerComp());
  fmBusCache.set(preset.dac, input);
  return input;
}

/* ---------------- OPL waves: rectified sines ---------------- */
let oplWaves = null;

function ensureOplWaves() {
  if (oplWaves) return oplWaves;
  const N = 16;
  // half-wave rectified sine: fundamental /2 + even-harmonic series
  const realH = new Float32Array(N), imagH = new Float32Array(N);
  imagH[1] = 0.5;
  for (let n = 2; n < N; n += 2) realH[n] = 2 / (Math.PI * (1 - n * n));
  oplWaves = {
    half: ctx.createPeriodicWave(realH, imagH, { disableNormalization: false }),
  };
  return oplWaves;
}

/* ---------------- PSG: the square-wave floor ---------------- */
function strikePsg(i, vel, preset, name = currentName, detuneCents = 0, when) {
  const f = frequencyForInst(name, i) * Math.pow(2, detuneCents / 1200);
  const now = (when !== undefined) ? when : ctx.currentTime;
  const v = derivedChipVoice(name);                  // borrow decays + ombak
  const decay = decayFor(i, v, instKeys(name).length);
  const bus = ensureFmBus(preset);

  const noteOut = ctx.createGain();
  noteOut.gain.value = 0.5 * Math.pow(vel, 0.7);     // squares are LOUD
  noteOut.connect(bus);

  const square = (freq, peak, dec) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const gn = ctx.createGain();
    ladderEnvelope(gn.gain, now, 0.002, peak, dec, preset.envSteps, preset.envLevels);
    osc.connect(gn).connect(noteOut);
    osc.start(now); osc.stop(now + dec + 0.1);
  };

  square(f, 1.0, decay);
  square(f + v.patch.ombak.beatHz, v.patch.ombak.depth, decay);   // channel 2 as the ombak

  // the noise channel: a percussive tick at the strike
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 2500;
  const gn = ctx.createGain();
  gn.gain.setValueAtTime(0.12 * vel, now);
  gn.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
  src.connect(hp).connect(gn).connect(noteOut);
  src.start(now); src.stop(now + 0.08);

  visualAt(now, () => noteVisual(i, decay, v.patch.ombak.beatHz, v.patch.ombak.depth, name));
}

/* ---------------- FM2: the two-operator poverty chips ---------------- */
function strikeFm2(i, vel, preset, name = currentName, detuneCents = 0, when) {
  const inst = INSTRUMENTS[name];
  const voiceName = preset.singlePatch ? 'saron' : inst.voice;   // OPLL: one patch to rule them all
  const patch = FM_PATCHES[voiceName];
  const v = derivedChipVoice(name);
  const f = frequencyForInst(name, i) * Math.pow(2, detuneCents / 1200);
  const now = (when !== undefined) ? when : ctx.currentTime;
  const decay = decayFor(i, v, instKeys(name).length);
  const bus = ensureFmBus(preset);

  const noteOut = ctx.createGain();
  noteOut.gain.value = Math.pow(vel, 0.7);
  noteOut.connect(bus);

  // pair A only: ops[0] modulates ops[1] — the whole instrument
  const [mo, co] = patch.ops;

  const mod = ctx.createOscillator();
  mod.frequency.value = f * mo.r;
  const modGain = ctx.createGain();
  const idxHz = mo.l * f * 0.9 * (preset.indexMul || 1) * (0.6 + 0.4 * vel);
  ladderEnvelope(modGain.gain, now, mo.a, idxHz,
    mo.dNote ? decay * mo.d : mo.d, preset.envSteps, preset.envLevels);
  mod.connect(modGain);

  const car = ctx.createOscillator();
  if (preset.waves === 'opl') car.setPeriodicWave(ensureOplWaves().half);
  car.frequency.value = f;
  modGain.connect(car.frequency);

  const carGain = ctx.createGain();
  ladderEnvelope(carGain.gain, now, co.a, co.l, decay, preset.envSteps, preset.envLevels);
  car.connect(carGain).connect(noteOut);

  // the ombak twin (a second "channel")
  const twin = ctx.createOscillator();
  if (preset.waves === 'opl') twin.setPeriodicWave(ensureOplWaves().half);
  twin.frequency.value = f + patch.ombak.beatHz;
  const twinGain = ctx.createGain();
  ladderEnvelope(twinGain.gain, now, co.a, patch.ombak.depth, decay, preset.envSteps, preset.envLevels);
  twin.connect(twinGain).connect(noteOut);

  const stopAt = now + decay + 0.2;
  [mod, car, twin].forEach(o => { o.start(now); o.stop(stopAt); });

  visualAt(now, () => noteVisual(i, decay, patch.ombak.beatHz, patch.ombak.depth, name));
}