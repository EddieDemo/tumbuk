/* ============================================================
   SLENDRO GARAP — treatment as pure functions of the ★ source:
   the rules, and the seleh readers the colotomy shares.
   ============================================================ */

function kenonganSelehDegree(k) {
  const b = beatTones();
  for (let bb = k * 8 + 7; bb >= k * 8; bb--) if (b[bb]) return b[bb].degree;
  return 0;
}


function gongToneDegree() {
  const b = beatTones();
  for (let i = PATTERN.beats - 1; i >= 0; i--) if (b[i]) return b[i].degree;
  return 0;
}


// track 1 as 32 beat-tones (null = dot/empty); denser track 1s sample on-beats

function beatTones() {
  const t = sourceTrack();
  const out = [];
  for (let b = 0; b < PATTERN.beats; b++) {
    const c = t.cells[b * t.perBeat];
    out.push(c && c !== 'rest' && c.degree !== undefined ? c : null);
  }
  return out;
}


const GARAP = [
  {
    id: 'mipil', label: 'Mipil', target: 1, perBeat: 2, defaultInst: 'bonang',
    explain: 'Read the melody two beats at a time. A pair 2\u00b71 becomes 2 1 2 1 \u2014 the pair, picked twice. If half the pair is a dot, the remaining tone thins to X \u00b7 X \u00b7. Nothing is invented: every note is quoted from the balungan.',
    blurb: 'Pair-picking: each pair of melody beats P·Q becomes P·Q·P·Q. Dots thin the figure. The bonang\u2019s bread and butter.',
    gen(b) {
      const out = [];
      for (let i = 0; i < PATTERN.beats; i += 2) {
        const P = b[i], Q = b[i + 1];
        if (P && Q) out.push(P, Q, P, Q);
        else if (P) out.push(P, 'rest', P, 'rest');
        else if (Q) out.push(Q, 'rest', Q, 'rest');
        else out.push('rest', 'rest', 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'imbal', label: 'Imbal', target: 1, reads: 'seleh', perBeat: 2, defaultInst: 'bonang',
    explain: 'Ignore the melody\u2019s surface and rock 3 5 3 5 \u2014 one half of a two-player interlock. Then, in the last two beats before each \u2229 mark, find that kenongan\u2019s landing tone (its seleh) and walk down to it from three steps above: seleh 6 gets 3 2 1 6. Constant motion; correct landings.',
    blurb: 'Interlock: a steady 3\u20135 rock, breaking into a stepwise run that lands each kenongan\u2019s seleh.',
    gen(b) {
      const out = [];
      for (let k = 0; k < 4; k++) {
        for (let c = 0; c < 12; c++) out.push(toneFromIdx(c % 2 === 0 ? 3 : 4));
        // the seleh: last sounded tone of this kenongan
        let seleh = null;
        for (let bb = k * 8 + 7; bb >= k * 8; bb--) if (b[bb]) { seleh = b[bb]; break; }
        if (!seleh) { for (let c = 0; c < 4; c++) out.push(toneFromIdx(c % 2 === 0 ? 3 : 4)); }
        else {
          const s = idxFromTone(seleh);
          out.push(toneFromIdx(s + 3), toneFromIdx(s + 2), toneFromIdx(s + 1), toneFromIdx(s));
        }
      }
      return out;
    },
  },
  {
    id: 'gembyang', label: 'Gembyang', target: 1, perBeat: 2, defaultInst: 'bonang',
    explain: 'For each melody tone X: silence on the beat, X an octave up on the off-beat. The melody\u2019s shadow, cast upward. Dots stay dark.',
    blurb: 'Octave hammering: an off-beat octave ping over every melody tone. The sparsest treatment.',
    gen(b) {
      const out = [];
      for (const t of b) {
        if (t) out.push('rest', toneFromIdx(idxFromTone(t) + larasSize()));
        else out.push('rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'nacah', label: 'Nacah', target: 1, flows: true, perBeat: 2, defaultInst: 'panerus',
    blurb: 'The peking\u2019s technique: every melody tone simply doubled.',
    explain: 'The humblest garap and the first one every student learns: play each melody tone twice \u2014 X becomes X X. Dots don\u2019t interrupt: the last tone carries through them. This is what the saron panerus does all day.',
    gen(b) {
      const out = [];
      let carry = null;
      for (const t of b) {
        const x = t || carry;
        if (x) { carry = x; out.push(x, x); }
        else out.push('rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'pancer', label: 'Pancer', target: 1, reads: 'gong', perBeat: 2, defaultInst: 'bonang',
    blurb: 'A fixed high tone inserted between every melody note.',
    explain: 'A classical insertion device: one fixed tone \u2014 the pancer \u2014 struck on every off-beat between melody notes: P X P X. Here the pancer is derived from your own gongan: its final tone, raised an octave, so your home note rings between everything.',
    gen(b) {
      let gongTone = null;
      for (let i = PATTERN.beats - 1; i >= 0; i--) if (b[i]) { gongTone = b[i]; break; }
      const P = gongTone ? toneFromIdx(idxFromTone(gongTone) + larasSize()) : null;
      const out = [];
      for (const t of b) {
        if (!P) { out.push('rest', 'rest'); continue; }
        out.push(P, t || 'rest');
      }
      return out;
    },
  },
  {
    id: 'mbalung', label: 'Mbalung', target: 1, perBeat: 2, defaultInst: 'barung',
    blurb: 'No elaboration at all: play the skeleton as it stands.',
    explain: 'The zero point of garap, and a named choice, not an absence: mbalung means \u201cplay the balungan.\u201d Each tone sounds once, on its beat, nothing between. Useful as a second unison voice \u2014 seat a different chair here and hear the melody doubled across registers.',
    gen(b) {
      const out = [];
      for (const t of b) out.push(t || 'rest', 'rest');
      return out;
    },
  },
  {
    id: 'nglagu', label: 'Nglagu', target: 1, perBeat: 2, defaultInst: 'bonang',
    blurb: 'Melodic mipil: the last pick anticipates what comes next.',
    explain: 'Mipil with foresight: the pair P\u00b7Q is picked P Q P \u2014 but the fourth note reaches ahead to the NEXT pair\u2019s first tone. The line stops circling and starts leaning forward; this anticipation is what players call playing \u201cnglagu\u201d \u2014 melodically.',
    gen(b) {
      const out = [];
      const pairs = [];
      for (let i = 0; i < PATTERN.beats; i += 2) pairs.push([b[i], b[i + 1]]);
      pairs.forEach(([P, Q], k) => {
        const next = pairs[(k + 1) % pairs.length];
        const N = next[0] || next[1];
        if (P && Q) out.push(P, Q, P, N || Q);
        else if (P) out.push(P, 'rest', P, N || 'rest');
        else if (Q) out.push(Q, 'rest', Q, N || 'rest');
        else out.push('rest', 'rest', 'rest', 'rest');
      });
      return out;
    },
  },
  {
    id: 'kinthilan', label: 'Kinthilan', target: 1, perBeat: 2, defaultInst: 'panerus',
    blurb: 'The trailing echo: the melody again, half a beat behind.',
    explain: 'Kinthilan means \u201ctagging along\u201d: a second voice plays the same tones displaced half a beat late, so every melody note is answered by its own echo. Between two players this makes a hocket; as one line it reads as the melody\u2019s shadow. Dots stay silent \u2014 only sounded notes echo.',
    gen(b) {
      const out = [];
      for (const t of b) out.push('rest', t || 'rest');
      return out;
    },
  },
  {
    id: 'bayangan', label: 'Bayangan', target: 1, perBeat: 2, defaultInst: 'slenthem',
    blurb: 'The shadow: the melody doubled one step below, sounding together.',
    explain: 'Not from the tradition\u2019s rulebook \u2014 from psychoacoustics. Every melody tone is doubled a single slendro step BELOW, striking on the same beat, so the two lines sound together in parallel seconds. In the mid-register this is merely close; seated LOW (the slenthem, or lower) the interval falls inside the ear\u2019s critical band and turns to roughness \u2014 beating, grinding, the physical sensation of unease. This is how you make a scale with no wrong notes sound wrong on purpose.',
    gen(b) {
      const out = [];
      for (const t of b) {
        if (t) out.push(toneFromIdx(idxFromTone(t) - 1), 'rest');
        else out.push('rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'lantai', label: 'Lantai', target: 1, reads: 'gong', perBeat: 2, defaultInst: 'slenthem',
    blurb: 'The floor: your home tone tolled low on every beat.',
    explain: 'Lantai means \u201cfloor.\u201d Your gongan\u2019s final tone, dropped two octaves and struck on every single beat \u2014 no melody, no motion, just the toll. On a long-ringing chair the decays overlap into a continuous pedal: the sustained low drone this ensemble otherwise cannot make. Under any melody it reads as weight; under a hanging melody it reads as inevitability.',
    gen(b) {
      let gongTone = null;
      for (let i = PATTERN.beats - 1; i >= 0; i--) if (b[i]) { gongTone = b[i]; break; }
      if (!gongTone) return new Array(PATTERN.beats * 2).fill('rest');
      const low = toneFromIdx(idxFromTone(gongTone) - 2 * larasSize());   // two octaves down
      const out = [];
      for (let i = 0; i < PATTERN.beats; i++) out.push(low, 'rest');
      return out;
    },
  },
  {
    id: 'rangkep', label: 'Rangkep', target: 2, perBeat: 4, defaultInst: 'bonang',
    explain: 'Mipil, doubled \u2014 rangkep means exactly that. The pair 2\u00b71 becomes 2 1 2 1 2 1 2 1 inside the same two beats. Same rule as mipil, twice the magnification: this is how the ensemble zooms in when the tempo relaxes.',
    blurb: 'Doubled mipil: the same pair-picking, twice as fast \u2014 the zoom-in.',
    gen(b) {
      const out = [];
      for (let i = 0; i < PATTERN.beats; i += 2) {
        const P = b[i], Q = b[i + 1];
        if (P && Q) out.push(P, Q, P, Q, P, Q, P, Q);
        else if (P || Q) { const X = P || Q; for (let r = 0; r < 4; r++) out.push(X, 'rest'); }
        else for (let r = 0; r < 8; r++) out.push('rest');
      }
      return out;
    },
  },
  {
    id: 'banyumili', label: 'Banyu Mili', target: 2, flows: true, perBeat: 4, defaultInst: 'gambang',
    explain: '\u201cFlowing water.\u201d Every beat gets a stepwise run into its tone \u2014 falling from three steps above through even gatra, rising from three below through odd. Dots don\u2019t stop the water: the last tone carries through them and keeps running.',
    blurb: 'Flowing water: an unbroken stepwise run into every tone \u2014 falling through even gatra, rising through odd. Flows straight through the dots.',
    gen(b) {
      const out = [];
      let carry = null;
      for (let i = 0; i < PATTERN.beats; i++) {
        const t = b[i] || carry;
        if (!t) { out.push('rest', 'rest', 'rest', 'rest'); continue; }
        carry = t;
        const s = idxFromTone(t);
        const down = Math.floor(i / PATTERN.gatra) % 2 === 0;
        if (down) out.push(toneFromIdx(s + 3), toneFromIdx(s + 2), toneFromIdx(s + 1), toneFromIdx(s));
        else out.push(toneFromIdx(s - 3), toneFromIdx(s - 2), toneFromIdx(s - 1), toneFromIdx(s));
      }
      return out;
    },
  },
  {
    id: 'sekaran', label: 'Sekaran', target: 2, reads: 'seleh', perBeat: 4, defaultInst: 'bonang',
    blurb: 'The full imbal composite: rock, offbeat answer, and a flourish into each seleh.',
    explain: 'The two bonang players\u2019 interlock heard as one line: a 3 6 5 6 rock filling three beats of every kenongan\u2019s span, then an eight-note flourish \u2014 the sekaran \u2014 running down into that kenongan\u2019s landing tone. The flourishes hunt YOUR selehs: change the melody and the runs re-aim.',
    gen(b) {
      const out = [];
      const rock = [3, 0, 4, 0];   // 3 6 5 6 in scale indices
      for (let k = 0; k < 4; k++) {
        for (let c = 0; c < 24; c++) out.push(toneFromIdx(rock[c % 4]));
        let seleh = null;
        for (let bb = k * 8 + 7; bb >= k * 8; bb--) if (b[bb]) { seleh = b[bb]; break; }
        if (!seleh) { for (let c = 0; c < 8; c++) out.push(toneFromIdx(rock[c % 4])); }
        else {
          const s = idxFromTone(seleh);
          [3, 2, 3, 2, 1, 2, 1, 0].forEach(step => out.push(toneFromIdx(s + step)));
        }
      }
      return out;
    },
  },
  {
    id: 'nacahrangkep', label: 'Nacah Rangkep', target: 2, flows: true, perBeat: 4, defaultInst: 'panerus',
    blurb: 'The peking doubled again: every tone four times per beat.',
    explain: 'Nacah, magnified: each melody tone hammered four times per beat, carrying through the dots. This is genuinely what the peking does in relaxed irama \u2014 the same humble rule, denser, until the doubling itself becomes texture.',
    gen(b) {
      const out = [];
      let carry = null;
      for (const t of b) {
        const x = t || carry;
        if (x) { carry = x; out.push(x, x, x, x); }
        else out.push('rest', 'rest', 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'gembyangan', label: 'Gembyangan', target: 2, flows: true, perBeat: 4, defaultInst: 'bonang',
    blurb: 'Dense octave hammering in the classic dug\u2013du\u2013dug rhythm.',
    explain: 'Gembyang, driven: the octave above each tone struck in the traditional X \u00b7 X X rhythm, four cells per beat, carrying through dots. Where the off-beat gembyang whispers, gembyangan insists \u2014 the bonang\u2019s way of raising the temperature without changing a single pitch.',
    gen(b) {
      const out = [];
      let carry = null;
      for (const t of b) {
        const x = t || carry;
        if (x) {
          carry = x;
          const up = toneFromIdx(idxFromTone(x) + larasSize());
          out.push(up, 'rest', up, up);
        } else out.push('rest', 'rest', 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'wiledan', label: 'Wiledan', target: 2, reads: 'seleh', perBeat: 4, defaultInst: 'gender',
    blurb: 'A toy cengkok: one woven formula, bent to each gatra\u2019s seleh.',
    explain: 'The gend\u00e8r\u2019s world in miniature: real players hold a vocabulary of stock woven phrases \u2014 cengkok \u2014 each keyed to a destination tone, and choose one per gatra. Here one such formula (a sixteen-note weave) is transposed so it lands on each of YOUR gatra\u2019s selehs. One shape, four destinations per gongan: that is how cengkok work.',
    gen(b) {
      const out = [];
      const weave = [2, 1, 3, 2, 1, 2, 1, 0, 2, 1, 0, 1, 2, 1, 1, 0];
      let lastSeleh = null;
      for (let g = 0; g < PATTERN.beats / PATTERN.gatra; g++) {
        let seleh = null;
        for (let bb = g * 4 + 3; bb >= g * 4; bb--) if (b[bb]) { seleh = b[bb]; break; }
        seleh = seleh || lastSeleh;
        if (!seleh) { for (let c = 0; c < 16; c++) out.push('rest'); continue; }
        lastSeleh = seleh;
        const s = idxFromTone(seleh);
        weave.forEach(step => out.push(toneFromIdx(s + step)));
      }
      return out;
    },
  },
  {
    id: 'rain', label: 'Rain', target: 3, flows: true, perBeat: 4, defaultInst: 'celempung',
    explain: 'Each tone X becomes X \u1e8a X \u1e8a \u2014 answered by its own octave, twice per beat. On dots only the high answers remain: \u00b7 \u1e8a \u00b7 \u1e8a. The paired-string shimmer, derived.',
    blurb: 'Every tone answered by its octave, four plucks per beat; the dots keep only the high answer.',
    gen(b) {
      const out = [];
      let carry = null;
      for (const t of b) {
        if (t) {
          carry = t;
          const up = toneFromIdx(idxFromTone(t) + larasSize());
          out.push(t, up, t, up);
        } else if (carry) {
          const up = toneFromIdx(idxFromTone(carry) + larasSize());
          out.push('rest', up, 'rest', up);
        } else out.push('rest', 'rest', 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'dew', label: 'Dew', target: 3, perBeat: 4, defaultInst: 'celempung',
    explain: 'Subtraction as technique: off-beat plucks \u00b7 X \u00b7 X on sounded tones, nothing at all on dots. The quietest legal strings.',
    blurb: 'The quietest strings: off-beat plucks echoing only the sounded tones; dots stay silent.',
    gen(b) {
      const out = [];
      for (const t of b) {
        if (t) out.push('rest', t, 'rest', t);
        else out.push('rest', 'rest', 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'stream', label: 'Stream', target: 3, perBeat: 4, defaultInst: 'celempung',
    blurb: 'A falling three-step run into every tone, flicked up an octave at the end.',
    explain: 'For each sounded tone X: run down into it from two steps above, then flick up to its octave \u2014 X\u0308\u2082 X\u0308\u2081 X \u1e8a. Dots stay silent, so the streams read as separate falls of water rather than one flood.',
    gen(b) {
      const out = [];
      for (const t of b) {
        if (!t) { out.push('rest', 'rest', 'rest', 'rest'); continue; }
        const s = idxFromTone(t);
        out.push(toneFromIdx(s + 2), toneFromIdx(s + 1), toneFromIdx(s), toneFromIdx(s + larasSize()));
      }
      return out;
    },
  },
  {
    id: 'sisir', label: 'Sisir', target: 3, perBeat: 4, defaultInst: 'celempung',
    blurb: 'A little strum into every tone: grace note, then the note.',
    explain: 'Sisir means \u201ccomb\u201d: each sounded tone is approached by a quick strum from one step above \u2014 grace note, target, silence. The lightest string treatment: the melody outlined in small combed gestures with air between them.',
    gen(b) {
      const out = [];
      for (const t of b) {
        if (!t) { out.push('rest', 'rest', 'rest', 'rest'); continue; }
        const s = idxFromTone(t);
        out.push(toneFromIdx(s + 1), toneFromIdx(s), 'rest', 'rest');
      }
      return out;
    },
  },
  {
    id: 'ripple', label: 'Ripple', target: 3, flows: true, perBeat: 4, defaultInst: 'celempung',
    blurb: 'Constant oscillation around each tone \u2014 above, home, below.',
    explain: 'In the celempung\u2019s spirit rather than from its rulebook: every beat oscillates around its tone \u2014 X, one step up, X, one step down \u2014 carrying through the dots so the surface never stills. Where Rain answers in octaves, Ripple worries at neighbors.',
    gen(b) {
      const out = [];
      let carry = null;
      for (const t of b) {
        const x = t || carry;
        if (!x) { out.push('rest', 'rest', 'rest', 'rest'); continue; }
        carry = x;
        const s = idxFromTone(x);
        out.push(toneFromIdx(s), toneFromIdx(s + 1), toneFromIdx(s), toneFromIdx(s - 1));
      }
      return out;
    },
  },
];