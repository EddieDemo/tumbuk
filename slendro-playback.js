/* ============================================================
   SLENDRO PLAYBACK — the scheduler and the ensemble: lookahead
   loop, humanization, per-track personality, colotomy strikes.
   ============================================================ */

/* the ensemble: how machines pretend to be people.
   Applied to PLAYBACK strikes only — live playing is already human. */

const ENSEMBLE = {
  // values at the 50% ("natural") setting; the dial scales them 0–2×
  timingMs: 12,          // each stroke lands within ±this of the grid
  velWobble: 0.12,       // ±velocity breath per stroke
  punctTimingMs: 7,      // the gongs waver less — they're one player, seated
  doubleDelayMs: [8, 22],// the second player is this late (or early-ish)
  doubleVel: 0.8,        // and slightly softer
  doubleDetuneCents: 6,  // on bronze a few cents apart — no two bars identical
  doubleMaxPerBeat: 2,   // only ×1/×2 tracks are doubled (fast filigree is one player)
  jitterTickCap: 0.4,    // jitter never exceeds this fraction of a tick — loose, never shuffled
};


function ensembleAmt() { return (state.ensembleAmt || 0) / 50; }   // 0..2, natural = 1

function tickMs() { return (60 / state.tempo / ticksPerBeat()) * 1000; }

const play = { on: false, tick: 0, timer: null, nextTime: 0 };

// the grid's finest resolution: the densest track sets the tick
function ticksPerBeat() {
  let m = 1;
  for (const t of state.tracks) m = Math.max(m, t.perBeat);
  return m;
}

// loop length in ticks: the last TONE, rounded up to the gatra
function loopTickLength() {
  const tpb = ticksPerBeat();
  let lastTick = -1;
  for (const t of state.tracks) {
    const scale = tpb / t.perBeat;
    t.cells.forEach((c, i) => {
      if (c && c !== 'rest') lastTick = Math.max(lastTick, (i + 1) * scale - 1);
    });
  }
  if (lastTick < 0) return 0;
  const gatraTicks = PATTERN.gatra * tpb;
  return Math.ceil((lastTick + 1) / gatraTicks) * gatraTicks;
}

// tones and strokes translate both ways, so any content plays on any chair:
//   tone -> drum: the stroke follows the REGISTER (low dah, mid tong, high tak)
//   stroke -> pitched: the rhythm becomes the anchor tone at three registers
function resolveKey(instName, cell) {
  const inst = INSTRUMENTS[instName];
  const keys = inst.keys;
  const perc = !!inst.percussion;

  if (cell.stroke) {
    if (perc) {
      for (let i = 0; i < keys.length; i++) if (keys[i].stroke === cell.stroke) return i;
      return null;
    }
    cell = strokeAsTone(cell.stroke);   // fall through as a tone (anchor tone, three registers)
  } else if (perc) {
    const stroke = toneToStroke(cell);
    for (let i = 0; i < keys.length; i++) if (keys[i].stroke === stroke) return i;
    return null;
  }

  let best = null, bestDist = Infinity;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].degree !== cell.degree) continue;
    const d = Math.abs(keys[i].octave - cell.oct);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

function patternTogglePlay() {
  if (play.on) patternStop();
  else patternStart();
}

function patternStart() {
  const len = loopTickLength();
  if (len === 0) return;
  ensureAudio();
  play.on = true;
  play.tick = (state.playFrom * ticksPerBeat()) % len;
  play.nextTime = ctx.currentTime + 0.08;
  document.body.classList.add('pattern-playing');
  play.timer = setInterval(() => {
    const len = loopTickLength();
    if (len === 0) { patternStop(); return; }
    const tickDur = 60 / state.tempo / ticksPerBeat();
    // if the browser throttled us (background tab, load spike), skip
    // ahead rather than firing the missed ticks as a burst
    if (play.nextTime < ctx.currentTime - 0.05) {
      const missed = Math.ceil((ctx.currentTime - play.nextTime) / tickDur);
      play.tick = (play.tick + missed) % len;
      play.nextTime += missed * tickDur;
    }
    while (play.nextTime < ctx.currentTime + 0.06) {
      scheduleTick(play.tick, play.nextTime);
      play.nextTime += tickDur;
      play.tick = (play.tick + 1) % len;
    }
  }, 25);
  updateTransport();
}

function patternStop() {
  const wasOn = play.on;
  play.on = false;
  if (play.timer) { clearInterval(play.timer); play.timer = null; }
  document.body.classList.remove('pattern-playing');
  if (wasOn) {
    // park at the last AUDIBLE tick, not the scheduler's lookahead
    // position — the cancelled in-flight notes replay on resume
    const tickDur = 60 / state.tempo / ticksPerBeat();
    const inFlight = Math.max(0, Math.round((play.nextTime - ctx.currentTime) / tickDur));
    const tpb = ticksPerBeat();
    const len = loopTickLength() || 1;
    const audibleTick = ((play.tick - inFlight) % len + len) % len;
    state.playFrom = Math.floor(audibleTick / tpb) % PATTERN.beats;
    saveState();
  }
  setPlayhead(-1);
  updateTransport();
}

function ensembleStrike(t, key, vel, when) {
  const instName = t.inst;
  const amt = ensembleAmt();

  // the seated bronze: its frozen metal, expressed as cents against
  // the live founding. Re-found the gamelan and old instruments go
  // honestly out of tune; re-filing (in the shed) brings them home.
  let det = 0;
  if (!INSTRUMENTS[instName].percussion) {
    const bronze = (typeof instanceForTrack === 'function') ? instanceForTrack(t) : null;
    if (!bronze) return;   // no bronze seated: the seat is empty, the track silent
    det = instanceDetuneCents(bronze, key);
  }

  if (amt === 0) {
    strike(key, vel, instName, det, Math.max(ctx.currentTime, when));
    return;
  }
  // players get proportionally tighter at speed: never shuffle note order
  const jitterMax = Math.min(ENSEMBLE.timingMs * amt, tickMs() * ENSEMBLE.jitterTickCap);
  const jitter = (Math.random() * 2 - 1) * jitterMax / 1000;
  const v1 = clampVel(vel + (Math.random() * 2 - 1) * ENSEMBLE.velWobble * amt);
  strike(key, v1, instName, det, Math.max(ctx.currentTime, when + jitter));
}

function clampVel(v) { return Math.min(1, Math.max(0.25, v)); }


function scheduleTick(tick, when) {
  const tpb = ticksPerBeat();
  const msUntil = Math.max(0, (when - ctx.currentTime) * 1000);
  const seeMs = msUntil + (typeof outputLatencyMs === 'function' ? outputLatencyMs() : 0);
  setTimeout(() => { if (play.on) setPlayhead(tick); }, seeMs);

  for (const t of state.tracks) {
    if (!isAudible(t)) continue;
    const scale = tpb / t.perBeat;
    if (tick % scale !== 0) continue;
    const idx = (tick / scale) % t.cells.length;
    const cell = t.cells[idx];
    if (!cell || cell === 'rest') continue;
    const key = resolveKey(t.inst, cell);
    if (key === null) continue;
    const vel = t.perBeat === 1 ? 0.9 : 0.75;
    ensembleStrike(t, key, vel, when);
  }

  if (state.gongs && tick % tpb === 0) {
    const beat = tick / tpb;
    const hits = [];
    if (PATTERN.kenongAt.includes(beat)) hits.push('kenong');
    if (PATTERN.kempulAt.includes(beat)) hits.push('kempul');
    if (PATTERN.gongAt === beat) hits.push('gong');
    for (const kind of hits) {
      // the colotomy listens: kenong and kempul match their kenongan's
      // seleh (the player choosing the kettle that fits); the gong
      // speaks the piece's own gong tone
      const deg = kind === 'gong' ? gongToneDegree() : kenonganSelehDegree(Math.floor(beat / 8));
      const pj = (Math.random() * 2 - 1) * ENSEMBLE.punctTimingMs * ensembleAmt() / 1000;
      strikePunct(kind, deg, 0.85, Math.max(ctx.currentTime, when + pj));
      setTimeout(() => { if (play.on) flashPunct(beat); },
        Math.max(0, msUntil + pj * 1000 + (typeof outputLatencyMs === 'function' ? outputLatencyMs() : 0)));
    }
  }
}