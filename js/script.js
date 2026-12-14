/* Page Replacement Algorithm Visualizer
   Algorithms: FIFO, LRU, Optimal. Vanilla JavaScript, no backend. */
(function (root) {
  'use strict';

  var ALGO_NAMES = { FIFO: 'FIFO', LRU: 'LRU', OPT: 'Optimal' };
  var MAX_REFS = 60, MAX_FRAMES = 10, MAX_PAGE = 999;

  /* ---------- Input parsing and validation ---------- */
  function parseInput(refText, frameText) {
    var errors = [], refs = [], frames = NaN;
    var txt = String(refText == null ? '' : refText).trim();
    if (!txt) {
      errors.push('Page reference string is empty. Enter numbers such as: 7, 0, 1, 2, 0, 3');
    } else {
      var tokens = txt.split(/[\s,]+/).filter(function (t) { return t !== ''; });
      var bad = tokens.filter(function (t) { return !/^\d+$/.test(t); });
      if (bad.length) {
        errors.push('Invalid value(s) in reference string: "' + bad.slice(0, 5).join('", "') +
          '". Use only non-negative whole numbers separated by commas or spaces.');
      } else {
        refs = tokens.map(Number);
        if (refs.length > MAX_REFS) errors.push('Too many references (' + refs.length + '). Maximum allowed is ' + MAX_REFS + '.');
        if (refs.some(function (p) { return p > MAX_PAGE; })) errors.push('Page numbers must not exceed ' + MAX_PAGE + '.');
      }
    }
    var ft = String(frameText == null ? '' : frameText).trim();
    if (!ft) errors.push('Number of frames is required.');
    else if (!/^\d+$/.test(ft)) errors.push('Number of frames must be a whole number (for example 3).');
    else {
      frames = Number(ft);
      if (frames < 1 || frames > MAX_FRAMES) errors.push('Number of frames must be between 1 and ' + MAX_FRAMES + '.');
    }
    return { errors: errors, refs: refs, frames: frames };
  }

  /* ---------- Core algorithm engine ---------- */
  function simulate(algo, refs, n) {
    var frames = new Array(n).fill(null);
    var loadedAt = {}, usedAt = {}, steps = [], hits = 0, faults = 0;

    refs.forEach(function (page, i) {
      var step = { index: i, page: page, hit: false, replaced: null, slot: -1, explain: '' };
      var slot = frames.indexOf(page);
      if (slot !== -1) {
        hits++; step.hit = true; step.slot = slot; usedAt[page] = i;
        step.explain = 'Page ' + page + ' is already in frame ' + (slot + 1) + '. Page HIT, nothing is replaced.' +
          (algo === 'LRU' ? ' Its recent-use time is updated.' : '') +
          (algo === 'FIFO' ? ' FIFO order does not change on a hit.' : '');
      } else {
        faults++;
        var empty = frames.indexOf(null);
        if (empty !== -1) {
          slot = empty;
          step.explain = 'Page ' + page + ' is not in memory. Page FAULT. A frame is empty, so it is loaded into frame ' + (slot + 1) + '.';
        } else {
          var victim = null, bestKey = null, reason = '';
          for (var k = 0; k < n; k++) {
            var p = frames[k], key, info;
            if (algo === 'FIFO') { key = loadedAt[p]; info = key; }
            else if (algo === 'LRU') { key = usedAt[p]; info = key; }
            else {
              var next = Infinity;
              for (var j = i + 1; j < refs.length; j++) { if (refs[j] === p) { next = j; break; } }
              key = -next; info = next; // larger next use = better victim
            }
            // ties (only possible for Optimal, never-used pages) go to the page loaded earliest
            var better = bestKey === null || key < bestKey ||
              (key === bestKey && loadedAt[p] < loadedAt[frames[victim]]);
            if (better) { bestKey = key; victim = k; reason = info; }
          }
          var old = frames[victim];
          slot = victim; step.replaced = old;
          var why;
          if (algo === 'FIFO') why = 'Page ' + old + ' entered memory first (step ' + (reason + 1) + ') so FIFO removes it';
          else if (algo === 'LRU') why = 'Page ' + old + ' is the least recently used (last used at step ' + (reason + 1) + ') so LRU removes it';
          else why = reason === Infinity ? 'Page ' + old + ' is never used again so Optimal removes it'
            : 'Page ' + old + ' is used farthest in the future (next at step ' + (reason + 1) + ') so Optimal removes it';
          step.explain = 'Page ' + page + ' is not in memory and all frames are full. Page FAULT. ' + why + '. Page ' + page + ' is loaded into frame ' + (slot + 1) + '.';
        }
        frames[slot] = page; step.slot = slot; loadedAt[page] = i; usedAt[page] = i;
      }
      step.frames = frames.slice();
      steps.push(step);
    });

    var total = refs.length;
    return {
      algo: algo, name: ALGO_NAMES[algo], steps: steps, total: total, hits: hits, faults: faults,
      hitRatio: total ? hits / total * 100 : 0, faultRatio: total ? faults / total * 100 : 0
    };
  }

  var api = { parseInput: parseInput, simulate: simulate, ALGO_NAMES: ALGO_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;
  root.PageSim = api;

  /* ---------- UI ---------- */
  var SAMPLE = '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2';
  var state = { results: [], active: 0, cur: -1, timer: null, refs: [], n: 0 };
  var charts = { fault: null, ratio: null };
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (x) { return x.toFixed(2) + '%'; };

  function showError(msgs) {
    var b = $('errorBox');
    if (!msgs.length) { b.classList.add('d-none'); b.innerHTML = ''; return; }
    b.innerHTML = '<i class="bi bi-exclamation-triangle-fill me-2"></i><b>Please fix the following:</b><ul class="mb-0">' +
      msgs.map(function (m) { return '<li>' + m.replace(/</g, '&lt;') + '</li>'; }).join('') + '</ul>';
    b.classList.remove('d-none');
  }

  function renderTable(res, cur) {
    var n = state.n, s = res.steps, h = '<table class="sim-table"><tbody>';
    function cls(i) { return i > cur ? ' future-col' : (i === cur ? ' cur-col' : ''); }
    h += '<tr><th class="rowhead">Step</th>' + s.map(function (st, i) { return '<th class="col' + cls(i) + '" data-step="' + i + '" title="Go to step ' + (i + 1) + '">' + (i + 1) + '</th>'; }).join('') + '</tr>';
    h += '<tr><th class="rowhead">Page Reference</th>' + s.map(function (st, i) { return '<td class="cell' + cls(i) + '"><b>' + st.page + '</b></td>'; }).join('') + '</tr>';
    for (var f = 0; f < n; f++) {
      h += '<tr><th class="rowhead">Frame ' + (f + 1) + '</th>';
      h += s.map(function (st, i) {
        if (i > cur) return '<td class="empty' + cls(i) + '">·</td>';
        var v = st.frames[f];
        if (v === null) return '<td class="empty' + cls(i) + '">–</td>';
        return '<td class="cell' + (!st.hit && st.slot === f ? ' new' : '') + cls(i) + '">' + v + '</td>';
      }).join('') + '</tr>';
    }
    h += '<tr><th class="rowhead">Status</th>' + s.map(function (st, i) {
      if (i > cur) return '<td class="status future' + cls(i) + '">?</td>';
      return '<td class="status ' + (st.hit ? 'hit' : 'fault') + cls(i) + '">' + (st.hit ? 'HIT' : 'FAULT') + '</td>';
    }).join('') + '</tr>';
    h += '<tr><th class="rowhead">Replaced</th>' + s.map(function (st, i) {
      return '<td class="cell' + cls(i) + '">' + (i <= cur && st.replaced !== null ? st.replaced : '') + '</td>';
    }).join('') + '</tr>';
    return h + '</tbody></table>';
  }

  function renderTabs() {
    $('algoTabs').innerHTML = state.results.map(function (r, i) {
      return '<li class="nav-item"><button class="nav-link' + (i === state.active ? ' active' : '') + '" data-tab="' + i + '">' + r.name + '</button></li>';
    }).join('');
  }

  function renderStep() {
    var r = state.results[state.active], cur = state.cur, box = $('stepInfo');
    $('simTable').innerHTML = renderTable(r, cur);
    if (cur < 0) {
      box.className = 'step-info';
      box.innerHTML = '<b>' + r.name + '</b> ready. Press <b>Next</b> or <b>Play</b> to start. ' + r.total + ' references, ' + state.n + ' frame(s).';
    } else {
      var st = r.steps[cur], hits = 0, faults = 0;
      for (var i = 0; i <= cur; i++) { if (r.steps[i].hit) hits++; else faults++; }
      box.className = 'step-info ' + (st.hit ? 'hit' : 'fault');
      box.innerHTML = '<div class="d-flex flex-wrap justify-content-between gap-2"><b>Step ' + (cur + 1) + ' of ' + r.total + ' &mdash; Page reference: ' + st.page + '</b>' +
        '<span class="badge badge-status ' + (st.hit ? 'bg-success' : 'bg-danger') + '">' + (st.hit ? 'PAGE HIT' : 'PAGE FAULT') + '</span></div>' +
        '<div class="mt-1">Frames: <b>[ ' + st.frames.map(function (v) { return v === null ? '–' : v; }).join(' | ') + ' ]</b>' +
        (st.replaced !== null ? ' &nbsp; Replaced: <b>' + st.replaced + '</b>' : '') +
        ' &nbsp; <span class="text-muted">Hits so far: ' + hits + ', Faults so far: ' + faults + '</span></div>' +
        '<div class="mt-1">' + st.explain + '</div>';
    }
    var c = document.querySelector('#simTable .cur-col');
    if (c && c.scrollIntoView) { var wrap = $('simTable').parentElement; wrap.scrollLeft = Math.max(0, c.offsetLeft - wrap.clientWidth / 2); }
    $('prevBtn').disabled = cur < 0;
    $('firstBtn').disabled = cur < 0;
    $('nextBtn').disabled = cur >= r.total - 1;
  }

  function stop() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
  function go(i) { var t = state.results[state.active].total; state.cur = Math.max(-1, Math.min(t - 1, i)); renderStep(); }
  function play() {
    stop();
    var t = state.results[state.active].total;
    if (state.cur >= t - 1) state.cur = -1;
    var delay = [1600, 1200, 850, 500, 250][Number($('speedRange').value) - 1];
    state.timer = setInterval(function () {
      if (state.cur >= t - 1) { stop(); return; }
      go(state.cur + 1);
      if (state.cur >= t - 1) stop();
    }, delay);
  }

  function renderResults() {
    var rs = state.results, minF = Math.min.apply(null, rs.map(function (r) { return r.faults; }));
    var compare = rs.length > 1;
    $('summaryTable').innerHTML = '<thead class="table-light"><tr><th>Algorithm</th><th>Total References</th><th>Page Hits</th><th>Page Faults</th><th>Hit Ratio</th><th>Fault Ratio</th></tr></thead><tbody>' +
      rs.map(function (r) {
        return '<tr><td><b>' + r.name + '</b>' + (compare && r.faults === minF ? '<span class="winner-tag"><i class="bi bi-trophy-fill"></i> Fewest faults</span>' : '') + '</td><td>' + r.total +
          '</td><td class="text-success fw-semibold">' + r.hits + '</td><td class="text-danger fw-semibold">' + r.faults + '</td><td>' + fmt(r.hitRatio) + '</td><td>' + fmt(r.faultRatio) + '</td></tr>';
      }).join('') + '</tbody>';

    var banner = $('winnerBanner');
    if (compare) {
      var best = rs.filter(function (r) { return r.faults === minF; }).map(function (r) { return r.name; });
      banner.innerHTML = '<i class="bi bi-trophy-fill me-2"></i>' + (best.length === 1
        ? '<b>' + best[0] + '</b> produced the fewest page faults (' + minF + ') for this input.'
        : '<b>' + best.join(' and ') + '</b> tied for the fewest page faults (' + minF + ') for this input.') +
        ' This result applies only to this reference string and frame count; no algorithm is best for every input.';
      banner.classList.remove('d-none');
    } else banner.classList.add('d-none');

    destroyCharts();
    $('chartRow').classList.toggle('d-none', !compare);
    $('allTables').innerHTML = '';
    if (compare) {
      var colors = { FIFO: '#4f46e5', LRU: '#0ea5e9', OPT: '#16a34a' };
      var labels = rs.map(function (r) { return r.name; });
      charts.fault = new Chart($('faultChart'), {
        type: 'bar',
        data: { labels: labels, datasets: [{ label: 'Page Faults', data: rs.map(function (r) { return r.faults; }), backgroundColor: rs.map(function (r) { return colors[r.algo]; }), borderRadius: 8 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'Page Faults' } } } }
      });
      charts.ratio = new Chart($('ratioChart'), {
        type: 'bar',
        data: { labels: labels, datasets: [
          { label: 'Hit Ratio %', data: rs.map(function (r) { return +r.hitRatio.toFixed(2); }), backgroundColor: '#16a34a', borderRadius: 6 },
          { label: 'Fault Ratio %', data: rs.map(function (r) { return +r.faultRatio.toFixed(2); }), backgroundColor: '#dc2626', borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } } }
      });
      $('allTables').innerHTML = '<h4 class="section-title"><i class="bi bi-table"></i> Execution Tables (All Algorithms)</h4>' + rs.map(function (r) {
        return '<div class="card shadow-sm border-0 mb-3"><div class="card-body"><h5 class="mini-table-title mt-0">' + r.name + ' &mdash; ' + r.faults + ' faults, ' + r.hits + ' hits</h5><div class="table-responsive">' + renderTable(r, Infinity) + '</div></div></div>';
      }).join('');
    }
    $('resultsEmpty').classList.add('d-none');
    $('resultsArea').classList.remove('d-none');

    $('ovRefs').textContent = state.refs.length; $('ovFrames').textContent = state.n; $('ovAlgos').textContent = rs.length;
    var bestNames = rs.filter(function (r) { return r.faults === minF; }).map(function (r) { return r.name; });
    $('ovBest').textContent = compare ? bestNames.join(' / ') : rs[0].faults + ' faults';
  }

  function destroyCharts() {
    ['fault', 'ratio'].forEach(function (k) { if (charts[k]) { charts[k].destroy(); charts[k] = null; } });
  }

  function run() {
    stop();
    var p = parseInput($('refInput').value, $('frameInput').value);
    showError(p.errors);
    if (p.errors.length) return;
    var sel = $('algoSelect').value, list = sel === 'ALL' ? ['FIFO', 'LRU', 'OPT'] : [sel];
    state.refs = p.refs; state.n = p.frames;
    state.results = list.map(function (a) { return simulate(a, p.refs, p.frames); });
    state.active = 0; state.cur = -1;
    $('vizArea').classList.remove('d-none');
    renderTabs(); renderStep(); renderResults();
    $('vizArea').scrollIntoView({ behavior: 'smooth' });
  }

  function reset() {
    stop(); destroyCharts();
    $('refInput').value = ''; $('frameInput').value = 3; $('algoSelect').value = 'ALL';
    showError([]);
    state = { results: [], active: 0, cur: -1, timer: null, refs: [], n: 0 };
    $('vizArea').classList.add('d-none');
    $('resultsArea').classList.add('d-none'); $('resultsEmpty').classList.remove('d-none');
    ['ovRefs', 'ovFrames', 'ovAlgos'].forEach(function (i) { $(i).textContent = 0; });
    $('ovBest').textContent = '—';
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('runBtn').addEventListener('click', run);
    $('resetBtn').addEventListener('click', reset);
    $('sampleBtn').addEventListener('click', function () {
      $('refInput').value = SAMPLE; $('frameInput').value = 3; $('algoSelect').value = 'ALL'; showError([]);
    });
    $('refInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    $('nextBtn').addEventListener('click', function () { stop(); go(state.cur + 1); });
    $('prevBtn').addEventListener('click', function () { stop(); go(state.cur - 1); });
    $('firstBtn').addEventListener('click', function () { stop(); go(-1); });
    $('playBtn').addEventListener('click', play);
    $('pauseBtn').addEventListener('click', stop);
    $('speedRange').addEventListener('input', function () { if (state.timer) play(); });
    $('algoTabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]'); if (!b) return;
      stop(); state.active = Number(b.dataset.tab); renderTabs(); renderStep();
    });
    $('simTable').addEventListener('click', function (e) {
      var t = e.target.closest('[data-step]'); if (!t) return;
      stop(); go(Number(t.dataset.step));
    });
    $('refInput').value = ''; $('frameInput').value = 3;
  });
})(typeof window !== 'undefined' ? window : this);
