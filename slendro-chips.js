/* ============================================================
   SLENDRO CHIPS — sampler-era hardware presets
   Load AFTER slendro-engines.js, BEFORE slendro.js.

   Each preset is a caricature-with-citations of one machine's
   signature artifacts: sample rate, word size or codec, RAM
   budget (sample length), and what the output stage did to
   everything that passed through it.

   codec 'pcm'  = plain bit reduction to `bits`
   codec 'brr'  = SNES-style 4-bit block-predictive compression
                  (the watery 16-bit-RPG graininess)
   ============================================================ */

const CHIP_PRESETS = [
  {
    id: 'snes',
    label: 'SNES',
    year: 1990,
    blurb: 'BRR-compressed, gaussian-soft, hardware echo',
    rateHz: 16000,
    codec: 'brr',
    sampleSeconds: 1.2,
    loopFrom: 0.55,
    repitchFilter: true,          // gaussian-ish: pitching down darkens
    softEcho: false,
    post: { kind: 'echo', delayS: 0.16, feedback: 0.42, toneHz: 3200, wet: 0.24 },
  },
  {
    id: 'amiga',
    label: 'Amiga',
    year: 1985,
    blurb: '8-bit Paula, 8363 Hz, LED filter, bone dry',
    rateHz: 8363,                 // the canonical ProTracker C-3 rate
    codec: 'pcm', bits: 8,
    sampleSeconds: 0.9,
    loopFrom: 0.5,
    repitchFilter: false,
    softEcho: false,
    post: { kind: 'lowpass', toneHz: 3300, wet: 0 },   // the LED filter
  },
  {
    id: 'mddac',
    label: 'MD DAC',
    year: 1988,
    blurb: 'CPU-streamed 8-bit through a 9-bit ladder, GEMS echo',
    rateHz: 10000,
    codec: 'pcm', bits: 8,
    sampleSeconds: 0.7,           // streamed by the CPU: keep it short
    loopFrom: 0.5,
    repitchFilter: false,
    softEcho: true,               // the software echo trick: a quieter re-strike
    softEchoDelayS: 0.13,
    softEchoGain: 0.4,
    post: { kind: 'ladder', wet: 0 },   // reuse the chip era's 9-bit quantizer
  },
  {
    id: 'ps1',
    label: 'PS1',
    year: 1994,
    blurb: 'ADPCM at 22 kHz, hardware hall — budgets arrive',
    rateHz: 22050,
    codec: 'pcm', bits: 12,       // gentle: ADPCM at this rate is nearly clean
    sampleSeconds: 1.6,
    loopFrom: 0.6,
    repitchFilter: false,
    softEcho: false,
    post: { kind: 'hall', wet: 0.22 },  // routes into the bronze convolver
  },
];

let currentChip = loadChip();

function loadChip() {
  try {
    const v = localStorage.getItem('slendro-chip');
    return CHIP_PRESETS.some(c => c.id === v) ? v : 'snes';
  } catch (e) { return 'snes'; }
}

function setChip(id) {
  if (!CHIP_PRESETS.some(c => c.id === id)) return;
  currentChip = id;
  try { localStorage.setItem('slendro-chip', id); } catch (e) {}
  if (ctx) ensureChipBus(chipPreset());
  if (currentFidelity === 'sampler' && ctx) ensureSample(currentName);
}

function chipPreset() {
  return CHIP_PRESETS.find(c => c.id === currentChip);
}

/* ------------------------------------------------------------
   BRR: 4-bit block-predictive coding, encoded then decoded.
   16-sample blocks; each block picks a shift range and stores
   4-bit prediction residuals. The round trip leaves the soft,
   slightly watery grain that IS the SNES.
   ------------------------------------------------------------ */
function brrRoundTrip(data) {
  const BLOCK = 16;
  let prev = 0;
  for (let b = 0; b < data.length; b += BLOCK) {
    const end = Math.min(b + BLOCK, data.length);

    // pass 1: find the block's max residual to choose a range
    let maxRes = 1e-9;
    let p = prev;
    for (let i = b; i < end; i++) {
      const res = Math.abs(data[i] - p * 0.9375);   // simple 15/16 predictor
      if (res > maxRes) maxRes = res;
      p = data[i];
    }
    const step = maxRes / 7;                        // 4-bit signed: -8..7

    // pass 2: quantize residuals and reconstruct in place
    for (let i = b; i < end; i++) {
      const pred = prev * 0.9375;
      const res = data[i] - pred;
      const q = Math.max(-8, Math.min(7, Math.round(res / step)));
      const rec = pred + q * step;
      data[i] = Math.max(-1, Math.min(1, rec));
      prev = rec;
    }
  }
}

/* ------------------------------------------------------------
   per-chip output stage: rebuilt when the chip changes
   ------------------------------------------------------------ */
let chipBusState = { id: null, input: null };

function ensureChipBus(preset) {
  if (chipBusState.id === preset.id && chipBusState.input) return chipBusState.input;

  // tear down the previous chain's input (old nodes garbage-collect)
  if (chipBusState.input) { try { chipBusState.input.disconnect(); } catch (e) {} }

  const input = ctx.createGain();
  input.gain.value = CONFIG.masterGain;
  const comp = samplerComp();     // shared safety compressor from the engines

  const p = preset.post;
  if (p.kind === 'echo') {
    input.connect(comp);
    const del = ctx.createDelay(1.0); del.delayTime.value = p.delayS;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.toneHz;
    const fb = ctx.createGain(); fb.gain.value = p.feedback;
    const wet = ctx.createGain(); wet.gain.value = p.wet;
    input.connect(del); del.connect(lp); lp.connect(fb); fb.connect(del);
    lp.connect(wet).connect(comp);
  } else if (p.kind === 'lowpass') {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.toneHz;
    input.connect(lp).connect(comp);
  } else if (p.kind === 'ladder') {
    const shaper = ctx.createWaveShaper();
    shaper.curve = bitCurve(CHIP.bits);             // the 9-bit DAC, again
    input.connect(shaper).connect(comp);
  } else if (p.kind === 'hall') {
    const dry = ctx.createGain(); dry.gain.value = 1 - p.wet;
    input.connect(dry).connect(comp);
    const conv = ctx.createConvolver(); conv.buffer = buildImpulse();
    const wet = ctx.createGain(); wet.gain.value = p.wet;
    input.connect(conv).connect(wet).connect(comp);
  } else {
    input.connect(comp);
  }

  chipBusState = { id: preset.id, input };
  return input;
}