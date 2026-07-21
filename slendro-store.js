/* ============================================================
   SLENDRO STORE — sequencer state, persistence, migrations.
   Definitions only at load; initStore() runs at boot, AFTER the
   instrument roster exists (fixes the fresh-visitor load-order
   crash where normalization touched INSTRUMENTS too early).
   ============================================================ */

let state = null;

function newTrack(inst, perBeat) {
  return {
    id: 't' + Math.random().toString(36).slice(2, 8),
    inst, perBeat,
    cells: new Array(PATTERN.beats * perBeat).fill('rest'),
    cursor: 0,
    mute: false, solo: false,
    tag: '',
  };
}


// solo wins: if anything is soloed, only soloed tracks sound

function anySolo() { return state.tracks.some(t => t.solo); }

function isAudible(t) { return anySolo() ? !!t.solo : !t.mute; }


function loadState() {
  try {
    const raw = localStorage.getItem(PATTERN.storageKey);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.tracks) && s.tracks.length) return s;
    }
    // migrate v3 (roles retire; the first track becomes the source)
    const v3 = localStorage.getItem('slendro-pattern-v3');
    if (v3) {
      const s3 = JSON.parse(v3);
      if (s3 && Array.isArray(s3.tracks) && s3.tracks.length) {
        s3.tracks.forEach(t => delete t.players);
        s3.source = s3.tracks[0].id;
        return s3;
      }
    }
    // migrate v2's two fixed layers
    const v2 = localStorage.getItem('slendro-pattern-v2');
    if (v2) {
      const s2 = JSON.parse(v2);
      if (s2 && s2.cells) {
        const tb = newTrack(s2.insts?.balungan || 'barung', 1);
        tb.cells = s2.cells.balungan || tb.cells;
        const te = newTrack(s2.insts?.elaboration || 'bonang', 2);
        te.cells = s2.cells.elaboration || te.cells;
        return {
          tracks: [tb, te], active: tb.id,
          tempo: s2.tempo || 75, gongs: s2.gongs !== false,
        };
      }
    }
  } catch (e) {}
  const t = newTrack('barung', 1);
  return { tracks: [t], active: t.id, tempo: 75, gongs: true, playFrom: 0, laras: 'slendro' };
}


const TRACK_TAGS = ['', 'melody', 'elaboration', 'filigree', 'strings', 'kendhangan'];

const TAG_SHORT = { '': '#', melody: '#mel', elaboration: '#elab', filigree: '#fil', strings: '#str', kendhangan: '#kdg' };

// family of each garap rule, from its old fixed slot: 1=elab 2=filigree 3=strings

const TAG_FAMILY = { elaboration: 1, filigree: 2, strings: 3 };

function sourceTrack() {
  return state.tracks.find(t => t.id === state.source) || state.tracks[0];
}


function saveState() {
  try { localStorage.setItem(PATTERN.storageKey, JSON.stringify(state)); } catch (e) {}
  appChanged();
}

/* ------------------------------------------------------------
   THE NOTIFY SPINE — change propagation, not state management.
   state and SHED stay the sole sources of truth; this is the one
   place that announces "truth changed" and refreshes every live
   view. Mutation sites just save; they never again choose which
   views to redraw — which is how stale-chip bugs are made.
   ------------------------------------------------------------ */
let notifying = false;
function appChanged() {
  if (notifying) return;          // saves during a refresh don't recurse
  notifying = true;
  try {
    if (typeof renderTrackBar === 'function') renderTrackBar();
    if (typeof renderStrip === 'function') renderStrip();
    if (typeof renderPresetBar === 'function') renderPresetBar();
    if (typeof updateTransport === 'function') updateTransport();
    if (typeof updateHeader === 'function') updateHeader();
    if (typeof renderShed === 'function'
      && document.body.classList.contains('shed-open')) renderShed();
  } finally {
    notifying = false;
  }
}


function activeTrack() { return state.tracks.find(t => t.id === state.active) || state.tracks[0]; }


/* ------------------------------------------------------------
   LARAS SWITCH — non-destructive reinterpretation: the piece
   keeps its geometry (degree indices) and re-reads it in the
   other tuning. The lossy direction (pélog → slendro) folds
   the two extra rungs upward and says how many it folded.
   ------------------------------------------------------------ */
function setLaras(id, opts = {}) {
  if (!LARAS_TABLES[id] || state.laras === id) return;
  if (typeof patternStop === 'function') patternStop();
  const from = LARAS_TABLES[state.laras], to = LARAS_TABLES[id];
  let folded = 0;
  for (const t of state.tracks) folded += larasFoldCells(t.cells, from, to);
  state.laras = id;
  saveState();
  if (typeof applyLaras === 'function') applyLaras();       // rebuild the bronze
  if (typeof rebuildStrip === 'function') rebuildStrip();
  if (typeof updateHeader === 'function') updateHeader();
  if (!opts.silent && typeof showInfo === 'function') {
    showInfo('laras → ' + to.label,
      id === 'pelog'
        ? 'The whole gamelan re-forged in pélog: seven unevenly spaced tones — small leaning steps against wide lurches. Your piece kept its exact shape; the scale re-colored every interval and the ciphers re-read (what was written 6 now reads 1). Tone 6 is the tumbuk — the one pitch both tunings share — so the anchor never moved.'
        : 'Back to sléndro: five even steps, no gravity.' +
          (folded > 0 ? ' ' + folded + ' tone' + (folded === 1 ? '' : 's') + ' from pélog’s two extra rungs folded up the ladder — the seven-room house read in five rooms.' : ''));
  }
}

function initStore() {
  state = loadState();
  normalizeState();
}

function normalizeState() {
if (!LARAS_TABLES[state.laras]) state.laras = 'slendro';
state.tempo = Math.min(PATTERN.tempoMax, Math.max(PATTERN.tempoMin, state.tempo || 75));

state.playFrom = Math.min(PATTERN.beats - 1, Math.max(0, state.playFrom || 0));
delete state.tuningAmt;   // the tuning dial retired into the forge (the shed)
for (const t of state.tracks) delete t.label;   // labels retired: the seated bronze's name is the context

// migrate the old on/off ensemble to the amount dial (natural by default)

if (state.ensembleAmt == null) state.ensembleAmt = state.ensemble === false ? 0 : 50;

state.ensembleAmt = Math.min(100, Math.max(0, state.ensembleAmt));
delete state.ensemble;

state.tracks.forEach(t => {
  t.cells = t.cells.map(c => c == null ? 'rest' : c);
  if (t.tag == null) t.tag = '';
});


if (!state.source || !state.tracks.some(t => t.id === state.source)) {
  const firstPitched = state.tracks.find(t => !(INSTRUMENTS[t.inst] && INSTRUMENTS[t.inst].percussion));
  state.source = (firstPitched || state.tracks[0]).id;
}
}

/* ------------------------------------------------------------
   CODES — the whole piece as a string: tracks, tempo, pin,
   founding, era and chip. Paste it back to restore. The same
   string becomes the URL fragment the day this is hosted.
   ------------------------------------------------------------ */
function serializeCode() {
  const seated = [];
  if (typeof instrumentById === 'function') {
    for (const t of state.tracks) {
      const inst = t.instance && instrumentById(t.instance);
      if (inst && !seated.some(x => x.id === inst.id)) seated.push(inst);
    }
  }
  const bundle = {
    v: 2,
    shed: seated,
    s: state,
    f: { a: founding.anchorHz, c: founding.characterCents, seed: founding.seed },
    era: (typeof currentFidelity !== 'undefined') ? currentFidelity : 'bronze',
    chip: (typeof currentChip !== 'undefined') ? currentChip : null,
    fm: (typeof currentFmChip !== 'undefined') ? currentFmChip : null,
    inst: (typeof currentName !== 'undefined') ? currentName : null,
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(bundle))));
}

function loadFromCode(code) {
  let bundle;
  try {
    bundle = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  } catch (e) { return 'That code did not parse — check it copied completely.'; }
  if (!bundle || (bundle.v !== 1 && bundle.v !== 2) || !bundle.s || !Array.isArray(bundle.s.tracks) || !bundle.s.tracks.length) {
    return 'That code is not a slendro piece.';
  }
  if (bundle.v === 2 && Array.isArray(bundle.shed) && typeof SHED !== 'undefined') {
    for (const inst of bundle.shed) {
      if (inst && Array.isArray(inst.hz) && !instrumentById(inst.id)) {
        delete inst.house;
        SHED.instruments.push(inst);
      }
    }
    shedSave();
  }
  if (typeof patternStop === 'function') patternStop();
  state = bundle.s;
  normalizeState();
  saveState();
  if (bundle.f) {
    founding.anchorHz = bundle.f.a || founding.anchorHz;
    founding.characterCents = bundle.f.c || 0;
    founding.seed = bundle.f.seed || 1;
    if (typeof saveFounding === 'function') saveFounding();
  }
  if (bundle.era && typeof setFidelity === 'function') setFidelity(bundle.era);
  if (bundle.chip && typeof setChip === 'function') setChip(bundle.chip);
  if (bundle.fm && typeof setFmChip === 'function') setFmChip(bundle.fm);
  if (bundle.inst && typeof setInstrument === 'function') setInstrument(bundle.inst);
  if (typeof refreshAll === 'function') refreshAll();
  if (typeof rebuildStrip === 'function') rebuildStrip();
  if (typeof updateHeader === 'function') updateHeader();
  return null;   // success
}