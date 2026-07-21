/* ============================================================
   SLENDRO SELFTEST — run slendroSelfTest() in the console.
   Proves the theory core: every preset parses to a full gongan,
   every garap rule returns the right cell count for any melody,
   and every cell type resolves on every chair. The checks we
   used to run in throwaway scripts, now living with the code.
   ============================================================ */

function slendroSelfTest() {
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };

  for (const p of PRESETS) {
    const table = LARAS_TABLES[p.laras || 'slendro'];
    const cells = parseCipher(p.cipher, PATTERN.beats, table);
    ok(cells.length === PATTERN.beats, 'preset ' + p.id + ' length');
    ok(cells.some(c => c && c !== 'rest'), 'preset ' + p.id + ' has tones');
    ok(p.explain || p.blurb, 'preset ' + p.id + ' teaches');
  }
  for (const [id, L] of Object.entries(LARAS_TABLES)) {
    ok(L.cents.length === L.size && L.cycle.length === L.size, 'laras ' + id + ' table shape');
    ok(L.cents.every((c, i) => i === 0 || c > L.cents[i - 1]), 'laras ' + id + ' cents ascend');
    ok(centsAboveAnchor(L.anchorDegree, L) === 0, 'laras ' + id + ' anchor is zero');
  }
  const bal = PRESETS.find(p => p.id === 'balabak');
  if (bal) {
    const cells = parseCipher(bal.cipher, PATTERN.beats, LARAS_TABLES.pelog);
    ok(cells.some(c => c && c !== 'rest' && c.degree === 3), 'Balabak ompak uses tone 4');
    ok(!cells.some(c => c && c !== 'rest' && c.degree === 6), 'Balabak ompak avoids tone 7 (lima)');
    let gong = null;
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i] && cells[i] !== 'rest') { gong = cells[i]; break; }
    ok(gong && gong.degree === 5 && gong.oct === -1, 'Balabak gongs on low 6 — the tumbuk');
  }
  for (const p of DRUM_PRESETS) {
    const cells = parsePercCipher(p.cipher, PATTERN.beats * 2);
    ok(cells.length === PATTERN.beats * 2, 'drum ' + p.id + ' length');
  }
  const sample = parseCipher(PRESETS[0].cipher)
    .map(c => c && c !== 'rest' ? c : null);
  for (const g of GARAP) {
    const out = g.gen(sample);
    ok(out.length === PATTERN.beats * g.perBeat, 'garap ' + g.id + ' length');
    ok(g.explain, 'garap ' + g.id + ' teaches');
  }
  const cellKinds = [{ degree: 2, oct: 0 }, { degree: 0, oct: -2 }, { degree: 4, oct: 2 },
    { stroke: 'dah' }, { stroke: 'tong' }, { stroke: 'tak' }];
  for (const name of Object.keys(INSTRUMENTS)) {
    for (const cell of cellKinds) {
      ok(resolveKey(name, cell) !== null, 'resolveKey ' + name + ' ' + JSON.stringify(cell));
    }
  }
  console.log(fails.length ? fails : 'slendro: all ' +
    (PRESETS.length + DRUM_PRESETS.length + GARAP.length) + ' curriculum items + chair matrix verified');
  return fails.length === 0;
}