/* ============================================================
   SLENDRO LARAS — the two tunings and everything scale-shaped:
   tone ladders, cipher parsing/formatting, tone↔stroke
   translation, and the cross-laras fold. Pure functions; the
   current laras is a property of the PIECE (state.laras).

   The two tables form a tumbuk nem double gamelan: pélog tone 6
   sits on the shared anchor, so both tunings meet at one pitch —
   the traditional architecture for paired bronze.
   ============================================================ */

const LARAS_TABLES = {
  slendro: {
    id: 'slendro', label: 'sléndro',
    size: 5,
    cents: [0, 240, 480, 720, 960],        // absolute, above degree 0
    cycle: ['6', '1', '2', '3', '5'],
    anchorDegree: 0,                       // tone 6 IS the anchor
    stepLabel: 'even 240¢',
  },
  pelog: {
    id: 'pelog', label: 'pélog',
    size: 7,
    cents: [0, 120, 270, 540, 670, 785, 950],   // uneven — the leans and lurches
    cycle: ['1', '2', '3', '4', '5', '6', '7'],
    anchorDegree: 5,                       // tone 6 = the tumbuk, shared with slendro
    stepLabel: 'pélog',
  },
};

function currentLarasId() {
  return (typeof state !== 'undefined' && state && LARAS_TABLES[state.laras])
    ? state.laras : 'slendro';
}
function currentLaras() { return LARAS_TABLES[currentLarasId()]; }
function larasSize() { return currentLaras().size; }
function larasCycle() { return currentLaras().cycle; }
function anchorDegree() { return currentLaras().anchorDegree; }

// cents of a degree relative to the ANCHOR tone (tone 6 in both laras) —
// this is what frequency math consumes, so the anchor Hz never moves
function centsAboveAnchor(degree, table = currentLaras()) {
  return table.cents[degree] - table.cents[table.anchorDegree];
}

/* ---------------- tone ↔ stroke translation ----------------
   tone -> drum: the stroke follows the REGISTER (low dah, mid tong, high tak)
   stroke -> pitched: the rhythm becomes the anchor tone at three registers */
function strokeAsTone(stroke) {
  const d = anchorDegree();
  return stroke === 'dah' ? { degree: d, oct: -1 }
       : stroke === 'tak' ? { degree: d, oct: 1 }
       : { degree: d, oct: 0 };
}

function toneToStroke(cell) {
  return cell.oct <= -1 ? 'dah' : cell.oct >= 1 ? 'tak' : 'tong';
}

const STROKE_LETTERS = { b: 'dah', d: 'tong', t: 'tak' };
const STROKE_SHORT = { dah: 'b', tong: 'd', tak: 't' };

function parsePercCipher(str, count) {
  const cells = new Array(count).fill('rest');
  let i = 0;
  for (const ch of str.replace(/\s+/g, '')) {
    if (i >= count) break;
    if (ch === '.') { cells[i++] = 'rest'; continue; }
    if (ch in STROKE_LETTERS) cells[i++] = { stroke: STROKE_LETTERS[ch] };
  }
  return cells;
}

/* ---------------- cipher notation ----------------
   Digits come from the laras' own cycle, so '4' and '7' exist
   only where pélog does. '+'/'-' suffixes mark octaves. */
function cipherDegreeMap(table) {
  const map = {};
  table.cycle.forEach((glyph, d) => { map[glyph] = d; });
  return map;
}

function parseCipher(str, count = PATTERN.beats, table = currentLaras()) {
  const cells = new Array(count).fill('rest');
  const DEG = cipherDegreeMap(table);
  let i = 0;
  const chars = str.replace(/\s+/g, '').split('');
  for (let c = 0; c < chars.length && i < count; c++) {
    const ch = chars[c];
    if (ch === '.') { cells[i++] = 'rest'; continue; }
    if (!(ch in DEG)) continue;
    let oct = 0;
    if (chars[c + 1] === '+') { oct = 1; c++; }
    else if (chars[c + 1] === '-') { oct = -1; c++; }
    cells[i++] = { degree: DEG[ch], oct };
  }
  return cells;
}

function cipherOfCell(cell, table = currentLaras()) {
  if (cell.stroke) return STROKE_SHORT[cell.stroke] || '?';
  const d = ((cell.degree % table.size) + table.size) % table.size;   // defensive fold for display
  const tone = table.cycle[d];
  if (cell.oct >= 0) return tone + '\u0307'.repeat(cell.oct);
  return tone + '\u0323'.repeat(-cell.oct);
}

/* ---------------- the tone ladder ----------------
   Index space: oct * size + degree. Laras-relative on purpose —
   a garap rule\'s "octave up" means +size in whichever scale rules. */
function idxFromTone(t) { return t.oct * larasSize() + t.degree; }
function toneFromIdx(i) {
  const n = larasSize();
  return { degree: ((i % n) + n) % n, oct: Math.floor(i / n) };
}

/* ---------------- the cross-laras fold ----------------
   pélog → slendro loses two rungs: degrees beyond the smaller
   ladder fold upward (mod size, octave up). Deterministic, total,
   and reported — never silent. Returns the fold count. */
function larasFoldCells(cells, fromTable, toTable) {
  if (fromTable.size <= toTable.size) return 0;
  let folded = 0;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (!c || c === 'rest' || c.stroke || c.degree < toTable.size) continue;
    cells[i] = {
      degree: c.degree % toTable.size,
      oct: c.oct + Math.floor(c.degree / toTable.size),
    };
    folded++;
  }
  return folded;
}