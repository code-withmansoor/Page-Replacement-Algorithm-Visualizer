// Run with:  node tests/test_algorithms.js
// Checks the app's algorithms against known textbook results and an independent reference implementation.
const { simulate, parseInput } = require('../js/script.js');
let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('FAIL:', name); } }

// Independent reference implementations (different coding style: sets/lists, no slots)
function refFIFO(r, n) { const q = []; let f = 0; for (const p of r) { if (q.includes(p)) continue; f++; if (q.length === n) q.shift(); q.push(p); } return f; }
function refLRU(r, n) { const l = []; let f = 0; for (const p of r) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); else { f++; if (l.length === n) l.shift(); } l.push(p); } return f; }
function refOPT(r, n) {
  let mem = [], f = 0;
  r.forEach((p, i) => {
    if (mem.includes(p)) return; f++;
    if (mem.length < n) { mem.push(p); return; }
    const dist = mem.map(m => { const j = r.indexOf(m, i + 1); return j < 0 ? 1e9 : j; });
    mem[dist.indexOf(Math.max(...dist))] = p;
  });
  return f;
}

// Known textbook cases: [refs, frames, FIFO, LRU, OPT]
const known = [
  ['7 0 1 2 0 3 0 4 2 3 0 3 2', 3, 10, 9, 7],
  ['7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', 3, 15, 12, 9],
  ['1 2 3 4 1 2 5 1 2 3 4 5', 3, 9, 10, 7],   // Belady: FIFO 3 frames
  ['1 2 3 4 1 2 5 1 2 3 4 5', 4, 10, 8, 6],   // Belady: FIFO 4 frames > 3 frames
  ['1 1 1 1 1', 3, 1, 1, 1],                 // repeated references
  ['1 2 3 4 5', 1, 5, 5, 5],                 // one frame, all distinct
  ['1 1 2 2 1 1', 1, 3, 3, 3],               // one frame with repeats
  ['1 2 3 4 5', 10, 5, 5, 5]                 // more frames than pages
];
known.forEach(([s, n, F, L, O]) => {
  const refs = parseInput(s, String(n)).refs;
  check(s + ' FIFO', simulate('FIFO', refs, n).faults === F);
  check(s + ' LRU', simulate('LRU', refs, n).faults === L);
  check(s + ' OPT', simulate('OPT', refs, n).faults === O);
});

// Random cross-check
for (let t = 0; t < 3000; t++) {
  const len = 1 + Math.floor(Math.random() * 40), n = 1 + Math.floor(Math.random() * 6), mx = 1 + Math.floor(Math.random() * 9);
  const refs = Array.from({ length: len }, () => Math.floor(Math.random() * mx));
  const a = simulate('FIFO', refs, n), b = simulate('LRU', refs, n), c = simulate('OPT', refs, n);
  check('rand FIFO', a.faults === refFIFO(refs, n)); check('rand LRU', b.faults === refLRU(refs, n)); check('rand OPT', c.faults === refOPT(refs, n));
  check('OPT <= FIFO,LRU', c.faults <= a.faults && c.faults <= b.faults);
  [a, b, c].forEach(r => {
    check('hits+faults=total', r.hits + r.faults === len);
    check('ratios sum 100', Math.abs(r.hitRatio + r.faultRatio - 100) < 1e-9);
    r.steps.forEach(s => { check('frames <= n', s.frames.length === n); check('no duplicate pages', new Set(s.frames.filter(x => x !== null)).size === s.frames.filter(x => x !== null).length); check('page in frames', s.frames.includes(s.page)); });
  });
}

// Validation
check('empty refs', parseInput('', '3').errors.length === 1);
check('letters', parseInput('1,a,3', '3').errors.length === 1);
check('negative', parseInput('1,-2,3', '3').errors.length === 1);
check('decimal', parseInput('1,2.5', '3').errors.length === 1);
check('frames 0', parseInput('1,2', '0').errors.length === 1);
check('frames 11', parseInput('1,2', '11').errors.length === 1);
check('frames blank', parseInput('1,2', '').errors.length === 1);
check('frames text', parseInput('1,2', 'x').errors.length === 1);
check('too many', parseInput(Array(61).fill(1).join(','), '3').errors.length === 1);
check('trailing comma ok', parseInput('1, 2, 3,', '3').errors.length === 0);
check('spaces ok', parseInput('1 2   3', '3').refs.length === 3);

console.log(fail === 0 ? 'ALL TESTS PASSED (' + pass + ' checks)' : fail + ' FAILED, ' + pass + ' passed');
process.exit(fail ? 1 : 0);
