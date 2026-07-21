/* ============================================================
   SLENDRO REPERTOIRE — the book: melody presets and kendhangan,
   each with its teaching text. Data only; no machinery.
   ============================================================ */

/* ------------------------------------------------------------
   the strip: a form ruler + one row per track, per gatra
   ------------------------------------------------------------ */


/* ------------------------------------------------------------
   presets: three fundamental balungan shapes, loaded into
   the first track. Cipher notation: 6 1 2 3 5 are the tones,
   '+' raises an octave, '-' lowers one, '.' is a dot.
   ------------------------------------------------------------ */


const PRESETS = [
  {
    id: 'founding', label: 'Founding',
    explain: 'A gongan built as AABA′ — statement, restatement, departure, return. Kenongan land on 5·6·2·6: stable, home, far, home. Lines 1 and 2 share their opening but land differently (the same question, two answers); lines 2 and 4 share their tail (·516), so the return is recognized before it arrives. This is how a melody teaches you its own shape.',
    blurb: 'AABA′ — statement, restatement, departure, return. Kenongan land on 5 · 6 · 2 · 6: stable, home, far, home. Note the shared tail of lines 2 and 4.',
    cipher: '2126 .215 2126 .516 3565 .352 3212 .516',
  },
  {
    id: 'pillars', label: 'Pillars',
    explain: 'Balungan nibani: a dot before every note, tones only on the strong beats — the sparsest legal skeleton. It teaches that a balungan is structure, not tune: with half the notes removed, what remains is pure seleh-plan. Maximum air for the elaborating parts to fill — which is exactly why dense pieces are often notated this way.',
    blurb: 'Nibani — notes only on the strong beats, a dot before each. The sparsest legal balungan: pure structure, maximum air.',
    cipher: '.3.5 .2.5 .3.5 .2.6 .5.3 .5.2 .3.2 .1.6',
  },
  {
    id: 'skylight', label: 'Skylight',
    explain: 'One falling four-note shape entered through three different doors: from 3̇, from 2̇, from 3̇ again landing lower — then a breath, a high cascade, and a stepwise walk home. It teaches motif-and-variation: keep the shape, move the doorway. Octave dots do the work of making the same figure feel like three places.',
    blurb: 'One falling shape through three doors — the same figure from shifting heights, then a climb home. The fairy-fountain move.',
    cipher: '3+653 2+653 3+652 .356 2+1+65 3565 3+653 .216',
  },
  {
    id: 'mlaku', label: 'Mlaku',
    explain: 'The walking style: a note on every beat, moving by step, never leaping. Most of the classical repertoire walks like this — mlaku is the prose of balungan writing. It teaches contour discipline: with leaps forbidden, all expression lives in WHERE the walk turns around, and the turns land on the selehs.',
    blurb: 'Balungan mlaku — the walking style: a note on every beat, always moving by step, never leaping. The workhorse of the repertoire.',
    cipher: '6123 5321 2321 1216 1235 6+535 3212 3216',
  },
  {
    id: 'ngadhal', label: 'Ngadhal',
    explain: '“The lizard”: motion driven by repeated notes — 6656, 1121, 2232. It teaches that repetition is propulsion, not stasis: a doubled tone leans on the next beat harder than a moving one. Notice the repeats always sit early in the gatra, sprinting toward each seleh, never on it.',
    blurb: '“The lizard” — running motion driven by repeated notes: 6656, 1121. Repetition as propulsion; the melody scurries.',
    cipher: '6656 1235 1121 2126 2232 3211 5653 2126',
  },
  {
    id: 'gantung', label: 'Gantung',
    explain: 'Gantungan — hanging: each phrase strikes one tone twice, waits through two dots, then releases into a stepwise walk to the seleh. It teaches tension by waiting: silence after a held tone makes the ear demand resolution. The elaborating parts traditionally fill these hangs — try Banyu Mili over this and hear the water pour into the gaps.',
    blurb: 'Hanging: each phrase holds one tone against silence — 22·· — then releases into a walk to the seleh. Tension by waiting.',
    cipher: '22.. 3532 66.. 5616 55.. 6+535 33.. 2126',
  },
  {
    id: 'padhang', label: 'Padhang–Ulihan',
    explain: 'The tradition’s own phrase logic, in its own words: padhang (“bright/open”) is a gatra ending away from home — a question; ulihan (“returning”) answers it, landing on the resolving tone. Every kenongan here is one Q·A pair: 2123 asks, 2126 answers. This is the concept underneath Founding’s AABA — isolated and repeated until it’s unmissable.',
    blurb: 'Question and answer — the tradition’s own phrase logic: each kenongan pairs a padhang gatra ending away from home with an ulihan gatra that brings it back.',
    cipher: '2123 2126 5653 2165 3231 3212 5321 2126',
  },
  {
    id: 'summit', label: 'Summit',
    explain: 'One arc across the whole gongan: climb by step to the peak (1̇) at the midpoint, then descend home to 6. It teaches contour as form — the shape of the entire cycle, not the phrase, carries the meaning. Also range discipline: the melody stays within the saron’s true compass (6 to 1̇), written to the instrument rather than folded into it.',
    blurb: 'One arc across the whole gongan: climb to the peak at 1̇ by the halfway gong-tone, then descend home. Contour as form.',
    cipher: '6123 5653 356+1+ 6+56+1+ 6+535 3235 3212 1216',
  },
  {
    id: 'sanga', label: 'Sanga',
    blurb: 'A pathet study: home is 5. The melody orbits 5 and 1 and lands its gong on 5.',
    explain: 'Slendro has three modes — pathet — and the difference is pure behavior, not tuning: which tones you land on, hang on, avoid. This piece lives in pathet sanga: home is 5, the strong ally is 1, and every kenongan lands on one or the other. Same five tones as every other preset; a different gravity. Traditionally the mode of the deep middle of the night.',
    cipher: '5612 1651 2165 6165 2216 5561 2161 2165',
  },
  {
    id: 'manyura', label: 'Manyura',
    blurb: 'A pathet study: home is 3, ally 6, sitting a step higher in the register.',
    explain: 'Pathet manyura: home is 3 with 6 as its ally — effectively sanga shifted one step up, and you can hear the whole piece sit higher for it. In the wayang night, manyura is the mode of approaching dawn: same instruments, same tuning, brighter gravity. Compare its ending against Sanga back-to-back — two different homes, both perfectly final.',
    cipher: '3532 3126 6123 6523 3561+ 6+536 2321 6123',
  },
  {
    id: 'loro', label: 'Loro',
    blurb: 'The outlier: a gongan landing on 2 — home is wherever you insist.',
    explain: 'Loro means “two.” Gong tone 2 is the least common landing in the repertoire, which makes it the purest demonstration of the deep rule: in an even-stepped scale NO tone is acoustically home — home is manufactured by behavior alone. This melody teaches 2-as-home from its first gatra, so by the gong the ear fully believes it. Resolution is a habit the piece installs in you.',
    cipher: '2321 6535 3565 3532 1235 6+516 3216 1232',
  },
  {
    id: 'balabak', label: 'Balabak', laras: 'pelog',
    blurb: 'Ladrang Blabak (Balabak), pélog pathet lima — the ompak, one gongan.',
    explain: 'The piece itself: the ompak (main cycle) of Ladrang Blabak — also spelled Balabak — in pélog pathet lima. Its gong is LOW TONE 6: the tumbuk, the one pitch both tunings share — so this gongan ends on the exact Hz your slendro anchor stands on. The ompak leans hard on tone 4 (·6̲5̲4̲, 2̲4̲6̲5̲): that ~270-cent lurch into 4 is the “is that a wrong note? no, that’s pélog” moment, struck from the very first gatra. No 7 anywhere here — lima’s avoidance — but in performance the singers’ ngelik section (three more gongan, beyond this grid) brings the 7s in ringing pairs and even gongs on 3: subsets are tendencies the piece spends elsewhere. A solo buka leads in; this cycle is what everything else decorates.',
    cipher: '. 6-5-4- 2-4-6-5- 11.. 2321 5-6-15- 6-121 3212 .126-',
  },
];


/* kendhangan presets: the drum leads. Track 5 at x2.
   letters: b = dah (low), d = tong (soft mid), t = tak (slap) */

const DRUM_PRESETS = [
  { id: 'lampah', label: 'Lampah', inst: 'kendhang',
    explain: 'The walking groove — kendhangan for ordinary time. The pattern is keyed to the FORM, not the melody: sparse through the first kenongan (the cycle settling in), a steady figure through the middle, then busier strokes gathering toward the gong. The drum’s job is to make the gongan’s geography audible — you should be able to hear where you are in the cycle with your eyes closed.',
    blurb: 'Lampah — the walking groove: sparse first kenongan, steady middle, busier into the gong. The calm two-drum feel.',
    cipher: '.t..bt...tb...d. .t..bt...tb.ttb. .t..bt...tb.ttb. .tt.btt..tbtttb.' },
  { id: 'sirep', label: 'Sirep', inst: 'kendhang',
    explain: 'Sirep means “hush”: in performance the drummer signals the whole ensemble to drop to a whisper — traditionally so a narrator or singer can be heard. Strokes retreat to the strong beats only; everything between is held back. It teaches that the drum controls DYNAMICS, not just time: the same gongan under sirep is a different room.',
    blurb: 'Sirep — the hush: strokes only on the strong beats, everything held back. For under quiet passages.',
    cipher: 'b...t...b...t... b...t...d...t... b...t...b...t... b...t..tb.d.ttb.' },
  { id: 'seseg', label: 'Seseg', inst: 'kendhang',
    explain: 'Seseg is the drive — the drummer pressing the ensemble forward, traditionally to lift intensity or approach an ending. Dense, insistent, nearly every half-beat filled. Heard against Lampah it teaches the kendhang’s real authority: nothing else changed, yet the whole ensemble leans in. The drum is called pamurba irama — the leader of time — for exactly this.',
    blurb: 'Seseg — the drive: dense, insistent, pushing the ensemble forward. The drum telling everyone to lean in.',
    cipher: 'bt.tbt.tbt.tbtd. bt.tbt.tbt.tbtd. bt.tbt.tbt.tbtd. btttbtttbdttbtb.' },
];