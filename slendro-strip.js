/* ============================================================
   SLENDRO STRIP — the sequencer UI: track chips, cells, gutters,
   scrub pin, preset shelf, teaching cards, transport, actions.
   ============================================================ */

let composeMode = false;

function composeActive() { return composeMode; }

/* ------------------------------------------------------------
   tracks: arm, add, remove, re-density
   ------------------------------------------------------------ */


function armTrack(id) {
  const t = state.tracks.find(t => t.id === id);
  if (!t) return;
  state.active = id;
  saveState();
  if (typeof setInstrument === 'function') setInstrument(t.inst);
  renderTrackBar();
  renderStrip();
}


// (patternOnInstrumentChange retired: the stage never writes to tracks.
//  Chairs change only by SEATING bronze — catalogue, shed, or drum seat.)


function addTrack() {
  if (state.tracks.length >= PATTERN.maxTracks) return;
  const t = newTrack(currentName, 1);
  state.tracks.push(t);
  state.active = t.id;
  saveState();
  rebuildStrip();
  if (typeof setInstrument === 'function') setInstrument(t.inst);
}


function removeTrack(id) {
  if (state.tracks.length <= 1) return;
  const idx = state.tracks.findIndex(t => t.id === id);
  if (idx < 0) return;
  state.tracks.splice(idx, 1);
  if (state.active === id) state.active = state.tracks[Math.max(0, idx - 1)].id;
  if (state.source === id) {
    const firstPitched = state.tracks.find(t => !(INSTRUMENTS[t.inst] && INSTRUMENTS[t.inst].percussion));
    state.source = (firstPitched || state.tracks[0]).id;
  }
  saveState();
  rebuildStrip();
  if (typeof setInstrument === 'function') setInstrument(activeTrack().inst);
}


// cycling density remaps existing cells by position (double: spread; halve: keep on-beats)

function cycleDensity(id) {
  const t = state.tracks.find(t => t.id === id);
  if (!t) return;
  const i = PATTERN.densities.indexOf(t.perBeat);
  const next = PATTERN.densities[(i + 1) % PATTERN.densities.length];
  const oldCells = t.cells;
  const oldPer = t.perBeat;
  t.perBeat = next;
  t.cells = new Array(PATTERN.beats * next).fill('rest');
  let dropped = 0;
  for (let k = 0; k < oldCells.length; k++) {
    if (oldCells[k] == null || oldCells[k] === 'rest') continue;
    const pos = k / oldPer;                    // position in beats
    const nk = Math.round(pos * next);
    if (nk < t.cells.length && Number.isInteger(pos * next)) t.cells[nk] = oldCells[k];
    else dropped++;
  }
  t.cursor = 0;
  saveState();
  rebuildStrip();
  if (dropped > 0) {
    showInfo('\u00d7' + oldPer + ' \u2192 \u00d7' + next,
      'Kept the notes that land on the new grid; let go ' + dropped + ' between-the-beats tone' +
      (dropped === 1 ? '' : 's') + '. Downshifting samples the line at the beats \u2014 the on-beats of a dense part ARE its balungan. If this was a derived track, one garap tap refills it.');
  }
}


/* ------------------------------------------------------------
   writing
   ------------------------------------------------------------ */


function noBronzeCard(t, larasId) {
  const chair = (INSTRUMENTS[t.inst].pill || t.inst).toLowerCase();
  const L = LARAS_TABLES[larasId || currentLarasId()].label;
  showInfo('this track has no bronze',
    'The seat is empty: no ' + chair + ' (' + L + ') is seated here, so the track cannot sound or take notation. Open Bronze (top of the stage) to forge one \u2014 or seat one you already own. The shed starts empty on purpose: every instrument in your gamelan is one you forged.');
}

function patternRecordKey(tineIndex) {
  if (!composeMode || play.on) return;
  const t = activeTrack();
  if (typeof trackHasBronze === 'function' && !trackHasBronze(t)) { noBronzeCard(t); return; }
  const key = INSTRUMENTS[t.inst].keys[tineIndex];
  t.cells[t.cursor] = key.stroke
    ? { stroke: key.stroke }
    : { degree: key.degree, oct: key.octave };
  advanceCursor(t);
}


function patternRecordRest() {
  if (!composeMode || play.on) return;
  const t = activeTrack();
  t.cells[t.cursor] = 'rest';
  advanceCursor(t);
}


function patternDeleteBack() {
  if (!composeMode || play.on) return;
  const t = activeTrack();
  t.cursor = (t.cursor - 1 + t.cells.length) % t.cells.length;
  t.cells[t.cursor] = 'rest';
  saveState();
  renderStrip();
}


function advanceCursor(t) {
  t.cursor = (t.cursor + 1) % t.cells.length;
  saveState();
  renderStrip();
}


function patternClear() {
  patternStop();
  const t = activeTrack();
  t.cells = new Array(PATTERN.beats * t.perBeat).fill('rest');
  t.cursor = 0;
  saveState();
  renderStrip();
}


function loadPreset(id) {
  const p = PRESETS.find(p => p.id === id);
  if (!p) return;
  patternStop();
  const want = p.laras || 'slendro';
  const t0 = activeTrack();
  if (typeof trackHasBronzeFor === 'function' && !trackHasBronzeFor(t0, want)) {
    const chair = (INSTRUMENTS[t0.inst].pill || t0.inst).toLowerCase();
    showInfo(p.label + ' needs ' + LARAS_TABLES[want].label + ' bronze',
      p.label + ' is a ' + LARAS_TABLES[want].label + ' piece, and this track has no ' + LARAS_TABLES[want].label + ' instrument seated. Open Bronze, forge a ' + chair + ' (' + LARAS_TABLES[want].label + '), seat it here, then load again. A double gamelan is two sets of bronze \u2014 each laras needs its own.');
    return;
  }
  if (state.laras !== want) setLaras(want, { silent: true });   // the piece re-tunes to its repertoire
  const t = activeTrack();
  t.perBeat = 1;
  t.cells = parseCipher(p.cipher);
  t.cursor = 0;
  state.active = t.id;
  saveState();
  rebuildStrip();
  if (typeof setInstrument === 'function') setInstrument(t.inst);
  showInfo(p.label + ' → ★', p.explain || p.blurb);
}


function deriveGarap(id) {
  const g = GARAP.find(g => g.id === id);
  if (!g) return;
  const t = activeTrack();
  if (!t || t.id === state.source) return;              // never overwrite the source
  if (typeof trackHasBronze === 'function' && !trackHasBronze(t)) { noBronzeCard(t); return; }
  const cells = g.gen(beatTones());
  patternStop();
  // garap is a technique; the chair stays whatever you seated there
  t.perBeat = g.perBeat;
  t.cells = cells;
  t.cursor = 0;
  saveState();
  rebuildStrip();
  showGarapInfo(g);
}


function showGarapInfo(g) {
  showInfo('ƒ ' + g.label + ' → track ' + (g.target + 1), g.explain || g.blurb);
}


function showInfo(titleText, bodyText) {
  const box = document.getElementById('garapInfo');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'gi-title';
  title.textContent = titleText;
  const body = document.createElement('div');
  body.className = 'gi-body';
  body.textContent = bodyText;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'gi-close';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss explanation');
  close.addEventListener('click', () => { box.hidden = true; });
  box.append(close, title, body);
}


function loadDrumPreset(id) {
  const p = DRUM_PRESETS.find(p => p.id === id);
  if (!p) return;
  const t = activeTrack();
  if (typeof trackHasBronze === 'function' && !trackHasBronze(t)) { noBronzeCard(t); return; }
  patternStop();
  t.perBeat = 2;
  t.cells = parsePercCipher(p.cipher, PATTERN.beats * 2);
  t.cursor = 0;
  saveState();
  rebuildStrip();
  showInfo(p.label, p.explain || p.blurb);
}


function duplicateTrack(id) {
  if (state.tracks.length >= PATTERN.maxTracks) return;
  const idx = state.tracks.findIndex(t => t.id === id);
  if (idx < 0) return;
  const t = state.tracks[idx];
  const copy = newTrack(t.inst, t.perBeat);
  copy.cells = t.cells.map(c => c && c !== 'rest' ? { ...c } : c);
  state.tracks.splice(idx + 1, 0, copy);
  state.active = copy.id;
  saveState();
  rebuildStrip();
}


function cellsEq(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    const xs = x == null ? 'rest' : x;                      // a void and a dot are both silence
    const ys = y == null ? 'rest' : y;
    if (xs === ys) continue;
    if (xs === 'rest' || ys === 'rest') return false;
    if (xs.stroke || ys.stroke) { if (xs.stroke !== ys.stroke) return false; continue; }
    if (xs.degree !== ys.degree || (xs.oct || 0) !== (ys.oct || 0)) return false;
  }
  return true;
}


function chipMeta(p) {
  if (p.cipher && !p.inst) {
    const table = LARAS_TABLES[p.laras || 'slendro'];
    const cells = parseCipher(p.cipher, PATTERN.beats, table);
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i] && cells[i] !== 'rest') {
        return '\u25ef' + cipherOfCell(cells[i], table) + (p.laras === 'pelog' ? ' p\u00e9log' : '');
      }
    }
    return '';
  }
  if (p.inst === 'kendhang') {
    const n = (p.cipher.match(/[bdt]/g) || []).length;
    return n <= 18 ? '\u2582' : n <= 26 ? '\u2584' : '\u2586';
  }
  let m = '';
  if (p.reads === 'seleh') m += '\u2229';
  if (p.reads === 'gong') m += '\u25ef';
  if (p.flows) m += '~';
  return m;
}


/* contextual: only the ARMED track's options show, and the chip whose
   output the track currently EQUALS is highlighted. The match is
   recomputed live, so editing the track — or the melody it derives
   from — honestly drops the highlight. */

/* the shelf, chosen by precedence:
   the ★ source always offers melodies (garap must not overwrite it);
   else a TAG chooses the shelf (menu only — it never limits what the
   track may become); else a drum chair offers kendhangan; else the
   whole garap toolbox. Highlights recompute live against the source. */

function renderPresetBar() {
  const bar = document.getElementById('presetBar');
  if (!bar) return;
  bar.innerHTML = '';
  const t = activeTrack();
  if (!t) return;

  const mkRow = (labelText) => {
    const row = document.createElement('div');
    row.className = 'preset-row';
    const lbl = document.createElement('span');
    lbl.className = 'preset-label';
    lbl.textContent = labelText;
    row.appendChild(lbl);
    bar.appendChild(row);
    return row;
  };

  const mkChip = (row, text, p, active, onClick, derive) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'preset-chip' + (derive ? ' derive-chip' : '') + (active ? ' active' : '');
    chip.textContent = text;
    const meta = chipMeta(p);
    if (meta) {
      const span = document.createElement('span');
      span.className = 'chip-meta';
      span.textContent = meta;
      chip.appendChild(span);
    }
    chip.title = p.blurb;
    chip.addEventListener('click', onClick);
    row.appendChild(chip);
  };

  const melodyRow = () => {
    const row = mkRow('melody presets:');
    for (const p of PRESETS) {
      const active = (p.laras || 'slendro') === state.laras
        && t.perBeat === 1 && cellsEq(t.cells, parseCipher(p.cipher));
      mkChip(row, p.label, p, active, () => loadPreset(p.id), false);
    }
  };
  const drumRow = () => {
    const row = mkRow('kendhangan:');
    for (const p of DRUM_PRESETS) {
      const active = t.perBeat === 2 && cellsEq(t.cells, parsePercCipher(p.cipher, PATTERN.beats * 2));
      mkChip(row, p.label, p, active, () => loadDrumPreset(p.id), false);
    }
  };
  const garapRows = (family) => {
    const b = beatTones();
    for (const per of [2, 4]) {
      const rules = GARAP.filter(g => g.perBeat === per && (family == null || g.target === family));
      if (!rules.length) continue;
      const row = mkRow('garap ×' + per + ' ƒ(★):');
      row.classList.add('garap-row');
      for (const g of rules) {
        const active = t.perBeat === g.perBeat && cellsEq(t.cells, g.gen(b));
        mkChip(row, 'ƒ ' + g.label, g, active, () => deriveGarap(g.id), true);
      }
    }
  };

  if (t.id === state.source) { melodyRow(); return; }
  if (t.tag === 'melody') { melodyRow(); return; }
  if (t.tag === 'kendhangan') { drumRow(); return; }
  if (TAG_FAMILY[t.tag] != null) { garapRows(TAG_FAMILY[t.tag]); return; }
  if (INSTRUMENTS[t.inst].percussion) { drumRow(); return; }
  garapRows(null);
}


let stripBuilt = false;


function makeCell(trackId, idx, perBeat) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell p' + perBeat;
  cell.dataset.track = trackId;
  cell.dataset.idx = idx;
  cell.addEventListener('click', () => {
    if (state.active !== trackId) { armTrack(trackId); return; }   // first tap arms
    if (!composeMode || play.on) return;
    activeTrack().cursor = idx;                                    // second tap positions
    renderStrip();
  });
  return cell;
}


function makeGutterButton(cls, text, title, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return b;
}


function buildStrip() {
  const host = document.getElementById('stripCells');
  host.innerHTML = '';
  // inner wrapper: max-content wide, auto margins — centered when it fits,
  // left-anchored and scrollable when it doesn't
  const inner = document.createElement('div');
  inner.id = 'stripInner';
  host.appendChild(inner);
  const gatraCount = PATTERN.beats / PATTERN.gatra;

  // scrub row: a draggable pin choosing where playback begins
  const scrubRow = document.createElement('div');
  scrubRow.className = 't-row scrub-row';
  const scrubSpacer = document.createElement('div');
  scrubSpacer.className = 't-gutter spacer';
  scrubRow.appendChild(scrubSpacer);
  for (let g = 0; g < gatraCount; g++) {
    const blk = document.createElement('div');
    blk.className = 'row-gatra pscrub' + (g % 2 === 1 ? ' kenongan-end' : '');
    for (let c = 0; c < PATTERN.gatra; c++) {
      const beat = g * PATTERN.gatra + c;
      const s = document.createElement('div');
      s.className = 'scrub-cell';
      s.dataset.beat = beat;
      blk.appendChild(s);
    }
    scrubRow.appendChild(blk);
  }
  const scrubTo = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    const cell = el && el.closest ? el.closest('.scrub-cell') : null;
    if (!cell) return;
    state.playFrom = parseInt(cell.dataset.beat, 10);
    saveState();
    if (play.on) {
      const len = loopTickLength();
      if (len > 0) play.tick = (state.playFrom * ticksPerBeat()) % len;
    }
    renderScrub();
  };
  scrubRow.addEventListener('pointerdown', (e) => {
    scrubRow.setPointerCapture(e.pointerId);
    scrubTo(e.clientX, e.clientY);
  });
  scrubRow.addEventListener('pointermove', (e) => {
    if (e.buttons !== 1) return;
    scrubTo(e.clientX, e.clientY);
  });
  inner.appendChild(scrubRow);

  // the pin and its plumb line: one moving marker for the whole gongan
  const pin = document.createElement('div');
  pin.id = 'scrubPin';
  pin.textContent = '\u25be';
  const line = document.createElement('div');
  line.id = 'scrubLine';
  inner.append(pin, line);

  // form ruler row: gutter spacer + the gongan's structure
  const formRow = document.createElement('div');
  formRow.className = 't-row form-row';
  const spacer = document.createElement('div');
  spacer.className = 't-gutter spacer';
  formRow.appendChild(spacer);
  for (let g = 0; g < gatraCount; g++) {
    const blk = document.createElement('div');
    blk.className = 'row-gatra pform' + (g % 2 === 1 ? ' kenongan-end' : '');
    for (let c = 0; c < PATTERN.gatra; c++) {
      const beat = g * PATTERN.gatra + c;
      const m = document.createElement('div');
      m.className = 'form-cell';
      m.dataset.beat = beat;
      if ((beat + 1) % PATTERN.gatra === 0) m.classList.add('seleh');
      if (PATTERN.kenongAt.includes(beat) && beat !== PATTERN.gongAt) m.textContent = '\u2229';
      if (PATTERN.kempulAt.includes(beat)) m.textContent = '\u222a';
      if (beat === PATTERN.gongAt) { m.textContent = '\u25ef'; m.classList.add('gongmark'); }
      blk.appendChild(m);
    }
    formRow.appendChild(blk);
  }
  inner.appendChild(formRow);

  // one row per track: sticky gutter [n | S | M] + the cells
  state.tracks.forEach((t, ti) => {
    const row = document.createElement('div');
    row.className = 't-row';
    row.dataset.track = t.id;

    const gut = document.createElement('div');
    gut.className = 't-gutter';
    gut.appendChild(makeGutterButton('g-num', String(ti + 1),
      'Track ' + (ti + 1) + ' \u2014 ' + INSTRUMENTS[t.inst].label + ' (tap to arm)',
      () => armTrack(t.id)));
    gut.appendChild(makeGutterButton('g-solo', 'S',
      'Solo track ' + (ti + 1),
      () => { t.solo = !t.solo; saveState(); renderStrip(); }));
    gut.appendChild(makeGutterButton('g-mute', 'M',
      'Mute track ' + (ti + 1),
      () => { t.mute = !t.mute; saveState(); renderStrip(); }));
    row.appendChild(gut);

    const n = PATTERN.gatra * t.perBeat;
    for (let g = 0; g < gatraCount; g++) {
      const blk = document.createElement('div');
      blk.className = 'row-gatra p' + t.perBeat + (g % 2 === 1 ? ' kenongan-end' : '');
      for (let c = 0; c < n; c++) {
        blk.appendChild(makeCell(t.id, g * n + c, t.perBeat));
      }
      row.appendChild(blk);
    }
    inner.appendChild(row);
  });

  ensureTransport();
  stripBuilt = true;
  renderTrackBar();
  renderPresetBar();
  renderStrip();
  updateTransport();
}


function rebuildStrip() {
  if (!stripBuilt) return;
  buildStrip();
}


let transportBound = false;

function ensureTransport() {
  if (transportBound) return;
  document.getElementById('patPlay').addEventListener('click', patternTogglePlay);
  const slider = document.getElementById('patTempoSlider');
  const num = document.getElementById('patTempoNum');
  const setTempo = (v) => {
    v = Math.round(v);
    if (!Number.isFinite(v)) return;
    state.tempo = Math.min(PATTERN.tempoMax, Math.max(PATTERN.tempoMin, v));
    saveState();
    updateTransport();
  };
  slider.min = PATTERN.tempoMin;
  slider.max = PATTERN.tempoMax;
  slider.addEventListener('input', () => setTempo(parseInt(slider.value, 10)));
  num.addEventListener('change', () => setTempo(parseFloat(num.value)));
  document.getElementById('patGongs').addEventListener('click', () => {
    state.gongs = !state.gongs;
    saveState();
    updateTransport();
  });
  const ensSlider = document.getElementById('patEnsSlider');
  ensSlider.addEventListener('input', () => {
    state.ensembleAmt = parseInt(ensSlider.value, 10);
    saveState();
    updateTransport();
  });
  ensSlider.addEventListener('change', () => {
    const a = state.ensembleAmt;
    const desc = a === 0
      ? 'The grid, exact: one player per row, every stroke sample-perfect. Useful for checking a derivation by ear.'
      : a <= 25
      ? 'A light human dust: strokes land a few milliseconds off, the doubled rows tighten into a subtle chorus. The machine, warmed.'
      : a <= 60
      ? 'A seated ensemble on an ordinary night: timing and velocity breathe, the slower rows carry a second player a few cents apart — unison that isn\u2019t quite unison, the sound of a section.'
      : a <= 85
      ? 'The third hour of the performance: looser, warmer, the doubles drifting wider. Still together — the form holds everyone.'
      : 'The rehearsal after the feast. Past realism, on purpose: the top of an expressive dial should be somewhere worth visiting. Timing is capped so the music loosens but never shuffles.';
    showInfo('Ensemble ' + a + '%', desc);
  });
  document.getElementById('patCode').addEventListener('click', () => {
    const box = document.getElementById('garapInfo');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'gi-title';
    title.textContent = 'piece code — save or load';
    const ta = document.createElement('textarea');
    ta.className = 'code-area';
    ta.value = serializeCode();
    ta.setAttribute('aria-label', 'Piece code');
    ta.addEventListener('focus', () => ta.select());
    const hint = document.createElement('div');
    hint.className = 'gi-body';
    hint.textContent = 'Copy this string to save the whole piece — tracks, tuning, era. Paste a saved one and press Load to restore it.';
    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'code-load';
    loadBtn.textContent = 'Load';
    loadBtn.addEventListener('click', () => {
      const err = loadFromCode(ta.value);
      if (err) { hint.textContent = err; return; }
      box.hidden = true;
      showInfo('Loaded', 'The piece is restored — tracks, tuning, era, the lot.');
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'gi-close';
    close.textContent = '\u00d7';
    close.setAttribute('aria-label', 'Dismiss');
    close.addEventListener('click', () => { box.hidden = true; });
    box.append(close, title, hint, ta, loadBtn);
  });
  document.getElementById('patClear').addEventListener('click', patternClear);
  transportBound = true;
}


/* ---- the track bar: which row is which instrument ---- */

function renderTrackBar() {
  const bar = document.getElementById('trackBar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const t of state.tracks) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'track-chip' + (t.id === state.active ? ' active' : '');
    const isSource = t.id === state.source;
    const armed = t.id === state.active;
    const perc = !!(INSTRUMENTS[t.inst] && INSTRUMENTS[t.inst].percussion);
    const unseated = typeof trackHasBronze === 'function' && !trackHasBronze(t);
    chip.classList.toggle('unseated', unseated);
    chip.innerHTML =
      `<span class="tc-star${isSource ? ' on' : ''}" title="${isSource ? 'the source — garap reads this track' : 'make this the source garap reads'}">${isSource ? '★' : '☆'}</span>` +
      (perc
        ? `<span class="tc-name" title="${INSTRUMENTS[t.inst].pill} — not tuned; it leads">${INSTRUMENTS[t.inst].pill}</span>`
        : `<span class="tc-seat-wrap"></span>`) +
      `<span class="tc-density" title="notes per beat — tap while armed to change">×${t.perBeat}</span>` +
      `<span class="tc-tag${t.tag ? ' on' : ''}" title="tag: chooses this track's preset shelf — tap while armed to cycle">${TAG_SHORT[t.tag] || '#'}</span>` +
      (unseated ? `<span class="tc-bronze" title="no bronze seated — tap to open the shed">⚒</span>` : '') +
      (armed && state.tracks.length < PATTERN.maxTracks
        ? `<span class="tc-dup" title="duplicate this track">⧉</span>` : '') +
      (armed && state.tracks.length > 1
        ? `<span class="tc-x" title="remove track">×</span>` : '');
    chip.addEventListener('click', (e) => {
      if (e.target.classList.contains('tc-star')) {
        if (INSTRUMENTS[t.inst].percussion) {
          showInfo('The drum cannot be the source',
            'Garap derives from tones, and the kendhang speaks in strokes. Star a pitched track instead.');
          return;
        }
        state.source = t.id;
        saveState();
        renderTrackBar();
        renderStrip();
        return;
      }
      if (e.target.classList.contains('tc-x')) { removeTrack(t.id); return; }
      if (e.target.classList.contains('tc-dup')) { duplicateTrack(t.id); return; }
      if (t.id !== state.active) { armTrack(t.id); return; }
      if (e.target.classList.contains('tc-density')) { cycleDensity(t.id); return; }
      if (e.target.classList.contains('tc-bronze')) {
        if (typeof renderShed === 'function') renderShed();
        document.body.classList.add('shed-open');
        return;
      }
      if (e.target.classList.contains('tc-tag')) {
        const i = TRACK_TAGS.indexOf(t.tag || '');
        t.tag = TRACK_TAGS[(i + 1) % TRACK_TAGS.length];
        saveState();
        renderTrackBar();
        renderPresetBar();
        return;
      }
    });
    if (!perc) {
      const wrap = chip.querySelector('.tc-seat-wrap');
      const sel = document.createElement('select');
      sel.className = 'tc-seat' + (unseated ? ' empty' : '');
      sel.title = 'the seat: which of your bronze plays this track';
      const optEmpty = document.createElement('option');
      optEmpty.value = '';
      optEmpty.textContent = 'empty';
      sel.appendChild(optEmpty);
      const larasId = currentLarasId();
      for (const inst of SHED.instruments) {
        if (inst.laras !== larasId) continue;
        const o = document.createElement('option');
        o.value = inst.id;
        o.textContent = inst.name + ' \u00b7 ' + (INSTRUMENTS[inst.type].pill || inst.type).toLowerCase();
        sel.appendChild(o);
      }
      const optForge = document.createElement('option');
      optForge.value = '__forge';
      optForge.textContent = 'forge new\u2026';
      sel.appendChild(optForge);
      sel.value = (t.instance && instrumentById(t.instance)
        && instrumentById(t.instance).laras === larasId) ? t.instance : '';
      sel.addEventListener('click', (e) => e.stopPropagation());
      sel.addEventListener('change', (e) => {
        e.stopPropagation();
        if (sel.value === '__forge') {
          armTrack(t.id);
          if (typeof buildPicker === 'function') buildPicker();
          document.body.classList.add('picker-open');
          return;
        }
        if (sel.value === '') {
          t.instance = null;
        } else {
          const inst = instrumentById(sel.value);
          if (!inst) return;
          t.inst = inst.type;          // the chair follows the bronze
          t.instance = inst.id;
          if (t.id === state.active && typeof setInstrument === 'function') setInstrument(inst.type);
        }
        saveState();
      });
      wrap.appendChild(sel);
    }
    bar.appendChild(chip);
  }
  if (state.tracks.length < PATTERN.maxTracks) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'track-chip add';
    add.textContent = '+ track';
    add.title = 'Add a track using the current instrument';
    add.addEventListener('click', addTrack);
    bar.appendChild(add);
  }
}


// place the pin (and its plumb line) at a fractional beat position,

// measured against the live geometry so it survives any screen size

function positionPin(beatFloat) {
  const inner = document.getElementById('stripInner');
  const pin = document.getElementById('scrubPin');
  const line = document.getElementById('scrubLine');
  if (!inner || !pin || !line) return;
  const beat = Math.floor(beatFloat) % PATTERN.beats;
  const frac = beatFloat - Math.floor(beatFloat);
  const cell = inner.querySelector(`.scrub-cell[data-beat="${beat}"]`);
  if (!cell) return;
  const ir = inner.getBoundingClientRect();
  const cr = cell.getBoundingClientRect();
  const x = (cr.left - ir.left) + frac * cr.width;
  pin.style.left = x + 'px';
  line.style.left = x + 'px';
  const lineTop = (cr.bottom - ir.top);
  line.style.top = lineTop + 'px';
  line.style.height = (inner.scrollHeight - lineTop) + 'px';
}


function renderScrub() {
  if (!play.on) positionPin(state.playFrom);
}


window.addEventListener('resize', () => {
  if (stripBuilt) positionPin(play.on ? play.tick / ticksPerBeat() : state.playFrom);
});


function renderStrip() {
  if (!stripBuilt) return;
  renderScrub();
  renderPresetBar();
  document.querySelectorAll('#stripCells .t-row[data-track]').forEach(row => {
    const t = state.tracks.find(t => t.id === row.dataset.track);
    if (!t) return;
    row.classList.toggle('armed', t.id === state.active);
    row.classList.toggle('silent', !isAudible(t));
    row.classList.toggle('unseated', typeof trackHasBronze === 'function' && !trackHasBronze(t));
    const s = row.querySelector('.g-solo');
    const m = row.querySelector('.g-mute');
    if (s) { s.classList.toggle('on', !!t.solo); s.setAttribute('aria-pressed', String(!!t.solo)); }
    if (m) { m.classList.toggle('on', !!t.mute); m.setAttribute('aria-pressed', String(!!t.mute)); }
  });
  document.querySelectorAll('#stripCells .cell').forEach(el => {
    const t = state.tracks.find(t => t.id === el.dataset.track);
    if (!t) return;
    const idx = parseInt(el.dataset.idx, 10);
    const cell = t.cells[idx];
    const isRest = cell == null || cell === 'rest';
    el.classList.toggle('filled', !isRest);
    el.classList.toggle('rest', isRest);
    el.classList.toggle('cursor', composeMode && !play.on && t.id === state.active && idx === t.cursor);
    el.classList.toggle('dimmed', t.id !== state.active);
    el.textContent = isRest ? '\u00b7' : cipherOfCell(cell);
  });
}


function setPlayhead(tick) {
  const tpb = ticksPerBeat();
  if (tick >= 0) positionPin(tick / tpb);
  else positionPin(state.playFrom);
  document.querySelectorAll('#stripCells .cell').forEach(el => {
    const t = state.tracks.find(t => t.id === el.dataset.track);
    if (!t) return;
    const idx = parseInt(el.dataset.idx, 10);
    const scale = tpb / t.perBeat;
    el.classList.toggle('playing', tick >= 0 && tick % scale === 0 && idx === (tick / scale) % t.cells.length);
  });
  const beat = tick < 0 ? -1 : Math.floor(tick / tpb);
  document.querySelectorAll('#stripCells .form-cell').forEach(el => {
    el.classList.toggle('playing', parseInt(el.dataset.beat, 10) === beat);
  });
}


function flashPunct(beat) {
  const el = document.querySelector(`#stripCells .form-cell[data-beat="${beat}"]`);
  if (!el) return;
  el.classList.add('phit');
  setTimeout(() => el.classList.remove('phit'), 300);
}


function updateTransport() {
  const p = document.getElementById('patPlay');
  const slider = document.getElementById('patTempoSlider');
  const num = document.getElementById('patTempoNum');
  const gg = document.getElementById('patGongs');
  const ens = document.getElementById('patEnsSlider');
  const ensVal = document.getElementById('patEnsVal');
  const ensWrap = document.getElementById('patEnsWrap');

  if (p) p.textContent = play.on ? '\u25a0' : '\u25b6';
  if (slider) slider.value = state.tempo;
  if (num) num.value = state.tempo;
  if (gg) { gg.classList.toggle('active', state.gongs); gg.setAttribute('aria-pressed', String(!!state.gongs)); }
  if (ens) ens.value = state.ensembleAmt;
  if (ensVal) ensVal.textContent = state.ensembleAmt + '%';
  if (ensWrap) ensWrap.classList.toggle('active', state.ensembleAmt > 0);

}


function setComposeMode(on) {
  composeMode = on;
  document.body.classList.toggle('compose-open', on);
  const pill = document.getElementById('openCompose');
  if (pill) pill.classList.toggle('active', on);
  if (on) {
    buildStrip();
    if (typeof setInstrument === 'function') setInstrument(activeTrack().inst);
  }
  renderStrip();
}