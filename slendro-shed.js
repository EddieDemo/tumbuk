/* ============================================================
   SLENDRO SHED — individual instruments as first-class bronze.

   An instance is FORGED: its per-key frequencies are computed once
   from the founding of that moment (gamelan character leans + its
   own tolerance leans) and frozen as ABSOLUTE Hz — the instrument
   is its metal. Re-found the gamelan and old bronze goes honestly
   out of tune with the new ideal; the traditional escape hatch is
   re-filing (reforge), which keeps the instrument\'s identity and
   temperament but re-tunes the metal to the current founding.

   Two tracks seating the SAME instance are the same bronze: zero
   beat. Shimmer requires forging a second instrument — the ombak
   mechanism teaching itself.
   ============================================================ */

const SHED_KEY = 'slendro-shed-v1';
const SHED = { instruments: [] };

const FORGE = {
  maxTolHz: 3.0,        // forge-tolerance ceiling: paired-set ombak
  defaultTolHz: 0.5,    // the house smithy: siblings, a working set
};

const SMITH_A = ['Old', 'Quiet', 'Bright', 'Heavy', 'Thin', 'Sweet', 'Rough', 'Deep', 'Pale', 'True'];
const SMITH_B = ['Rain', 'Iron', 'Ember', 'River', 'Smoke', 'Moth', 'Bell', 'Stone', 'Reed', 'Cloud'];

function shedLoad() {
  try {
    const raw = localStorage.getItem(SHED_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.instruments)) SHED.instruments = s.instruments;
    }
  } catch (e) {}
}
shedLoad();

function shedSave() {
  try { localStorage.setItem(SHED_KEY, JSON.stringify(SHED)); } catch (e) {}
  if (typeof appChanged === 'function') appChanged();   // renames reach the chips
}

function instrumentById(id) {
  return SHED.instruments.find(x => x.id === id) || null;
}

/* ---------------- forging ----------------
   Mirrors the founding\'s lean logic with an EXPLICIT laras table,
   because an instance may be forged for the laras the piece is not
   currently in (a double gamelan is two sets of bronze). */
function shedGamelanLeanCents(degree, table) {
  if (degree === table.anchorDegree || founding.characterCents === 0) return 0;
  const rand = mulberry32(founding.seed * table.size + degree);
  return (rand() * 2 - 1) * founding.characterCents;
}

function shedKeysFor(type, table) {
  if (type === 'bonang') return bonangKeys(table);
  if (type === 'gender' || type === 'gambang' || type === 'celempung') return genderKeys(table);
  if (type === 'genderPanerus') return genderKeys(table).map(k => ({ ...k, octave: k.octave + 1 }));
  const base = { slenthem: -2, demung: -1, barung: 0, panerus: 1 }[type];
  return saronKeys(base !== undefined ? base : 0, table);
}

function shedIdealHz(key, table) {
  const cents = key.octave * 1200 + centsAboveAnchor(key.degree, table);
  return founding.anchorHz * Math.pow(2, cents / 1200);
}

function forgeName(seed) {
  const rand = mulberry32(seed);
  return SMITH_A[Math.floor(rand() * SMITH_A.length)] + ' ' + SMITH_B[Math.floor(rand() * SMITH_B.length)];
}

// forge a new instrument: identity born, metal frozen
function forgeInstrument(type, larasId, tolHz) {
  const table = LARAS_TABLES[larasId];
  if (!table || !INSTRUMENTS[type] || INSTRUMENTS[type].percussion) return null;
  const seed = (Math.random() * 0x7fffffff) | 0;
  const inst = {
    id: 'i' + Math.random().toString(36).slice(2, 8),
    type, laras: larasId,
    name: forgeName(seed),
    seed,
    tolHz: Math.max(0, Math.min(FORGE.maxTolHz, tolHz)),
    forgedAnchorHz: founding.anchorHz,
    hz: [],
  };
  retuneMetal(inst);
  SHED.instruments.push(inst);
  shedSave();
  return inst;
}

// compute/refresh the metal from the CURRENT founding + this bronze\'s own leans.
// Called at forge, and again only by re-filing.
function retuneMetal(inst) {
  const table = LARAS_TABLES[inst.laras];
  const keys = shedKeysFor(inst.type, table);
  const rand = mulberry32(inst.seed);
  inst.hz = keys.map(k => {
    const gamelan = shedGamelanLeanCents(k.degree, table);
    const ideal = shedIdealHz(k, table) * Math.pow(2, gamelan / 1200);
    if (k.degree === table.anchorDegree) { rand(); return ideal; }   // the tumbuk never leans
    const dHz = (rand() * 2 - 1) * inst.tolHz;
    return Math.max(1, ideal + dHz);
  });
  inst.forgedAnchorHz = founding.anchorHz;
}

// the traditional escape hatch: identity survives; the metal is re-filed
function reforgeInstrument(id) {
  const inst = instrumentById(id);
  if (!inst) return;
  retuneMetal(inst);
  shedSave();
}

function removeInstrument(id) {
  const i = SHED.instruments.findIndex(x => x.id === id);
  if (i >= 0) { SHED.instruments.splice(i, 1); shedSave(); }
}

// resolve the bronze a track actually plays: its seated instance,
// valid for the piece's laras and its chair — or NOTHING. The shed
// starts empty; every instrument in the gamelan is one you forged.
function instanceForTrack(t) {
  if (!t || INSTRUMENTS[t.inst].percussion) return null;
  const seated = t.instance ? instrumentById(t.instance) : null;
  if (seated && seated.type === t.inst && seated.laras === currentLarasId()) return seated;
  return null;
}

// does this track have playable bronze? (drums always: not tuned — it leads)
function trackHasBronze(t) {
  if (!t) return false;
  if (INSTRUMENTS[t.inst].percussion) return true;
  return instanceForTrack(t) !== null;
}

// would this track have bronze under a DIFFERENT laras? (preset gating)
function trackHasBronzeFor(t, larasId) {
  if (!t) return false;
  if (INSTRUMENTS[t.inst].percussion) return true;
  const seated = t.instance ? instrumentById(t.instance) : null;
  return !!(seated && seated.type === t.inst && seated.laras === larasId);
}

// the frozen metal, expressed as cents against the LIVE founding —
// this is how option (a) reaches the engines without touching them
function instanceDetuneCents(inst, keyIndex) {
  if (!inst || !inst.hz || inst.hz[keyIndex] == null) return 0;
  const live = frequencyForInst(inst.type, keyIndex);
  if (!(live > 0) || !(inst.hz[keyIndex] > 0)) return 0;
  return 1200 * Math.log2(inst.hz[keyIndex] / live);
}

// offsets vs today\'s IDEAL scale (character 0) — the little numbers
function instanceOffsetsCents(inst) {
  const table = LARAS_TABLES[inst.laras];
  const keys = shedKeysFor(inst.type, table);
  return keys.map((k, i) => Math.round(1200 * Math.log2(inst.hz[i] / shedIdealHz(k, table))));
}

/* ---------------- instrument codes ---------------- */
function serializeInstrument(id) {
  const inst = instrumentById(id);
  if (!inst) return '';
  return btoa(unescape(encodeURIComponent(JSON.stringify({ vi: 1, inst }))));
}

function loadInstrumentFromCode(code) {
  let b;
  try { b = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); }
  catch (e) { return 'That code did not parse.'; }
  if (!b || b.vi !== 1 || !b.inst || !Array.isArray(b.inst.hz)) return 'That is not an instrument code.';
  const inst = b.inst;
  if (instrumentById(inst.id)) inst.id = 'i' + Math.random().toString(36).slice(2, 8);
  SHED.instruments.push(inst);
  shedSave();
  return null;
}

/* ---------------- the shed sheet ---------------- */
function renderShed() {
  const list = document.getElementById('shedList');
  const forge = document.getElementById('shedForge');
  if (!list || !forge) return;
  list.innerHTML = '';
  forge.innerHTML = '';

  const larasId = currentLarasId();
  const armed = (typeof activeTrack === 'function') ? activeTrack() : null;
  const armedPitched = armed && !INSTRUMENTS[armed.inst].percussion;

  for (const inst of SHED.instruments) {
    const table = LARAS_TABLES[inst.laras];
    const keys = shedKeysFor(inst.type, table);
    const offs = instanceOffsetsCents(inst);
    const seatedHere = armedPitched && armed.instance === inst.id;

    const card = document.createElement('div');
    card.className = 'bronze-card'
      + (inst.laras !== larasId ? ' other-laras' : '')
      + (seatedHere ? ' seated-card' : '');

    const head = document.createElement('div');
    head.className = 'bronze-head';
    const name = document.createElement('span');
    name.className = 'bronze-name';
    name.textContent = inst.name;
    name.title = 'double-tap to rename';
    name.addEventListener('dblclick', () => {
      const v = prompt('Name this instrument:', inst.name);
      if (v !== null && v.trim()) { inst.name = v.trim().slice(0, 24); shedSave(); renderShed(); }
    });
    const meta = document.createElement('span');
    meta.className = 'bronze-meta';
    const stale = Math.abs((inst.forgedAnchorHz || founding.anchorHz) - founding.anchorHz) > 0.01;
    meta.textContent = (INSTRUMENTS[inst.type].pill || inst.type).toLowerCase()
      + ' \u00b7 ' + table.label
      + ' \u00b7 forged \u00b1' + inst.tolHz.toFixed(1) + 'Hz'
      + (stale ? ' \u00b7 OLD BRONZE (anchor was ' + inst.forgedAnchorHz.toFixed(0) + ')' : '');
    head.append(name, meta);
    card.appendChild(head);

    // the key table: glyph / ideal Hz / this metal's Hz / cents —
    // the offset finally carries its own denominator, in real units
    const grid = document.createElement('div');
    grid.className = 'bronze-keys';
    grid.style.gridTemplateColumns = 'repeat(' + keys.length + ', minmax(42px, 1fr))';
    const fmtHz = (hz) => hz >= 1000 ? hz.toFixed(0) : hz.toFixed(1);
    keys.forEach((k) => {
      const g = document.createElement('span');
      g.className = 'bk-glyph' + (k.degree === table.anchorDegree ? ' anchor' : '');
      g.textContent = cipherOfCell({ degree: k.degree, oct: k.octave }, table);
      grid.appendChild(g);
    });
    keys.forEach((k) => {
      const s = document.createElement('span');
      s.className = 'bk-hz ideal';
      s.textContent = fmtHz(shedIdealHz(k, table));
      grid.appendChild(s);
    });
    keys.forEach((k, i) => {
      const s = document.createElement('span');
      s.className = 'bk-hz forged' + (k.degree === table.anchorDegree ? ' anchor' : '');
      s.textContent = fmtHz(inst.hz[i]);
      grid.appendChild(s);
    });
    keys.forEach((k, i) => {
      const c = document.createElement('span');
      const v = offs[i];
      c.className = 'bk-cents' + (v === 0 ? ' zero' : '');
      c.textContent = v === 0 ? '0' : (v > 0 ? '+' : '') + v + '\u00a2';
      grid.appendChild(c);
    });
    card.appendChild(grid);
    const cap = document.createElement('div');
    cap.className = 'bronze-caption';
    cap.textContent = 'per key: the ideal ' + table.label + ' scale\u2019s Hz (today\u2019s founding), then THIS metal\u2019s frozen Hz, then the gap in cents \u00b7 tone 6 (gold) is the tumbuk \u2014 ideal and forged identical \u00b7 old bronze shows its age as the rows drift apart';
    card.appendChild(cap);

    const acts = document.createElement('div');
    acts.className = 'bronze-acts';
    const btn = (label, title, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'shed-btn' + (cls ? ' ' + cls : '');
      b.textContent = label; b.title = title;
      b.addEventListener('click', fn);
      acts.appendChild(b);
    };
    if (inst.laras === larasId) {
      // the seating chart: pick a track, see who currently holds it;
      // seating displaces the occupant (unreferenced, still in the shed)
      // 'seated' + where: the dropdown STATES this bronze's current seat.
      // Choosing a track MOVES it there (displacing the occupant);
      // choosing 'nowhere' stands it back in the shed. (To put one
      // instrument on TWO tracks — the zero-beat lesson — use the
      // chips' own seat menus.)
      const seatWrap = document.createElement('span');
      seatWrap.className = 'shed-seat';
      const seatedOn = state.tracks
        .map((t, i) => t.instance === inst.id ? i + 1 : 0)
        .filter(Boolean);
      const lbl = document.createElement('span');
      lbl.className = 'bronze-meta';
      lbl.textContent = 'seated';
      const sel = document.createElement('select');
      sel.className = 'shed-seat-sel';
      const oNone = document.createElement('option');
      oNone.value = '';
      oNone.textContent = 'nowhere';
      sel.appendChild(oNone);
      if (seatedOn.length > 1) {
        const oMany = document.createElement('option');
        oMany.value = '__many';
        oMany.textContent = 'tracks ' + seatedOn.join(', ');
        oMany.disabled = true;
        sel.appendChild(oMany);
      }
      let selectedValue = '';
      state.tracks.forEach((t, i) => {
        if (INSTRUMENTS[t.inst].percussion) return;   // the drum has no seat to take
        const occupant = t.instance ? instrumentById(t.instance) : null;
        const o = document.createElement('option');
        o.value = t.id;
        o.textContent = 'track ' + (i + 1) + (occupant
          ? (occupant.id === inst.id ? '' : ' \u2014 ' + occupant.name)
          : ' \u2014 empty');
        sel.appendChild(o);
        if (occupant && occupant.id === inst.id && !selectedValue) selectedValue = t.id;
      });
      sel.value = seatedOn.length > 1 ? '__many' : selectedValue;
      sel.addEventListener('change', () => {
        // moving: this bronze holds exactly the chosen seat afterwards
        for (const t of state.tracks) {
          if (t.instance === inst.id) t.instance = null;
        }
        if (sel.value) {
          const t = state.tracks.find(x => x.id === sel.value);
          if (t) {
            t.inst = inst.type;      // the chair follows the bronze
            t.instance = inst.id;    // displacing any occupant: unreferenced, not melted
            if (t.id === state.active && typeof setInstrument === 'function') setInstrument(inst.type);
          }
        }
        saveState();
        renderShed();
      });
      seatWrap.append(lbl, sel);
      acts.appendChild(seatWrap);
    }
    btn('re-file', 'keep the identity; re-tune the metal to the current founding', '', () => {
      reforgeInstrument(inst.id); renderShed();
    });
    btn('copy code', 'copy this instrument as a shareable string', '', () => {
      const ta = document.createElement('textarea');
      ta.value = serializeInstrument(inst.id);
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    });
    btn('melt down', 'remove this instrument \u2014 tracks seating it fall silent until reseated', '', () => {
      removeInstrument(inst.id); renderShed();
      if (typeof renderTrackBar === 'function') renderTrackBar();
      if (typeof renderStrip === 'function') renderStrip();
    });
    card.appendChild(acts);
    list.appendChild(card);
  }

  if (!SHED.instruments.length) {
    const empty = document.createElement('div');
    empty.className = 'bronze-meta';
    empty.textContent = 'The shed is empty \u2014 your gamelan owns no instruments yet. Forge your first below: choose a chair, set the smithy\u2019s tolerance, and strike.';
    list.appendChild(empty);
  }

  // the forge: commission new bronze
  const lbl = document.createElement('span');
  lbl.textContent = 'forge a new';
  const sel = document.createElement('select');
  for (const [key, def] of Object.entries(INSTRUMENTS)) {
    if (def.percussion) continue;
    const o = document.createElement('option');
    o.value = key;
    o.textContent = (def.pill || key).toLowerCase();
    if (typeof currentName !== 'undefined' && key === currentName) o.selected = true;
    sel.appendChild(o);
  }
  const larasLbl = document.createElement('span');
  larasLbl.textContent = '(' + LARAS_TABLES[larasId].label + ') \u00b7 tolerance';
  const tol = document.createElement('input');
  tol.type = 'range'; tol.min = '0'; tol.max = '3'; tol.step = '0.1';
  tol.value = String(FORGE.defaultTolHz);
  const tolVal = document.createElement('span');
  const syncTol = () => { tolVal.textContent = '\u00b1' + parseFloat(tol.value).toFixed(1) + 'Hz'; };
  tol.addEventListener('input', syncTol);
  syncTol();
  const go = document.createElement('button');
  go.type = 'button'; go.className = 'shed-btn forge-go';
  go.textContent = 'forge';
  go.addEventListener('click', () => {
    forgeInstrument(sel.value, larasId, parseFloat(tol.value));
    renderShed();
  });
  const imp = document.createElement('button');
  imp.type = 'button'; imp.className = 'shed-btn';
  imp.textContent = 'load code';
  imp.addEventListener('click', () => {
    const v = prompt('Paste an instrument code:');
    if (v) { const err = loadInstrumentFromCode(v); if (err) alert(err); renderShed(); }
  });
  forge.append(lbl, sel, larasLbl, tol, tolVal, go, imp);
}