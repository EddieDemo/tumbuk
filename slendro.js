/* ============================================================
   SLENDRO — a pocket gamelan in your founded tuning
   Vanilla JS + Canvas + Web Audio. No dependencies.

   House rules:
   - All tunables live in CONFIG/VOICES/INSTRUMENTS in
     game-meaningful units (Hz, seconds, cents, octaves).
   - ONE global founding (anchor + character + seed); every
     instrument derives from it. Per-key overrides layer on
     top, per instrument, never forking the founding.
   - Register derives voice character: lower = longer/mellower,
     higher = shorter/brighter, by named scaling factors.
   - Visuals derive from audio: bar length L ∝ 1/√f, glow
     pulses at the striking voice's true ombak rate.
   ============================================================ */

const CONFIG = {
  // ---- laras (the founding ideal) ----
  anchorHz: 440,          // tone 6, octave 0 (the gong ageng sings this /4)

  // ---- how register reshapes a voice (per octave of baseOctave) ----
  registerScaling: {
    decayPerOctaveDown: 1.5,   // demung rings 1.5× longer than barung
    fmIndexPerOctaveUp: 0.15,  // higher = a touch brighter, lower = mellower
    tokPerOctaveUp: 0.2,       // small bars knock harder
  },

  masterGain: 0.7,
  storageKey: 'slendro-tuning-v3',
};

/* ---- key builders ---- */
function saronKeys(baseOctave, laras) {
  const L = laras || LARAS_TABLES.slendro;
  if (L.size === 7) {
    // pélog saron: seven bars, tones 1..7, one true octave
    return [0, 1, 2, 3, 4, 5, 6].map(degree => ({ degree, octave: baseOctave }));
  }
  // slendro: tone 6 1 2 3 5, then 6̇ 1̇ — one octave plus the spill
  return [0, 1, 2, 3, 4, 0, 1].map((degree, idx) => ({
    degree, octave: baseOctave + (idx >= 5 ? 1 : 0),
  }));
}

function bonangKeys(laras) {
  // two rows of kettles, one per tone: low row octave 0, high row +1
  const n = (laras || LARAS_TABLES.slendro).size;
  const low = [], high = [];
  for (let d = 0; d < n; d++) {
    low.push({ degree: d, octave: 0, row: 0 });
    high.push({ degree: d, octave: 1, row: 1 });
  }
  return [...low, ...high];
}

function genderKeys(laras) {
  // 14 thin bars over resonators — in pélog that is exactly two octaves
  const size = (laras || LARAS_TABLES.slendro).size;
  const keys = [];
  for (let n = 0; n < 14; n++) {
    keys.push({ degree: n % size, octave: -1 + Math.floor(n / size) });
  }
  return keys;
}

/* ---- the roster: five chairs, one founding ---- */
const SARON_KEYCODES = ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ'];
const SARON_KEYLABELS = ['A','S','D','F','G','H','J'];
const WIDE_KEYCODES = ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU'];
const WIDE_KEYLABELS = ['A','S','D','F','G','H','J','Q','W','E','R','T','Y','U'];

const GROUPS = {
  balungan:    { label: 'Balungan', note: 'the melody — one note per beat' },
  elaboration: { label: 'Elaboration', note: 'the filigree — dancing around it' },
  drums:       { label: 'Kendhang', note: 'the leader of time' },
};

const INSTRUMENTS = {
  slenthem: {
    label: 'Slenthem', pill: 'Slenthem', group: 'balungan',
    role: 'the deep soft voice — balungan on humming resonators',
    voice: 'gender', baseOctave: -2, layout: 'bars',
    keys: saronKeys(-2),
    keyCodes: SARON_KEYCODES, keyLabels: SARON_KEYLABELS,
  },
  demung: {
    label: 'Saron Demung', pill: 'Demung', group: 'balungan',
    role: 'the low saron — slow bronze under the melody',
    voice: 'saron', baseOctave: -1, layout: 'bars',
    keys: saronKeys(-1),
    keyCodes: SARON_KEYCODES, keyLabels: SARON_KEYLABELS,
  },
  barung: {
    label: 'Saron Barung', pill: 'Saron', group: 'balungan',
    role: 'carries the balungan — the melody chair',
    voice: 'saron', baseOctave: 0, layout: 'bars',
    keys: saronKeys(0),
    keyCodes: SARON_KEYCODES, keyLabels: SARON_KEYLABELS,
  },
  panerus: {
    label: 'Saron Panerus', pill: 'Panerus', group: 'balungan',
    role: 'doubles an octave above, twice as fast',
    voice: 'saron', baseOctave: 1, layout: 'bars',
    keys: saronKeys(1),
    keyCodes: SARON_KEYCODES, keyLabels: SARON_KEYLABELS,
  },
  bonang: {
    label: 'Bonang Barung', pill: 'Bonang', group: 'elaboration',
    role: 'ten kettles — interlocks around the melody',
    voice: 'bonang', baseOctave: 0, layout: 'kettles',
    keys: bonangKeys(),
    keyCodes: ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyQ','KeyW','KeyE','KeyR','KeyT'],
    keyLabels: ['A','S','D','F','G','Q','W','E','R','T'],
  },
  gender: {
    label: 'Gendèr Barung', pill: 'Gendèr', group: 'elaboration',
    role: 'fourteen keys — flows over everything',
    voice: 'gender', baseOctave: 0, layout: 'bars',
    keys: genderKeys(),
    keyCodes: WIDE_KEYCODES, keyLabels: WIDE_KEYLABELS,
  },
  genderPanerus: {
    label: 'Gendèr Panerus', pill: 'G. Panerus', group: 'elaboration',
    role: 'the same flow, an octave up — the finest filigree',
    voice: 'gender', baseOctave: 1, layout: 'bars',
    keys: genderKeys().map(k => ({ ...k, octave: k.octave + 1 })),
    keyCodes: WIDE_KEYCODES, keyLabels: WIDE_KEYLABELS,
  },
  gambang: {
    label: 'Gambang', pill: 'Gambang', group: 'elaboration',
    role: 'wooden keys — the fastest runs in the ensemble',
    voice: 'gambang', baseOctave: 0, layout: 'bars',
    keys: genderKeys(),
    keyCodes: WIDE_KEYCODES, keyLabels: WIDE_KEYLABELS,
  },
  celempung: {
    label: 'Celempung', pill: 'Celempung', group: 'elaboration',
    role: 'paired strings — the shimmer of rain in the texture',
    voice: 'celempung', baseOctave: 0, layout: 'bars',
    keys: genderKeys(),
    keyCodes: WIDE_KEYCODES, keyLabels: WIDE_KEYLABELS,
  },
  kendhang: {
    label: 'Kendhang', pill: 'Kendhang', group: 'drums', percussion: true,
    role: 'three strokes: dah, tong, tak — the groove between the beats',
    voice: 'saron', baseOctave: 0, layout: 'pads',
    keys: [
      { stroke: 'dah',  label: 'DAH',  degree: 0, octave: -1 },
      { stroke: 'tong', label: 'TONG', degree: 0, octave: 0  },
      { stroke: 'tak',  label: 'TAK',  degree: 0, octave: 1  },
    ],
    keyCodes: ['KeyA','KeyS','KeyD'],
    keyLabels: ['A','S','D'],
  },
};

/* ---- laras application: the double gamelan swaps bronze ----
   Rebuilds every chair's keys for the piece's laras (mutating in
   place so every consumer — canvas, resolveKey, keycaps, strikes —
   sees the change), reseats the current instrument, and re-renders. */
function applyLaras() {
  const L = currentLaras();
  INSTRUMENTS.slenthem.keys = saronKeys(-2, L);
  INSTRUMENTS.demung.keys = saronKeys(-1, L);
  INSTRUMENTS.barung.keys = saronKeys(0, L);
  INSTRUMENTS.panerus.keys = saronKeys(1, L);
  INSTRUMENTS.bonang.keys = bonangKeys(L);
  INSTRUMENTS.bonang.keyCodes = L.size === 7 ? WIDE_KEYCODES.slice(0, 14) : ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyQ','KeyW','KeyE','KeyR','KeyT'];
  INSTRUMENTS.bonang.keyLabels = INSTRUMENTS.bonang.keyCodes.map(c => c.replace('Key', ''));
  INSTRUMENTS.gender.keys = genderKeys(L);
  INSTRUMENTS.genderPanerus.keys = genderKeys(L).map(k => ({ ...k, octave: k.octave + 1 }));
  INSTRUMENTS.gambang.keys = genderKeys(L);
  INSTRUMENTS.celempung.keys = genderKeys(L);
  if (typeof setInstrument === 'function') setInstrument(currentName);
  if (typeof updateHeader === 'function') updateHeader();
}

/* ---- current instrument (persisted) ---- */
let currentName = loadInstrumentName();
let TINES = INSTRUMENTS[currentName].keys;

function loadInstrumentName() {
  try {
    const v = localStorage.getItem(CONFIG.storageKey + '-instrument');
    return v && INSTRUMENTS[v] ? v : 'barung';
  } catch (e) { return 'barung'; }
}

function setInstrument(name) {
  if (!INSTRUMENTS[name]) return;
  currentName = name;
  TINES = INSTRUMENTS[name].keys;
  try { localStorage.setItem(CONFIG.storageKey + '-instrument', name); } catch (e) {}
  if (currentFidelity === 'sampler' && ctx) ensureSample(name);
  updateHeader();
  updatePickerPill();
  if (document.body.classList.contains('tuner-open')) buildTuner();
}

/* ------------------------------------------------------------
   THE FOUNDING — one anchor, one character, one seed, shared
   by every instrument. Physics eternal; tuning shuffles per seed.
   ------------------------------------------------------------ */

let founding = loadFounding();

function defaultFounding() {
  return { anchorHz: CONFIG.anchorHz, characterCents: 0, seed: 1 };
}

function loadFounding() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey + '-founding');
    return raw ? { ...defaultFounding(), ...JSON.parse(raw) } : defaultFounding();
  } catch (e) { return defaultFounding(); }
}

function saveFounding() {
  try { localStorage.setItem(CONFIG.storageKey + '-founding', JSON.stringify(founding)); }
  catch (e) { /* play on */ }
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// tone 6 (the anchor) never leans; leans repeat in every octave
function degreeLeanCents(degree) {
  // the anchor tone (the tumbuk) never leans — it is the reference itself.
  // Seeding by laras size gives the pélog side its own individual bronze:
  // a double gamelan is two sets, and no two sets lean alike.
  if (degree === anchorDegree() || founding.characterCents === 0) return 0;
  const rand = mulberry32(founding.seed * larasSize() + degree);
  return (rand() * 2 - 1) * founding.characterCents;
}

/* ---- per-instrument overrides: { instrumentName: { keyIndex: Hz } } ---- */
let overrides = loadOverrides();

function loadOverrides() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

function saveOverrides() {
  try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(overrides)); }
  catch (e) { /* play on */ }
}

function foundedFrequencyFor(name, i) {
  const t = INSTRUMENTS[name].keys[i];
  const cents = t.octave * 1200 + centsAboveAnchor(t.degree) + degreeLeanCents(t.degree);
  return founding.anchorHz * Math.pow(2, cents / 1200);
}

function frequencyForInst(name, i) {
  const o = overrides[name];
  return o && o[i] != null ? o[i] : foundedFrequencyFor(name, i);
}

function foundedFrequency(i) { return foundedFrequencyFor(currentName, i); }
function frequencyOf(i) { return frequencyForInst(currentName, i); }

function cipherOf(i) {
  const t = TINES[i];
  const tone = larasCycle()[t.degree];
  if (t.octave >= 0) return tone + '\u0307'.repeat(t.octave);
  return tone + '\u0323'.repeat(-t.octave);
}

const NAME_A = ['Venerable', 'Sleeping', 'Laughing', 'Patient', 'Burning', 'Drifting', 'Hidden', 'Golden', 'Slow', 'Wandering'];
const NAME_B = ['Rain', 'Thunder', 'Honey', 'Smoke', 'River', 'Ember', 'Moon', 'Iron', 'Sea', 'Bell'];
function setName() {
  if (founding.characterCents === 0 && founding.anchorHz === CONFIG.anchorHz) return 'The Ideal';
  const rand = mulberry32(founding.seed);
  return NAME_A[Math.floor(rand() * NAME_A.length)] + ' ' + NAME_B[Math.floor(rand() * NAME_B.length)];
}

/* ------------------------------------------------------------
   CANVAS — bars or kettles, per the instrument's layout
   ------------------------------------------------------------ */

const canvas = document.getElementById('c');
const g = canvas.getContext('2d');
let tineRects = [];
const activeStrikes = [];

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);

function envelopeAt(s, tNow) {
  const t = tNow - s.start;
  if (t < 0 || t > s.decay) return 0;
  return Math.exp(-4 * t / s.decay);
}

function glowFor(i, tNow) {
  let glow = 0;
  for (const s of activeStrikes) {
    if (s.key !== i || s.inst !== currentName) continue;
    const env = envelopeAt(s, tNow);
    if (env <= 0) continue;
    const wobble = 1 - s.depth * 0.5 *
                   (1 + Math.sin(2 * Math.PI * s.beatHz * (tNow - s.start)));
    glow = Math.max(glow, env * wobble);
  }
  return glow;
}

function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const tNow = performance.now() / 1000;
  g.clearRect(0, 0, w, h);

  const inst = INSTRUMENTS[currentName];
  tineRects = [];

  if (inst.layout === 'kettles') drawKettles(w, h, tNow, inst);
  else if (inst.layout === 'pads') drawPads(w, h, tNow, inst);
  else drawBars(w, h, tNow, inst);

  requestAnimationFrame(draw);
}

/* ---- bars: the saron family and the gendèr ---- */
// the instrument yields to the strip: measure what's actually above it.
// Reading live geometry means any screen size, any strip height (2 tracks
// or 5), any mid-transition frame — the tines always fit beneath.
function stageTopInset(h) {
  const vis = document.body.classList.contains('compose-open')
           || document.body.classList.contains('pattern-playing');
  if (!vis) return h * 0.10;
  const strip = document.getElementById('patternStrip');
  if (!strip) return h * 0.10;
  const cr = canvas.getBoundingClientRect();
  const sr = strip.getBoundingClientRect();
  return Math.min(h * 0.62, Math.max(h * 0.10, sr.bottom - cr.top + 14));
}

function drawBars(w, h, tNow, inst) {
  const n = TINES.length;
  const voice = VOICES[inst.voice];
  const restSlot = (typeof composeActive === 'function' && composeActive()) ? 1 : 0;
  const slots = n + restSlot;

  const pad   = Math.max(14, w * 0.04);
  const gap   = Math.max(7,  w * 0.014);
  const tineW = (w - pad * 2 - gap * (slots - 1)) / slots;
  const r     = tineW / 2;

  const labelStrip = Math.max(56, h * 0.11);
  const baseY = h - labelStrip;
  const maxLen = baseY - stageTopInset(h);

  // per-instrument ruler: this instrument's deepest FOUNDED pitch
  const rulerHz = Math.min(...TINES.map((_, i) => foundedFrequency(i)));

  for (let i = 0; i < n; i++) {
    const x = pad + i * (tineW + gap);
    const tineH = maxLen * Math.sqrt(rulerHz / frequencyOf(i));
    const y = baseY - tineH;
    const glow = glowFor(i, tNow);

    const grad = g.createLinearGradient(x, y, x, baseY);
    grad.addColorStop(0, glow > 0.02 ? mix(voice.tint[0], '#ecc887', glow) : voice.tint[0]);
    grad.addColorStop(1, voice.tint[1]);
    g.fillStyle = grad;
    roundRect(x, y, tineW, tineH, r);
    g.fill();

    g.fillStyle = glow > 0.02
      ? `rgba(236,200,135,${0.35 + glow * 0.5})`
      : 'rgba(236,200,135,0.22)';
    roundRect(x + tineW * 0.18, y + tineW * 0.28, tineW * 0.64, Math.max(2, tineW * 0.1), 2);
    g.fill();

    if (glow > 0.02) {
      g.save();
      g.globalAlpha = glow * 0.45;
      g.shadowColor = '#ecc887';
      g.shadowBlur = 30 * glow + 8;
      roundRect(x, y, tineW, tineH, r);
      g.fillStyle = 'rgba(236,200,135,0.22)';
      g.fill();
      g.restore();
    }

    const cx = x + tineW / 2;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${clamp(13, tineW * 0.5, 26)}px ui-monospace, Menlo, monospace`;
    g.fillStyle = glow > 0.05
      ? mix('#2a2013', '#fff7e4', Math.min(1, glow * 1.4))
      : 'rgba(20,15,8,0.78)';
    g.fillText(cipherOf(i), cx, baseY - Math.max(tineW * 0.95, 24));

    drawKeyLabel(i, cx, baseY, labelStrip, tineW, glow, inst);

    tineRects.push({ x: x - gap / 2, y: y - 20, w: tineW + gap, h: tineH + labelStrip + 20, key: i, kind: 'bar', barY: y, barH: tineH });
  }

  if (restSlot) drawRestBar(pad + n * (tineW + gap), baseY, tineW, maxLen);
}

// the silence, as an instrument: only exists while composing
function drawRestBar(x, baseY, tineW, maxLen) {
  const bw = tineW * 0.55;
  const bh = maxLen * 0.3;
  const bx = x + (tineW - bw) / 2;
  const by = baseY - bh;
  g.fillStyle = '#1d1610';
  roundRect(bx, by, bw, bh, bw / 2);
  g.fill();
  g.strokeStyle = 'rgba(236,200,135,0.2)';
  g.lineWidth = 1;
  roundRect(bx + 0.5, by + 0.5, bw - 1, bh - 1, bw / 2);
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(236,200,135,0.6)';
  g.font = `700 ${Math.max(16, bw * 0.6)}px ui-monospace, Menlo, monospace`;
  g.fillText('·', bx + bw / 2, by + bh / 2);
  tineRects.push({ x: bx - 6, y: by - 10, w: bw + 12, h: bh + 60, key: 'rest', kind: 'rest' });
}

/* ---- kettles: the bonang's two rows of five ---- */
function drawKettles(w, h, tNow, inst) {
  const voice = VOICES[inst.voice];
  const cols = Math.ceil(inst.keys.length / 2);
  const inset = stageTopInset(h);
  const avail = h - inset;
  const pad = Math.max(18, w * 0.05);
  const gap = Math.max(10, w * 0.02);
  const cell = Math.min(
    (w - pad * 2 - gap * (cols - 1)) / cols,
    (avail * 0.72) / 2 - gap
  );

  const gridW = cols * cell + (cols - 1) * gap;
  const x0 = (w - gridW) / 2;
  const rowGap = gap * 1.6;
  const gridH = cell * 2 + rowGap;
  const y0 = inset + (avail - gridH) / 2 + avail * 0.02;

  // kettle size loosely tracks pitch (not bar physics — different bronze)
  const rulerHz = Math.min(...TINES.map((_, i) => foundedFrequency(i)));

  for (let i = 0; i < TINES.length; i++) {
    const t = TINES[i];
    const col = t.degree;
    const row = t.row;                        // 0 = low (bottom), 1 = high (top)
    const cxCell = x0 + col * (cell + gap) + cell / 2;
    const cyCell = y0 + (row === 0 ? cell + rowGap : 0) + cell / 2;

    const dia = cell * (0.72 + 0.28 * Math.pow(rulerHz / frequencyOf(i), 0.25));
    const rad = dia / 2;
    const glow = glowFor(i, tNow);

    // kettle body: one flat bronze disc
    g.fillStyle = glow > 0.02 ? mix(voice.tint[0], '#ecc887', glow) : voice.tint[0];
    g.beginPath();
    g.arc(cxCell, cyCell, rad, 0, Math.PI * 2);
    g.fill();

    // hairline rim
    g.strokeStyle = glow > 0.02
      ? `rgba(236,200,135,${0.3 + glow * 0.5})`
      : 'rgba(236,200,135,0.18)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cxCell, cyCell, rad - 0.5, 0, Math.PI * 2);
    g.stroke();

    // the boss (the struck knob): flat, darker
    g.fillStyle = glow > 0.02 ? mix('#5c4a2e', '#fff2cf', glow) : '#5c4a2e';
    g.beginPath();
    g.arc(cxCell, cyCell, rad * 0.26, 0, Math.PI * 2);
    g.fill();

    if (glow > 0.02) {
      g.save();
      g.globalAlpha = glow * 0.5;
      g.shadowColor = '#ecc887';
      g.shadowBlur = 34 * glow + 8;
      g.beginPath();
      g.arc(cxCell, cyCell, rad, 0, Math.PI * 2);
      g.fillStyle = 'rgba(236,200,135,0.2)';
      g.fill();
      g.restore();
    }

    // cipher above the boss
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${clamp(13, rad * 0.5, 24)}px ui-monospace, Menlo, monospace`;
    g.fillStyle = glow > 0.05
      ? mix('#2a2013', '#fff7e4', Math.min(1, glow * 1.4))
      : 'rgba(20,15,8,0.8)';
    g.fillText(cipherOf(i), cxCell, cyCell - rad * 0.55);

    // keycap + Hz beneath the kettle
    const below = cyCell + rad;
    if (showKeycaps) {
      const capS = clamp(16, rad * 0.42, 24);
      g.strokeStyle = glow > 0.05 ? 'rgba(236,200,135,0.8)' : 'rgba(236,200,135,0.22)';
      g.lineWidth = 1;
      roundRect(cxCell - capS / 2, below + 6, capS, capS, 5);
      g.stroke();
      g.fillStyle = glow > 0.05 ? '#ecc887' : '#7d6e52';
      g.font = `600 ${capS * 0.52}px ui-monospace, Menlo, monospace`;
      g.fillText(inst.keyLabels[i], cxCell, below + 6 + capS / 2 + 0.5);
    } else {
      g.fillStyle = 'rgba(125,110,82,0.65)';
      g.font = `400 ${clamp(9, rad * 0.2, 11)}px ui-monospace, Menlo, monospace`;
      g.fillText(frequencyOf(i).toFixed(0), cxCell, below + 12);
    }

    tineRects.push({ x: cxCell - cell / 2, y: cyCell - cell / 2, w: cell, h: cell, key: i, kind: 'kettle', cx: cxCell, cy: cyCell, rad });
  }

  if (typeof composeActive === 'function' && composeActive()) {
    drawRestBar(w - pad - Math.max(20, w * 0.03), h * 0.62, Math.max(20, w * 0.03), h * 0.4);
  }
}

/* ---- pads: the kendhang's three strokes ---- */
function drawPads(w, h, tNow, inst) {
  const n = inst.keys.length;
  const inset = stageTopInset(h);
  const avail = h - inset;
  const gap = Math.max(14, w * 0.03);
  const dia = Math.min((w - gap * (n + 1)) / n, avail * 0.5);
  const rad = dia / 2;
  const totalW = n * dia + (n - 1) * gap;
  const x0 = (w - totalW) / 2;
  const cy = inset + avail * 0.45;

  for (let i = 0; i < n; i++) {
    const cx = x0 + i * (dia + gap) + rad;
    const glow = glowFor(i, tNow);

    // the skin
    g.fillStyle = glow > 0.02 ? mix('#6e5335', '#e8c98f', glow) : '#6e5335';
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
    g.strokeStyle = glow > 0.02
      ? `rgba(236,200,135,${0.3 + glow * 0.5})` : 'rgba(236,200,135,0.18)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, rad - 0.5, 0, Math.PI * 2); g.stroke();
    // lacing ring
    g.strokeStyle = 'rgba(20,15,8,0.5)';
    g.beginPath(); g.arc(cx, cy, rad * 0.82, 0, Math.PI * 2); g.stroke();

    if (glow > 0.02) {
      g.save();
      g.globalAlpha = glow * 0.45;
      g.shadowColor = '#ecc887'; g.shadowBlur = 30 * glow + 8;
      g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fillStyle = 'rgba(236,200,135,0.2)'; g.fill();
      g.restore();
    }

    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${clamp(14, rad * 0.32, 24)}px ui-monospace, Menlo, monospace`;
    g.fillStyle = glow > 0.05
      ? mix('#2a2013', '#fff7e4', Math.min(1, glow * 1.4)) : 'rgba(20,15,8,0.8)';
    g.fillText(inst.keys[i].label, cx, cy);

    if (showKeycaps) {
      const capS = clamp(18, rad * 0.34, 26);
      const capY = cy + rad + 12;
      g.strokeStyle = glow > 0.05 ? 'rgba(236,200,135,0.8)' : 'rgba(236,200,135,0.22)';
      roundRect(cx - capS / 2, capY, capS, capS, 5); g.stroke();
      g.fillStyle = glow > 0.05 ? '#ecc887' : '#7d6e52';
      g.font = `600 ${capS * 0.52}px ui-monospace, Menlo, monospace`;
      g.fillText(inst.keyLabels[i], cx, capY + capS / 2 + 0.5);
    }

    tineRects.push({ x: cx - rad, y: cy - rad, w: dia, h: dia, key: i, kind: 'kettle', cx, cy, rad });
  }

  if (typeof composeActive === 'function' && composeActive()) {
    drawRestBar(w - gap - Math.max(20, w * 0.03), cy + rad, Math.max(20, w * 0.03), rad * 1.2);
  }
}

function drawKeyLabel(i, cx, baseY, labelStrip, tineW, glow, inst) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (showKeycaps && i < inst.keyLabels.length) {
    const capS = clamp(16, tineW * 0.52, 26);
    const capY = baseY + labelStrip * 0.14;
    g.strokeStyle = glow > 0.05 ? 'rgba(236,200,135,0.8)' : 'rgba(236,200,135,0.22)';
    g.lineWidth = 1;
    roundRect(cx - capS / 2, capY, capS, capS, 5);
    g.stroke();
    g.fillStyle = glow > 0.05 ? '#ecc887' : '#7d6e52';
    g.font = `600 ${capS * 0.52}px ui-monospace, Menlo, monospace`;
    g.fillText(inst.keyLabels[i], cx, capY + capS / 2 + 0.5);

    g.fillStyle = 'rgba(125,110,82,0.6)';
    g.font = `400 ${clamp(8, tineW * 0.16, 10)}px ui-monospace, Menlo, monospace`;
    g.fillText(frequencyOf(i).toFixed(0), cx, capY + capS + labelStrip * 0.18);
  } else {
    g.fillStyle = 'rgba(125,110,82,0.65)';
    g.font = `400 ${clamp(9, tineW * 0.18, 11)}px ui-monospace, Menlo, monospace`;
    g.fillText(frequencyOf(i).toFixed(0), cx, baseY + labelStrip * 0.42);
  }
}

function clamp(lo, v, hi) { return Math.min(hi, Math.max(lo, v)); }

function roundRect(x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const c = [16, 8, 0].map(sh => {
    const va = (a >> sh) & 255, vb = (b >> sh) & 255;
    return Math.round(va + (vb - va) * Math.min(1, t));
  });
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/* ------------------------------------------------------------
   INPUT — multitouch glissando + per-instrument keyboard
   ------------------------------------------------------------ */

const pointerLastKey = new Map();

// where you strike matters: bars hit near the free end ring harder,
// kettles hit on the boss ring harder than the rim
function hitAtPoint(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const px = clientX - r.left, py = clientY - r.top;
  for (const t of tineRects) {
    if (px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h) {
      let vel = 0.9;
      if (t.kind === 'bar' && t.barH > 0) {
        const rel = Math.min(1, Math.max(0, (py - t.barY) / t.barH));
        vel = 1.0 - 0.45 * rel;               // free end (top) = hardest
      } else if (t.kind === 'kettle') {
        const d = Math.hypot(px - t.cx, py - t.cy) / t.rad;
        vel = 1.0 - 0.4 * Math.min(1, d);     // the boss = hardest
      }
      return { key: t.key, vel };
    }
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const hit = hitAtPoint(e.clientX, e.clientY);
  if (hit && hit.key === 'rest') {
    patternRecordRest();
    pointerLastKey.set(e.pointerId, null);
    return;
  }
  pointerLastKey.set(e.pointerId, hit ? hit.key : null);
  if (hit) {
    strike(hit.key, hit.vel, currentName, stageDetune(hit.key));
    if (typeof patternRecordKey === 'function') patternRecordKey(hit.key);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointerLastKey.has(e.pointerId)) return;
  const hit = hitAtPoint(e.clientX, e.clientY);
  const k = hit && hit.key !== 'rest' ? hit.key : null;
  if (k !== null && k !== pointerLastKey.get(e.pointerId)) strike(k, hit.vel * 0.9, currentName, stageDetune(k));
  pointerLastKey.set(e.pointerId, k);
});

['pointerup', 'pointercancel'].forEach(evt =>
  canvas.addEventListener(evt, (e) => pointerLastKey.delete(e.pointerId))
);

const heldKeys = new Set();

const kbdMedia = window.matchMedia('(hover:hover) and (pointer:fine)');
let showKeycaps = kbdMedia.matches;
if (kbdMedia.addEventListener) kbdMedia.addEventListener('change', e => { showKeycaps = e.matches; });

window.addEventListener('keydown', (e) => {
  const el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;

  if (typeof composeActive === 'function' && composeActive()) {
    if (e.code === 'Space')     { e.preventDefault(); patternRecordRest(); return; }
    if (e.code === 'Backspace') { e.preventDefault(); patternDeleteBack(); return; }
    if (e.code === 'Enter')     { e.preventDefault(); patternTogglePlay(); return; }
  }

  const inst = INSTRUMENTS[currentName];
  const idx = inst.keyCodes.indexOf(e.code);
  if (idx === -1 || heldKeys.has(e.code)) return;
  heldKeys.add(e.code);
  strike(idx, 0.9, currentName, stageDetune(idx));
  if (typeof patternRecordKey === 'function') patternRecordKey(idx);
});
window.addEventListener('keyup', (e) => heldKeys.delete(e.code));

/* ------------------------------------------------------------
   INSTRUMENT PICKER
   ------------------------------------------------------------ */

function updatePickerPill() {
  const el = document.getElementById('openPicker');
  if (el) el.textContent = 'Forge';
}

// what detune the STAGE plays for key i: the armed track's frozen
// bronze while composing; the ideal showroom while browsing the
// catalogue (or when no bronze is seated)
function stageDetune(i) {
  if (document.body.classList.contains('picker-open')) return 0;   // showroom
  if (typeof composeMode === 'undefined' || !composeMode) return 0;
  if (typeof activeTrack !== 'function' || typeof instanceForTrack !== 'function') return 0;
  const t = activeTrack();
  if (!t || t.inst !== currentName) return 0;
  const bronze = instanceForTrack(t);
  return bronze ? instanceDetuneCents(bronze, i) : 0;
}

function buildEraRow() {
  const row = document.getElementById('eraRow');
  row.innerHTML = '';
  for (const f of FIDELITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'era-btn' + (f.id === currentFidelity ? ' active' : '');
    btn.textContent = f.label;
    btn.title = f.blurb;
    btn.addEventListener('click', () => {
      setFidelity(f.id);
      buildEraRow();
      updateHeader();
      [0, 2, 4].forEach((k, idx) => setTimeout(() => strike(k), idx * 120));
    });
    row.appendChild(btn);
  }
  buildChipRow();
}

function buildChipRow() {
  const row = document.getElementById('chipRow');
  row.innerHTML = '';
  const mode = currentFidelity === 'sampler' ? 'sampler'
             : currentFidelity === 'chip'    ? 'chip' : null;
  row.style.display = mode ? 'flex' : 'none';
  if (!mode) return;

  const presets = mode === 'sampler' ? CHIP_PRESETS : FM_PRESETS;
  const activeId = mode === 'sampler' ? currentChip : currentFmChip;
  const select = mode === 'sampler' ? setChip : setFmChip;

  for (const c of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'era-btn chip-btn' + (c.id === activeId ? ' active' : '');
    btn.innerHTML = `${c.label}<span class="chip-year">${c.year}</span>`;
    btn.title = c.blurb;
    btn.addEventListener('click', () => {
      select(c.id);
      buildChipRow();
      updateHeader();
      [0, 2, 4].forEach((k, idx) => setTimeout(() => strike(k), idx * 120));
    });
    row.appendChild(btn);
  }
}

function buildPicker() {
  const list = document.getElementById('pickerList');
  list.innerHTML = '';
  for (const [gid, group] of Object.entries(GROUPS)) {
    const head = document.createElement('div');
    head.className = 'picker-group';
    head.innerHTML = `<span class="pg-label">${group.label}</span><span class="pg-note">${group.note}</span>`;
    list.appendChild(head);
    for (const [name, inst] of Object.entries(INSTRUMENTS)) {
      if (inst.group !== gid) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'picker-row' + (name === currentName ? ' active' : '');
      btn.innerHTML = `<span class="p-name">${inst.label}</span><span class="p-role">${inst.role}</span>`;

      // browsing: the showroom — hear the ideal, sheet stays open
      btn.addEventListener('click', () => {
        setInstrument(name);
        buildPicker();
        [0, 1, 2].forEach((k, idx) => setTimeout(() => strike(k), idx * 100));
      });

      const act = document.createElement('span');
      act.className = 'p-forge';
      if (inst.percussion) {
        act.textContent = 'seat';
        act.title = 'seat the kendhang on the armed track — the drum is not tuned; it leads';
        act.addEventListener('click', (e) => {
          e.stopPropagation();
          const t = (typeof activeTrack === 'function') ? activeTrack() : null;
          if (!t) return;
          t.inst = name;
          t.instance = null;
          saveState();
          setInstrument(name);
          if (typeof renderTrackBar === 'function') renderTrackBar();
          if (typeof renderStrip === 'function') renderStrip();
          document.body.classList.remove('picker-open');
          if (typeof showInfo === 'function') showInfo('the drum is seated',
            'The kendhang takes track ' + (state.tracks.indexOf(t) + 1) + '. No forging needed: the kendhang is not tuned \u2014 it leads.');
        });
      } else {
        act.textContent = '+';
        act.title = 'forge one now (default tolerance) \u2014 and seat it if the armed track has no bronze';
        act.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof forgeInstrument !== 'function') return;
          const forged = forgeInstrument(name, currentLarasId(), FORGE.defaultTolHz);
          if (!forged) return;
          const t = (typeof activeTrack === 'function') ? activeTrack() : null;
          const canSeat = t && !INSTRUMENTS[t.inst].percussion
            && typeof trackHasBronze === 'function' && !trackHasBronze(t);
          if (canSeat) {
            t.inst = name;
            t.instance = forged.id;
            saveState();
            setInstrument(name);
            if (typeof renderTrackBar === 'function') renderTrackBar();
            if (typeof renderStrip === 'function') renderStrip();
            document.body.classList.remove('picker-open');
            if (typeof showInfo === 'function') showInfo('forged & seated: ' + forged.name,
              'A new ' + inst.label.toLowerCase() + ' \u2014 ' + forged.name + ' \u2014 forged at the house tolerance and seated on track ' + (state.tracks.indexOf(t) + 1) + '. Its metal is frozen from today\u2019s founding; find it in Bronze to re-file, rename, or share it.');
          } else {
            if (typeof showInfo === 'function') showInfo('forged: ' + forged.name,
              'A new ' + inst.label.toLowerCase() + ' \u2014 ' + forged.name + ' \u2014 waits in Bronze. Seat it on any matching track from there.');
          }
        });
      }
      btn.appendChild(act);
      list.appendChild(btn);
    }
  }
}

document.getElementById('openCompose').addEventListener('click', () => {
  setComposeMode(!composeActive());
});

document.getElementById('openPicker').addEventListener('click', () => {
  buildPicker();
  document.body.classList.toggle('picker-open');
  document.body.classList.remove('tuner-open');
});
document.getElementById('closePicker').addEventListener('click', () => {
  document.body.classList.remove('picker-open');
});

/* ------------------------------------------------------------
   TUNER — founding controls + per-key Hz for the current chair
   ------------------------------------------------------------ */

const tunerRows = document.getElementById('tunerRows');

function buildFoundingControls() {
  const anchorIn = document.getElementById('anchorIn');
  anchorIn.value = founding.anchorHz.toFixed(1).replace(/\.0$/, '');
  anchorIn.onchange = () => {
    const v = parseFloat(anchorIn.value);
    if (Number.isFinite(v) && v >= 55 && v <= 1760) {
      founding.anchorHz = v;
      saveFounding(); refreshAll(); strike(0);
    } else anchorIn.value = founding.anchorHz;
  };

  const charIn = document.getElementById('charIn');
  const charVal = document.getElementById('charVal');
  charIn.value = founding.characterCents;
  charVal.textContent = founding.characterCents + '\u00a2';
  charIn.oninput = () => {
    founding.characterCents = parseInt(charIn.value, 10);
    charVal.textContent = founding.characterCents + '\u00a2';
    saveFounding(); refreshAll();
  };
  charIn.onchange = () => { strike(2); };

  document.getElementById('reforge').onclick = () => {
    founding.seed = (Math.random() * 1e9) | 0;
    if (founding.characterCents === 0) {
      founding.characterCents = 8;
      charIn.value = 8; charVal.textContent = '8\u00a2';
    }
    saveFounding(); refreshAll();
    [0, 1, 2, 3, 4].forEach((k, idx) => setTimeout(() => strike(k), idx * 110));
  };
}

function refreshAll() {
  updateHeader();
  buildTunerRows();
  if (currentFidelity === 'sampler' && ctx) ensureSample(currentName);
}

function buildTuner() {
  buildFoundingControls();
  buildTunerRows();
}

function buildTunerRows() {
  tunerRows.innerHTML = '';
  if (INSTRUMENTS[currentName].percussion) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 3;
    td.textContent = 'the kendhang is not tuned — it leads';
    td.style.color = 'var(--dim)';
    tr.appendChild(td);
    tunerRows.appendChild(tr);
    return;
  }
  for (let i = 0; i < TINES.length; i++) {
    const tr = document.createElement('tr');

    const tdC = document.createElement('td');
    tdC.className = 'cipher';
    tdC.textContent = cipherOf(i);

    const tdIn = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'number';
    input.step = '0.01';
    input.min = '20';
    input.value = frequencyOf(i).toFixed(2);
    input.addEventListener('change', () => {
      const v = parseFloat(input.value);
      if (Number.isFinite(v) && v >= 20) {
        if (!overrides[currentName]) overrides[currentName] = {};
        overrides[currentName][i] = v;
        saveOverrides();
        strike(i);
      } else {
        input.value = frequencyOf(i).toFixed(2);
      }
    });
    tdIn.appendChild(input);

    const tdU = document.createElement('td');
    tdU.className = 'unit';
    tdU.textContent = 'Hz';

    tr.append(tdC, tdIn, tdU);
    tunerRows.appendChild(tr);
  }
}

document.getElementById('openTuner').addEventListener('click', () => {
  buildEraRow();
  buildTuner();
  document.body.classList.toggle('tuner-open');
  document.body.classList.remove('picker-open');
});
document.getElementById('closeTuner').addEventListener('click', () => {
  document.body.classList.remove('tuner-open');
});
document.getElementById('openShed').addEventListener('click', () => {
  if (typeof renderShed === 'function') renderShed();
  document.body.classList.toggle('shed-open');
  document.body.classList.remove('tuner-open');
  document.body.classList.remove('picker-open');
});
document.getElementById('closeShed').addEventListener('click', () => {
  document.body.classList.remove('shed-open');
});
document.getElementById('scrim').addEventListener('click', () => {
  document.body.classList.remove('tuner-open');
  document.body.classList.remove('picker-open');
  document.body.classList.remove('shed-open');
});
document.getElementById('larasSlendro').addEventListener('click', () => setLaras('slendro'));
document.getElementById('larasPelog').addEventListener('click', () => setLaras('pelog'));

document.getElementById('resetTuning').addEventListener('click', () => {
  delete overrides[currentName];
  saveOverrides();
  buildTunerRows();
});

/* ------------------------------------------------------------
   HEADER
   ------------------------------------------------------------ */

function updateHeader() {
  const nameEl = document.getElementById('setName');
  const larasEl = document.getElementById('larasLine');
  if (nameEl) nameEl.textContent = '\u00b7 ' + setName();
  if (larasEl) {
    const ch = founding.characterCents;
    const L = currentLaras();
    larasEl.textContent =
      `${INSTRUMENTS[currentName].pill.toLowerCase()} \u00b7 ${L.label} \u00b7 ${currentFidelity === 'sampler' ? 'sampler/' + currentChip : currentFidelity === 'chip' ? 'chip/' + currentFmChip : currentFidelity} \u00b7 anchor ${founding.anchorHz.toFixed(1).replace(/\.0$/, '')} Hz \u00b7 ${ch === 0 ? L.stepLabel : L.stepLabel + ' \u00b1' + ch + '\u00a2'}`;
    const bS = document.getElementById('larasSlendro');
    const bP = document.getElementById('larasPelog');
    if (bS) bS.classList.toggle('active', L.id === 'slendro');
    if (bP) bP.classList.toggle('active', L.id === 'pelog');
  }
}

/* ------------------------------------------------------------ */

updateHeader();
updatePickerPill();
resize();
requestAnimationFrame(draw);