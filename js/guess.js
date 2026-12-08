/* Sobercade: Guess the Story. A few facts from one of the videos, four titles to pick from. After every answer
   there is a link to watch that video. Questions live in data/guess.json; titles come from data/videos.json. */
(function () {
  var root = document.getElementById('gs'); if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var qs = [], titles = {}, round = [], i = 0, score = 0, shown = 1, locked = false, mode = 'random', loaded = false;
  var BEST = 'ss-guess-best';
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }
  function seeded(seed) { var s = seed; return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  function shuffle(a, rnd) { a = a.slice(); for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(rnd() * (j + 1)), t = a[j]; a[j] = a[k]; a[k] = t; } return a; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function clean(t) { return (t || '').replace(/\s+/g, ' ').trim(); }

  function load() {
    if (loaded) return Promise.resolve();
    return Promise.all([fetch('data/guess.json').then(function (r) { return r.json(); }), fetch('data/videos.json').then(function (r) { return r.json(); })]).then(function (r) {
      (r[1].videos || []).forEach(function (v) { titles[v.id] = v.title; });
      qs = (r[0].questions || []).filter(function (q) { return titles[q.v]; }); loaded = true;
    });
  }
  function start(m) {
    mode = m; var rnd = m === 'daily' ? seeded(Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))) : Math.random;
    round = shuffle(qs, rnd).slice(0, m === 'daily' ? 5 : 10); i = 0; score = 0; draw();
  }
  function menu() {
    root.querySelector('.gq-body').textContent = '';
    var b = root.querySelector('.gq-body'), best = store(BEST) || 0;
    b.appendChild(el('h3', '', 'Can you guess the story?'));
    b.appendChild(el('p', '', 'You get a few facts from one of my videos and four titles to pick from. Fewer clues means more points. After each answer there is a button to watch the video.'));
    var row = el('div', 'gq-row');
    var a = el('button', 'btn', 'Random 10'), d = el('button', 'btn', 'Daily 5'); a.type = d.type = 'button';
    a.addEventListener('click', function () { start('random'); }); d.addEventListener('click', function () { start('daily'); });
    row.appendChild(a); row.appendChild(d); b.appendChild(row);
    if (best) b.appendChild(el('p', 'gq-small', 'Your best: ' + best + ' points'));
    $('gq-score').textContent = '0'; $('gq-q').textContent = '';
  }
  function draw() {
    var q = round[i], b = root.querySelector('.gq-body'); b.textContent = ''; shown = 1; locked = false;
    $('gq-score').textContent = String(score); $('gq-q').textContent = (i + 1) + ' of ' + round.length;
    var clues = el('ol', 'gq-clues'); b.appendChild(clues);
    function paint() {
      clues.textContent = '';
      q.clues.slice(0, shown).forEach(function (c) { clues.appendChild(el('li', '', c)); });
      more.hidden = locked || shown >= q.clues.length;
      more.textContent = 'Another clue (worth ' + Math.max(1, q.clues.length - shown) + ' points if right)';
    }
    var more = el('button', 'btn gq-more'); more.type = 'button'; more.addEventListener('click', function () { if (locked) return; shown++; paint(); });
    b.appendChild(more);
    var others = Object.keys(titles).filter(function (id) { return id !== q.v && qs.some(function (x) { return x.v === id; }); });
    var picks = shuffle(others, Math.random).slice(0, 3); picks.push(q.v); picks = shuffle(picks, Math.random);
    var box = el('div', 'gq-choices'); b.appendChild(box);
    var fb = el('div', 'gq-fb'); fb.setAttribute('role', 'status'); fb.setAttribute('aria-live', 'polite'); b.appendChild(fb);
    picks.forEach(function (id) {
      var c = el('button', 'gq-choice', clean(titles[id])); c.type = 'button';
      c.addEventListener('click', function () {
        if (locked) return; locked = true; more.hidden = true;
        var ok = id === q.v, pts = ok ? Math.max(1, q.clues.length - shown + 1) : 0; score += pts; $('gq-score').textContent = String(score);
        [].forEach.call(box.children, function (x) { x.disabled = true; if (x.textContent === clean(titles[q.v])) x.classList.add('right'); });
        if (!ok) c.classList.add('wrong');
        shown = q.clues.length; paint(); more.hidden = true;
        fb.textContent = ''; fb.appendChild(el('p', 'gq-verdict ' + (ok ? 'ok' : 'no'), ok ? 'Right! +' + pts + (pts === 1 ? ' point' : ' points') : 'Not this time.'));
        fb.appendChild(el('p', 'gq-ans', 'The story: ' + clean(titles[q.v])));
        var row = el('div', 'gq-row'), w = el('button', 'btn gq-watch', 'Watch this video'), n = el('button', 'btn', i + 1 < round.length ? 'Next' : 'See my score');
        w.type = n.type = 'button';
        w.addEventListener('click', function () { if (window.SS && SS.openPlayer) SS.openPlayer({ id: q.v, title: titles[q.v] }); else window.open('https://www.youtube.com/watch?v=' + q.v, '_blank', 'noopener'); });
        n.addEventListener('click', function () { i++; if (i < round.length) draw(); else finish(); });
        row.appendChild(w); row.appendChild(n); fb.appendChild(row);
        setTimeout(function () { try { n.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }, 80);
      });
      box.appendChild(c);
    });
    paint();
  }
  function finish() {
    var b = root.querySelector('.gq-body'); b.textContent = '';
    var max = round.reduce(function (s, q) { return s + q.clues.length; }, 0), best = store(BEST) || 0;
    if (mode === 'random' && score > best) { store(BEST, score); best = score; }
    b.appendChild(el('h3', '', 'You scored ' + score + ' out of ' + max));
    b.appendChild(el('p', '', mode === 'daily' ? 'That was today’s Daily 5. A new one tomorrow.' : 'Your best Random 10 is ' + best + '.'));
    var row = el('div', 'gq-row'), again = el('button', 'btn', 'Play again'), m = el('button', 'btn', 'Menu'); again.type = m.type = 'button';
    again.addEventListener('click', function () { start(mode); }); m.addEventListener('click', menu);
    row.appendChild(again); row.appendChild(m); b.appendChild(row);
    $('gq-q').textContent = '';
  }
  document.addEventListener('ss:cvgame', function (e) { if (e.detail === 'gs') load().then(function () { if (!round.length || !root.querySelector('.gq-body').children.length) menu(); }).catch(function () { root.querySelector('.gq-body').textContent = 'Could not load the questions. Try again in a moment.'; }); });
})();
