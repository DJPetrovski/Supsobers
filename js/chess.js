/* Sobercade: Sober Chess. Play the computer (four levels) or a friend on one screen. Custom pieces, a different
   cinematic takedown for each type of piece, and a big celebration when a pawn gets promoted.
   Rules and search live in chess-engine.js. */
(function () {
  var E = window.SSChess, root = document.getElementById('cxg');
  if (!E || !root) return;
  var body = root.querySelector('.cx-body');
  var SAVE = 'ss-chess', STATS = 'ss-chess-stats', PREF = 'ss-chess-pref';
  var NAMES = { 1: 'Happy Hour', 2: 'Buzzed', 3: 'Sober', 4: 'Stone Cold Sober' };
  var BLURB = { 1: 'Easy. Makes some silly moves.', 2: 'Casual. Sees a couple of moves ahead.', 3: 'Solid club player.', 4: 'Hard. Thinks deep and rarely slips.' };
  var PNAME = { 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen' };
  var S = { pos: null, snaps: [], moves: [], sans: [], mode: 'ai', side: 1, level: 2, flip: false, sel: -1, targets: [], last: null, busy: false, over: null, cine: true, sound: true, hint: null, cap: { w: [], b: [] }, started: false };
  var el = {};
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- the pieces: drawn here, one silhouette each, bone for white and obsidian for black ---------- */
  var F = 'style="fill:var(--pf);stroke:var(--ps);stroke-width:1.4;stroke-linejoin:round"', D = 'style="fill:none;stroke:var(--pd);stroke-width:1.3;stroke-linecap:round"', G = 'style="fill:var(--pg)"';
  var BASE = '<path ' + F + ' d="M11 33.5h23v3.5H11z"/><path ' + F + ' d="M9.5 37h26v3.5h-26z"/>';
  var SPRITE = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<symbol id="cxp1" viewBox="0 0 45 45"><circle ' + F + ' cx="22.5" cy="12.5" r="5.8"/><path ' + F + ' d="M18.5 18.2Q22.5 16.2 26.5 18.2L25 22.2Q31 26 31 33.5H14Q14 26 20 22.2z"/><path ' + D + ' d="M19.5 28q3 1.8 6 0"/>' + BASE + '</symbol>' +
    '<symbol id="cxp2" viewBox="0 0 45 45"><path ' + F + ' d="M12 33.5C11.5 26 15 22 18 19.5 15.5 19.5 13 21 11 23.5 9.5 22 11 18 14 15 15.5 10.5 19 7 24 6L25 2.8 28 6.5C34 8.5 36.5 14 36 22 35.5 27 33.5 30 33.5 33.5z"/><circle ' + G + ' cx="26.5" cy="12.5" r="1.5"/><path ' + D + ' d="M25.5 7.5C22.5 12.5 22.5 18.5 19.5 22M12.5 22.5l2.5-1.5"/>' + BASE.replace('M11 33.5', 'M10 33.5').replace('h23v3.5', 'h25v3.5') + '</symbol>' +
    '<symbol id="cxp3" viewBox="0 0 45 45"><path ' + F + ' d="M22.5 5C29 11 31.5 16.5 28.8 21 27.8 23 27.3 24.3 27.3 26H17.7C17.7 24.3 17.2 23 16.2 21 13.5 16.5 16 11 22.5 5z"/><circle ' + F + ' cx="22.5" cy="5" r="2"/><path ' + D + ' d="M20.3 15.5l4.2 4"/><path ' + F + ' d="M15 26h15v3.3H15z"/><path ' + F + ' d="M17 29.3h11l3 4.2H14z"/>' + BASE + '</symbol>' +
    '<symbol id="cxp4" viewBox="0 0 45 45"><path ' + F + ' d="M12 8h5v3.8h3.5V8h4v3.8H28V8h5v9.5H12z"/><path ' + F + ' d="M14.2 17.5h16.6l-1.4 4H15.6z"/><path ' + F + ' d="M15.6 21.5h13.8l2 12h-17.8z"/><path ' + D + ' d="M13.5 13.5h18"/>' + BASE + '</symbol>' +
    '<symbol id="cxp5" viewBox="0 0 45 45"><path ' + F + ' d="M9 14l4 8 2.5-13 3.5 10 3.5-12 3.5 12 3.5-10 2.5 13 4-8-4.5 19.5h-26z"/><circle ' + F + ' cx="9" cy="13" r="2"/><circle ' + F + ' cx="15.5" cy="8.5" r="2"/><circle ' + F + ' cx="22.5" cy="6.5" r="2"/><circle ' + F + ' cx="29.5" cy="8.5" r="2"/><circle ' + F + ' cx="36" cy="13" r="2"/><path ' + D + ' d="M14 29h17"/>' + BASE + '</symbol>' +
    '<symbol id="cxp6" viewBox="0 0 45 45"><path ' + F + ' d="M20.8 2.5h3.4v3.2h3.2v3.4h-3.2v3.3h-3.4V9.1h-3.2V5.7h3.2z"/><path ' + F + ' d="M14 33.5C12.8 25 16 16.5 22.5 14.5 29 16.5 32.2 25 31 33.5z"/><path ' + F + ' d="M12.5 27.5h20v4h-20z"/><path ' + D + ' d="M18 20c2.5 -1.8 6.5 -1.8 9 0"/>' + BASE + '</symbol>' +
    '</defs></svg>';
  function glyph(v, cls) { var t = Math.abs(v); return '<svg viewBox="0 0 45 45" class="cx-svg ' + (cls || '') + '"><use href="#cxp' + t + '"/></svg>'; }

  /* ---------- sound: everything is synthesised, nothing to download ---------- */
  var ac = null;
  function ctx() { if (!S.sound) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; }
  function tone(f, d, type, g, to, when) { var c = ctx(); if (!c) return; var t = c.currentTime + (when || 0), o = c.createOscillator(), a = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(g || .2, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(c.destination); o.start(t); o.stop(t + d + .02); }
  function noise(d, fr, g, type, when) { var c = ctx(); if (!c) return; var t = c.currentTime + (when || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0), i; for (i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); var s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; f.type = type || 'lowpass'; f.frequency.value = fr; a.gain.value = g || .3; s.connect(f); f.connect(a); a.connect(c.destination); s.start(t); }
  var SND = {
    move: function () { tone(220, .07, 'triangle', .12, 140); },
    gun: function () { noise(.35, 2800, .55); tone(120, .25, 'sine', .4, 40); },
    stab: function () { noise(.12, 3500, .25, 'highpass'); tone(300, .1, 'sawtooth', .12, 90, .05); noise(.1, 700, .3, 'lowpass', .12); },
    kick: function () { tone(160, .18, 'sine', .4, 50); tone(500, .3, 'square', .08, 900, .12); noise(.1, 900, .3); },
    slam: function () { tone(90, .5, 'sine', .6, 28); noise(.5, 600, .5); },
    choke: function () { var i; for (i = 0; i < 10; i++) tone(90 + (i % 2) * 25, .06, 'sawtooth', .1, 0, i * .06); },
    boom: function () { noise(.9, 900, .7); tone(70, .8, 'sine', .6, 25); },
    fan: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, .35, 'square', .09, 0, i * .09); tone(f * 2, .3, 'triangle', .05, 0, i * .09); }); },
    over: function () { [392, 330, 262].forEach(function (f, i) { tone(f, .3, 'triangle', .15, 0, i * .18); }); }
  };

  /* ---------- game state ---------- */
  function fresh(opts) {
    S.mode = opts.mode; S.side = opts.side; S.level = opts.level; S.pos = E.fromFen(E.START); S.snaps = [E.START]; S.moves = []; S.sans = []; S.sel = -1; S.targets = []; S.last = null; S.over = null; S.busy = false; S.cap = { w: [], b: [] }; S.hint = null; S.started = true;
    S.flip = S.mode === 'ai' ? S.side === -1 : false;
  }
  function save() { store(SAVE, { mode: S.mode, side: S.side, level: S.level, moves: S.moves.map(E.uci) }); }
  function load() {
    var d = store(SAVE); if (!d || !d.moves) return false;
    fresh(d); var i, m;
    for (i = 0; i < d.moves.length; i++) { m = E.parseUci(S.pos, d.moves[i]); if (!m) break; apply(m, true); }
    S.over = E.status(S.pos, keys()); S.over = S.over.over ? S.over : null; return true;
  }
  function keys() { return S.snaps.map(function (f) { return f.split(' ').slice(0, 4).join(' '); }); }
  function apply(m, silent) {
    var p = S.pos, f = E.from(m), t = E.to(m), fl = E.flag(m), cap = p.b[t], us = p.turn;
    if (fl === 2) cap = p.b[t + (us === 1 ? 8 : -8)];
    S.sans.push(E.san(p, m)); E.make(p, m); S.moves.push(m); S.snaps.push(E.toFen(p)); S.last = [f, t];
    if (cap) (cap > 0 ? S.cap.w : S.cap.b).push(Math.abs(cap));
  }
  function result() { return E.status(S.pos, keys()); }

  /* ---------- building the screen ---------- */
  function menu() {
    S.started = false; body.textContent = ''; body.innerHTML = SPRITE;
    var wrap = mk('div', 'cx-menu'); body.appendChild(wrap);
    var pref = store(PREF) || { mode: 'ai', side: 1, level: 2 };
    wrap.appendChild(mk('h3', '', 'Sober Chess'));
    wrap.appendChild(mk('p', 'cx-sub', 'Real chess, with some bite. Every capture is a different little takedown.'));
    var st = store(STATS) || { w: 0, l: 0, d: 0 };
    if (st.w + st.l + st.d) wrap.appendChild(mk('p', 'cx-small', 'Your record against the computer: ' + st.w + ' wins, ' + st.l + ' losses, ' + st.d + ' draws'));
    var saved = store(SAVE);
    if (saved && saved.moves && saved.moves.length) { var cont = mk('button', 'btn cx-cont', 'Continue your game (' + saved.moves.length + ' moves)'); cont.type = 'button'; cont.addEventListener('click', function () { if (load()) game(); }); wrap.appendChild(cont); }
    function group(label, opts, cur, cb) {
      var g = mk('div', 'cx-grp'); g.appendChild(mk('div', 'cx-lab', label)); var row = mk('div', 'cx-opts');
      opts.forEach(function (o) { var b = mk('button', 'cx-opt' + (o.v === cur ? ' on' : ''), o.t); b.type = 'button'; b.addEventListener('click', function () { [].forEach.call(row.children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); cb(o.v); blurb(); }); row.appendChild(b); });
      g.appendChild(row); wrap.appendChild(g); return g;
    }
    var mode = pref.mode, side = pref.side, level = pref.level, bl = mk('p', 'cx-small');
    function blurb() { bl.textContent = mode === 'ai' ? NAMES[level] + ': ' + BLURB[level] : 'Two players, one screen. White moves first.'; sideG.hidden = lvG.hidden = mode !== 'ai'; }
    group('Play', [{ v: 'ai', t: 'Vs computer' }, { v: 'two', t: 'Two players' }], mode, function (v) { mode = v; });
    var sideG = group('You are', [{ v: 1, t: 'White' }, { v: -1, t: 'Black' }, { v: 0, t: 'Random' }], side, function (v) { side = v; });
    var lvG = group('Level', [1, 2, 3, 4].map(function (n) { return { v: n, t: NAMES[n] }; }), level, function (v) { level = v; });
    wrap.appendChild(bl); blurb();
    var go = mk('button', 'btn cx-go', 'Start game'); go.type = 'button';
    go.addEventListener('click', function () { ctx(); store(PREF, { mode: mode, side: side, level: level }); fresh({ mode: mode, side: side === 0 ? (Math.random() < .5 ? 1 : -1) : side, level: level }); save(); game(); });
    wrap.appendChild(go);
  }

  var SQ = [];
  function game() {
    body.textContent = ''; body.innerHTML = SPRITE;
    var top = mk('div', 'cx-row cx-top'), bot = mk('div', 'cx-row cx-bot');
    el.topName = mk('span', 'cx-name'); el.topCap = mk('span', 'cx-capt'); top.appendChild(el.topName); top.appendChild(el.topCap);
    el.botName = mk('span', 'cx-name'); el.botCap = mk('span', 'cx-capt'); bot.appendChild(el.botName); bot.appendChild(el.botCap);
    el.board = mk('div', 'cx-board'); el.sqs = mk('div', 'cx-sqs'); el.pcs = mk('div', 'cx-pcs'); el.fx = mk('div', 'cx-fx'); el.msg = mk('div', 'cx-msg'); el.msg.setAttribute('role', 'status'); el.msg.setAttribute('aria-live', 'polite');
    el.board.appendChild(el.sqs); el.board.appendChild(el.pcs); el.board.appendChild(el.fx);
    var i, sq; SQ = [];
    for (i = 0; i < 64; i++) { sq = mk('div', 'cx-sq ' + ((((i >> 3) + (i & 7)) & 1) ? 'd' : 'l')); sq.dataset.sq = i; (function (n) { sq.addEventListener('click', function () { tap(n); }); })(i); SQ.push(sq); el.sqs.appendChild(sq); }
    var ctl = mk('div', 'cx-ctl');
    function btn(t, fn, cls) { var b = mk('button', 'btn cx-btn ' + (cls || ''), t); b.type = 'button'; b.addEventListener('click', fn); ctl.appendChild(b); return b; }
    btn('Undo', undo); btn('Hint', hint); btn('Flip', function () { S.flip = !S.flip; render(); });
    el.cine = btn('Takedowns: ' + (S.cine ? 'on' : 'off'), function () { S.cine = !S.cine; el.cine.textContent = 'Takedowns: ' + (S.cine ? 'on' : 'off'); });
    el.snd = btn('Sound: ' + (S.sound ? 'on' : 'off'), function () { S.sound = !S.sound; el.snd.textContent = 'Sound: ' + (S.sound ? 'on' : 'off'); if (S.sound) SND.move(); });
    btn('New game', function () { if (S.over || !S.moves.length || confirmNew()) menu(); }, 'cx-new');
    el.list = mk('div', 'cx-list');
    [top, el.board, bot, el.msg, ctl, el.list].forEach(function (x) { body.appendChild(x); });
    render(); next();
  }
  var armed = 0;
  function confirmNew() { var n = Date.now(); if (n - armed < 4000) { armed = 0; return true; } armed = n; el.msg.textContent = 'Tap New game again to leave this game.'; return false; }

  function disp(sq) { var r = sq >> 3, c = sq & 7; if (S.flip) { r = 7 - r; c = 7 - c; } return { r: r, c: c }; }
  function cell() { return el.board.clientWidth / 8; }
  function center(sq) { var d = disp(sq), c = cell(); return { x: (d.c + .5) * c, y: (d.r + .5) * c }; }
  function pieceEl(sq) { return el.pcs.querySelector('[data-sq="' + sq + '"]'); }

  function render() {
    var p = S.pos, i, v, d, pe, c = 100 / 8;
    el.pcs.textContent = '';
    var chk = E.inCheck(p, p.turn) ? p.ksq[p.turn === 1 ? 0 : 1] : -1;
    for (i = 0; i < 64; i++) {
      d = disp(i);
      var sqe = SQ[i]; sqe.style.gridRowStart = d.r + 1; sqe.style.gridColumnStart = d.c + 1;
      sqe.className = 'cx-sq ' + ((((i >> 3) + (i & 7)) & 1) ? 'd' : 'l') + (S.sel === i ? ' sel' : '') + (S.last && (S.last[0] === i || S.last[1] === i) ? ' last' : '') + (i === chk ? ' chk' : '') + (S.hint && (S.hint[0] === i || S.hint[1] === i) ? ' hint' : '') + (S.targets.indexOf(i) >= 0 ? (p.b[i] ? ' tg cap' : ' tg') : '');
      sqe.innerHTML = (d.c === 0 ? '<i class="cx-rk">' + (8 - (i >> 3)) + '</i>' : '') + (d.r === 7 ? '<i class="cx-fl">' + String.fromCharCode(97 + (i & 7)) + '</i>' : '');
      v = p.b[i];
      if (v) { pe = mk('div', 'cx-pc ' + (v > 0 ? 'w' : 'b') + ' t' + Math.abs(v), glyph(v)); pe.dataset.sq = i; pe.style.left = d.c * c + '%'; pe.style.top = d.r * c + '%'; el.pcs.appendChild(pe); }
    }
    var human = S.mode === 'ai' ? S.side : 0, topC = S.flip ? 1 : -1;
    el.topName.textContent = label(topC); el.botName.textContent = label(-topC);
    el.topCap.innerHTML = trayHtml(topC); el.botCap.innerHTML = trayHtml(-topC);
    el.list.innerHTML = '';
    for (i = 0; i < S.sans.length; i += 2) el.list.appendChild(mk('span', 'cx-mv', '<b>' + (i / 2 + 1) + '.</b> ' + S.sans[i] + (S.sans[i + 1] ? ' ' + S.sans[i + 1] : '')));
    el.list.scrollLeft = el.list.scrollWidth;
    status();
  }
  function label(color) { if (S.mode === 'two') return color === 1 ? 'White' : 'Black'; return color === S.side ? 'You (' + (color === 1 ? 'White' : 'Black') + ')' : 'Computer: ' + NAMES[S.level]; }
  function trayHtml(color) { var arr = color === 1 ? S.cap.b : S.cap.w; /* pieces this colour has captured */ return arr.slice().sort(function (a, b) { return b - a; }).map(function (t) { return glyph(t * (color === 1 ? -1 : 1), 'sm ' + (color === 1 ? 'b' : 'w')); }).join(''); }
  function status() {
    var p = S.pos, r = S.over || result(), t;
    if (r.over) { S.over = r; t = r.why === 'checkmate' ? 'Checkmate. ' + (r.result === '1-0' ? 'White' : 'Black') + ' wins.' : 'Draw by ' + r.why + '.'; }
    else if (S.busy && S.mode === 'ai' && p.turn !== S.side) t = 'Computer is thinking…';
    else t = (S.mode === 'two' ? (p.turn === 1 ? 'White' : 'Black') + ' to move' : 'Your move') + (r.check ? '. Check!' : '');
    el.msg.textContent = t; $s().textContent = p.turn === 1 ? 'White to move' : 'Black to move';
  }
  function $s() { return document.getElementById('cx-status'); }

  /* ---------- input ---------- */
  function tap(sq) {
    if (S.busy || S.over) return;
    var p = S.pos; if (S.mode === 'ai' && p.turn !== S.side) return;
    S.hint = null;
    var m = S.targets.indexOf(sq) >= 0 ? findMoves(S.sel, sq) : null;
    if (m && m.length) { S.sel = -1; S.targets = []; if (m.length > 1) return choosePromo(m); return play(m[0]); }
    var v = p.b[sq];
    if (v && (v > 0) === (p.turn > 0)) { S.sel = sq; S.targets = E.legal(p).filter(function (x) { return E.from(x) === sq; }).map(E.to); } else { S.sel = -1; S.targets = []; }
    render();
  }
  function findMoves(f, t) { return E.legal(S.pos).filter(function (m) { return E.from(m) === f && E.to(m) === t; }); }
  function choosePromo(ms) {
    var o = mk('div', 'cx-promo'), box = mk('div', 'cx-pbox'), col = S.pos.turn;
    box.appendChild(mk('div', 'cx-ptitle', 'Promote to…'));
    ms.forEach(function (m) { var b = mk('button', 'cx-pbtn', glyph(E.promo(m) * col) + '<span>' + PNAME[E.promo(m)] + '</span>'); b.type = 'button'; b.addEventListener('click', function () { o.remove(); play(m); }); box.appendChild(b); });
    o.appendChild(box); el.board.appendChild(o); render();
  }
  function undo() {
    if (S.busy || !S.moves.length) return;
    var n = S.mode === 'ai' ? (S.pos.turn === S.side ? 2 : 1) : 1; if (n > S.moves.length) n = S.moves.length;
    var moves = S.moves.slice(0, S.moves.length - n); S.over = null;
    var o = { mode: S.mode, side: S.side, level: S.level }; fresh(o); moves.forEach(function (m) { apply(m, true); }); S.last = moves.length ? S.last : null; save(); render(); el.msg.textContent = 'Move taken back.';
  }
  function hint() { if (S.busy || S.over) return; var r = E.bestMove(S.pos, 3); if (!r || !r.move) return; S.hint = [E.from(r.move), E.to(r.move)]; render(); }

  /* ---------- playing a move, with the show ---------- */
  function play(m) {
    S.busy = true; S.hint = null; S.sel = -1; S.targets = [];
    SQ.forEach(function (q) { q.classList.remove('tg', 'cap', 'sel', 'hint'); });
    var p = S.pos, f = E.from(m), t = E.to(m), fl = E.flag(m), v = p.b[f], us = p.turn;
    var vsq = fl === 2 ? t + (us === 1 ? 8 : -8) : t, victim = p.b[vsq], a = pieceEl(f), vEl = victim ? pieceEl(vsq) : null, promo = E.promo(m);
    var seq = Promise.resolve();
    if (a) {
      if (victim && S.cine && vEl) seq = takedown(Math.abs(v), a, vEl, f, t, vsq);
      else seq = slide(a, f, t, fl);
    }
    return seq.then(function () {
      apply(m); save(); render();
      if (promo) return promotion(t, promo, us);
    }).then(function () {
      var r = result();
      if (r.over) { S.over = r; finish(r); render(); } else { SND.move(); }
      S.busy = false; render(); next();
    });
  }
  function slide(a, f, t, fl) {
    var A = center(f), T = center(t); SND.move();
    var an = [a.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + (T.x - A.x) + 'px,' + (T.y - A.y) + 'px)' }], { duration: 220, easing: 'ease-in-out', fill: 'forwards' }).finished];
    if (fl === 3 || fl === 4) { var rf = fl === 3 ? t + 1 : t - 2, rt = fl === 3 ? t - 1 : t + 1, re = pieceEl(rf); if (re) { var RA = center(rf), RT = center(rt); an.push(re.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + (RT.x - RA.x) + 'px,' + (RT.y - RA.y) + 'px)' }], { duration: 220, easing: 'ease-in-out', fill: 'forwards' }).finished); } }
    return Promise.all(an);
  }
  function finish(r) {
    var st = store(STATS) || { w: 0, l: 0, d: 0 }, mine = S.mode === 'ai', msg;
    if (r.result === '1/2-1/2') { msg = 'A draw by ' + r.why + '. Nobody had to chug anything.'; if (mine) st.d++; }
    else { var whiteWon = r.result === '1-0'; if (S.mode === 'two') msg = (whiteWon ? 'White' : 'Black') + ' wins by checkmate. Good game, stay sober.'; else if (whiteWon === (S.side === 1)) { msg = 'Checkmate! You win. Sharp and sober.'; st.w++; } else { msg = 'Checkmate. The computer wins this one. Rematch?'; st.l++; } }
    if (mine) store(STATS, st); store(SAVE, null); SND.over(); el.msg.textContent = msg;
    var again = mk('button', 'btn cx-again', 'Play again'); again.type = 'button'; again.addEventListener('click', menu); el.msg.appendChild(document.createTextNode(' ')); el.msg.appendChild(again);
  }
  var worker = null, wid = 0;
  function next() {
    if (S.over || S.busy || S.mode !== 'ai' || S.pos.turn === S.side) { status(); return; }
    S.busy = true; status(); var id = ++wid, fen = S.snaps[S.snaps.length - 1], t0 = Date.now();
    function done(u) { if (id !== wid) return; var wait = Math.max(0, 450 - (Date.now() - t0)); setTimeout(function () { if (id !== wid) return; var m = u ? E.parseUci(S.pos, u) : 0; if (!m) { var ls = E.legal(S.pos); m = ls[0]; } S.busy = false; if (m) play(m); }, wait); }
    function fallback() { var r = E.bestMove(S.pos, S.level); done(r && r.move ? E.uci(r.move) : null); }
    try { worker = worker || new Worker('js/chess-worker.js'); worker.onmessage = function (e) { if (e.data.id === id) done(e.data.uci); }; worker.onerror = function () { worker = null; fallback(); }; worker.postMessage({ id: id, fen: fen, level: S.level }); } catch (e) { worker = null; setTimeout(fallback, 30); }
  }

  /* ---------- cinematics ---------- */
  function fx(cls, html, x, y, w, h) { var d = mk('div', 'cx-fo ' + cls, html || ''); d.style.left = x + 'px'; d.style.top = y + 'px'; if (w) { d.style.width = w + 'px'; d.style.height = h + 'px'; } el.fx.appendChild(d); return d; }
  function burst(text, x, y, color) {
    var pts = [], i, r; for (i = 0; i < 24; i++) { r = i % 2 ? 34 : 50; pts.push((50 + r * Math.cos(i * Math.PI / 12)).toFixed(1) + '% ' + (50 + r * Math.sin(i * Math.PI / 12)).toFixed(1) + '%'); }
    var c = cell() * 2.1, d = fx('cx-burst', '<span>' + text + '</span>', x, y, c, c); d.style.background = color || '#ffd23a'; d.style.clipPath = 'polygon(' + pts.join(',') + ')';
    d.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(-12deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15) rotate(4deg)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 0 }], { duration: 750, fill: 'forwards' }).finished.then(function () { d.remove(); });
  }
  function shake(power, dur) { var p = (power || 6), k = [], i; for (i = 0; i < 9; i++) k.push({ transform: 'translate(' + rnd(-p, p) + 'px,' + rnd(-p, p) + 'px)' }); k.push({ transform: 'translate(0,0)' }); el.board.animate(k, { duration: dur || 280 }); }
  function ring(x, y, color, size, dur) { var c = cell() * (size || 2.4), d = fx('cx-ring', '', x, y, c, c); d.style.borderColor = color || '#fff'; d.animate([{ transform: 'translate(-50%,-50%) scale(.1)', opacity: .95 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: dur || 500, easing: 'ease-out' }).finished.then(function () { d.remove(); }); }
  function flash(x, y, color, size, dur) { var c = cell() * (size || 1.6), d = fx('cx-glow', '', x, y, c, c); d.style.background = 'radial-gradient(circle,' + (color || '#fff') + ' 0%,rgba(255,200,80,.6) 35%,rgba(255,80,20,0) 70%)'; d.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.4)', opacity: 0 }], { duration: dur || 350, easing: 'ease-out' }).finished.then(function () { d.remove(); }); }
  function stars(x, y, n) { var i; for (i = 0; i < n; i++) { (function (k) { var d = fx('cx-star', '\u2605', x, y); d.animate([{ transform: 'translate(-50%,-50%) rotate(0) scale(.4)', opacity: 1 }, { transform: 'translate(' + (-50 + Math.cos(k * 6.28 / n) * cell() * .9) + 'px,' + (-50 + Math.sin(k * 6.28 / n) * cell() * .9) + 'px) rotate(300deg) scale(1)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).finished.then(function () { d.remove(); }); })(i); } }
  function dust(x, y) { var i; for (i = 0; i < 7; i++) { (function () { var d = fx('cx-dust', '', x, y), a = rnd(0, 6.28), r = cell() * rnd(.5, 1.1); d.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .8 }, { transform: 'translate(' + (-50 + Math.cos(a) * r) + 'px,' + (-50 + Math.sin(a) * r * .6) + 'px) scale(1.3)', opacity: 0 }], { duration: 600, easing: 'ease-out' }).finished.then(function () { d.remove(); }); })(); } }
  var GUN = '<svg viewBox="0 0 60 30" width="100%" height="100%"><path d="M4 8h38l6 3h10v5H46l-4 2H30l-2 8H18l3-8H4z" fill="#1b1b1f" stroke="#e9e1d0" stroke-width="1.6" stroke-linejoin="round"/><rect x="8" y="10" width="26" height="3" fill="#6b6b74"/></svg>';
  var KNIFE = '<svg viewBox="0 0 60 20" width="100%" height="100%"><path d="M2 10L34 3Q52 3 58 10 52 15 34 14z" fill="#e8eaee" stroke="#555" stroke-width="1.2"/><rect x="34" y="2" width="5" height="14" fill="#2a2a2e"/><rect x="39" y="5" width="18" height="8" rx="3" fill="#6d1620"/></svg>';
  function fall(v, ux, uy, c, side) { return v.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: 'translate(' + ux * c * .32 + 'px,' + uy * c * .32 + 'px) rotate(' + side * 20 + 'deg) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(' + ux * c * .4 + 'px,' + (uy * c * .4 + c * .1) + 'px) rotate(' + side * 100 + 'deg) scale(.7)', opacity: 0 }], { duration: 750, easing: 'ease-in', fill: 'forwards' }).finished; }
  function glide(a, from, to, ms, extra) { var A = center(from), T = center(to); a.getAnimations().forEach(function (x) { x.cancel(); }); return a.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + (T.x - A.x) + 'px,' + (T.y - A.y) + 'px)' }], { duration: ms || 230, easing: 'ease-in-out', fill: 'forwards' }).finished; }

  var TAKEDOWN = { 1: stab, 2: kick, 3: shoot, 4: slam, 5: strangle, 6: explode };
  function takedown(type, a, v, f, t, vsq) {
    var A = center(f), V = center(vsq), dx = V.x - A.x, dy = V.y - A.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, c = cell();
    a.style.zIndex = 6; v.style.zIndex = 5;
    return TAKEDOWN[type](a, v, A, V, ux, uy, dist, c, f, t).then(function () { a.style.zIndex = ''; });
  }
  function shoot(a, v, A, V, ux, uy, dist, c, f, t) { // bishop: pulls a gun
    var ang = Math.atan2(uy, ux) * 180 / Math.PI, gx = A.x + ux * c * .62, gy = A.y + uy * c * .62;
    var gun = fx('cx-gun', GUN, gx, gy, c * .8, c * .4); gun.style.transform = 'translate(-50%,-50%) rotate(' + ang + 'deg)' + (Math.abs(ang) > 90 ? ' scaleY(-1)' : '');
    gun.animate([{ opacity: 0, scale: '.3' }, { opacity: 1, scale: '1' }], { duration: 160, fill: 'forwards' });
    a.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(' + (ux > 0 ? 8 : -8) + 'deg) translate(' + -ux * c * .06 + 'px,' + -uy * c * .06 + 'px)' }], { duration: 160, fill: 'forwards' });
    return delay(420).then(function () {
      var tx = A.x + ux * c * 1.0, ty = A.y + uy * c * 1.0; SND.gun(); flash(tx, ty, '#fff7c2', 1.2, 200);
      var b = fx('cx-bullet', '', tx, ty); var bd = Math.max(40, dist - c * 1.0);
      b.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(' + (-50 + ux * bd) + 'px,' + (-50 + uy * bd) + 'px)' }], { duration: 130, easing: 'linear', fill: 'forwards' }).finished.then(function () { b.remove(); });
      return delay(130);
    }).then(function () {
      burst('BANG!', V.x, V.y, '#ffd23a'); shake(7, 300); flash(V.x, V.y, '#fff', 1.4, 250);
      gun.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 200, fill: 'forwards' });
      return fall(v, ux, uy, c, ux >= 0 ? 1 : -1);
    }).then(function () { gun.remove(); return glide(a, f, t, 240); });
  }
  function stab(a, v, A, V, ux, uy, dist, c, f, t) { // pawn: throws a knife at the piece
    var ang = Math.atan2(uy, ux) * 180 / Math.PI, sx = A.x + ux * c * .5, sy = A.y + uy * c * .5, tx = V.x - ux * c * .15, ty = V.y - uy * c * .15;
    a.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(' + -ux * c * .2 + 'px,' + -uy * c * .2 + 'px) rotate(' + (ux >= 0 ? -14 : 14) + 'deg)', offset: .6 }, { transform: 'translate(' + ux * c * .1 + 'px,' + uy * c * .1 + 'px) rotate(' + (ux >= 0 ? 8 : -8) + 'deg)' }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
    return delay(360).then(function () {
      SND.stab(); var k = fx('cx-knife', KNIFE, sx, sy, c * .8, c * .27);
      var spins = Math.max(2, Math.round(dist / c)) * 360, fl = Math.max(240, Math.min(520, dist * 1.4));
      k.animate([{ transform: 'translate(-50%,-50%) rotate(' + ang + 'deg)', opacity: 1 }, { transform: 'translate(' + (-50 + tx - sx) + 'px,' + (-50 + ty - sy) + 'px) rotate(' + (ang + spins) + 'deg)', opacity: 1 }], { duration: fl, easing: 'linear', fill: 'forwards' });
      return delay(fl).then(function () {
        k.getAnimations().forEach(function (x) { x.cancel(); }); k.style.left = tx + 'px'; k.style.top = ty + 'px'; k.style.transform = 'translate(-50%,-50%) rotate(' + (ang + 12) + 'deg)';
        SND.stab(); burst('THUNK!', V.x, V.y - c * .6, '#ff5a63'); shake(5, 240); flash(V.x, V.y, '#ffd0d0', 1.1, 220);
        k.animate([{ transform: 'translate(-50%,-50%) rotate(' + (ang + 12) + 'deg) scale(1)' }, { transform: 'translate(-50%,-50%) rotate(' + (ang + 6) + 'deg) scale(1.2)', offset: .15 }, { transform: 'translate(-50%,-50%) rotate(' + (ang + 12) + 'deg) scale(1)' }], { duration: 300 });
        return v.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(' + ux * c * .18 + 'px,' + uy * c * .18 + 'px) rotate(' + (ux >= 0 ? 14 : -14) + 'deg)', offset: .15 }, { transform: 'translate(' + ux * c * .18 + 'px,' + uy * c * .18 + 'px) rotate(' + (ux >= 0 ? 14 : -14) + 'deg)', offset: .4 }, { transform: 'translate(' + ux * c * .1 + 'px,' + (uy * c * .1 + c * .22) + 'px) rotate(' + (ux >= 0 ? 95 : -95) + 'deg) scale(.8)', opacity: 0 }], { duration: 900, easing: 'ease-in', fill: 'forwards' }).finished;
      }).then(function () { k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); return glide(a, f, t, 240); });
    });
  }
  function kick(a, v, A, V, ux, uy, dist, c, f, t) { // knight: rears up and kicks
    a.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(' + -ux * c * .25 + 'px,' + -uy * c * .25 + 'px) rotate(' + (ux >= 0 ? -22 : 22) + 'deg)', offset: .35 }, { transform: 'translate(' + ux * (dist - c * .7) + 'px,' + uy * (dist - c * .7) + 'px) rotate(' + (ux >= 0 ? 16 : -16) + 'deg)' }], { duration: 520, easing: 'ease-in', fill: 'forwards' });
    return delay(500).then(function () {
      SND.kick(); burst('OOF!', V.x, V.y - c * .4, '#ffb347'); stars(V.x, V.y - c * .2, 7); shake(8, 300);
      return v.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.25,.55) translateY(' + c * .12 + 'px)', offset: .12 }, { transform: 'scale(1.25,.55) translateY(' + c * .12 + 'px)', offset: .3 }, { transform: 'translate(' + rnd(-.8, .8) * c + 'px,' + -c * 3.2 + 'px) rotate(' + (Math.random() < .5 ? -1 : 1) * 720 + 'deg) scale(.6)', opacity: 0 }], { duration: 950, easing: 'ease-out', fill: 'forwards' }).finished;
    }).then(function () { return glide(a, f, t, 230); });
  }
  function slam(a, v, A, V, ux, uy, dist, c, f, t) { // rook: jumps up and crushes
    var up = a.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(' + ux * c * .1 + 'px,' + (-c * .55) + 'px) scale(1.45)' }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).finished;
    return up.then(function () { return a.animate([{ transform: 'translate(' + ux * c * .1 + 'px,' + (-c * .55) + 'px) scale(1.45)' }, { transform: 'translate(' + (V.x - A.x) + 'px,' + (V.y - A.y) + 'px) scale(1)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }).finished; }).then(function () {
      SND.slam(); shake(12, 420); ring(V.x, V.y, '#ffd9a0', 3, 560); ring(V.x, V.y, '#fff', 2, 380); dust(V.x, V.y); burst('SLAM!', V.x, V.y - c * .6, '#ff9a3a');
      v.animate([{ transform: 'scale(1,1)', opacity: 1 }, { transform: 'scale(1.6,.12)', opacity: 1, offset: .4 }, { transform: 'scale(1.9,.05)', opacity: 0 }], { duration: 520, fill: 'forwards' });
      return delay(650);
    });
  }
  function strangle(a, v, A, V, ux, uy, dist, c, f, t) { // queen: gets hands on him
    var near = dist - c * .55, ang = Math.atan2(uy, ux) * 180 / Math.PI;
    var rope = fx('cx-rope', '', A.x, A.y, dist, 5); rope.style.transformOrigin = '0 50%';
    rope.animate([{ transform: 'rotate(' + ang + 'deg) scaleX(0)' }, { transform: 'rotate(' + ang + 'deg) scaleX(1)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    a.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(' + (ux >= 0 ? -16 : 16) + 'deg)' }], { duration: 200, fill: 'forwards' });
    return delay(260).then(function () {
      SND.stab(); var lo = fx('cx-lasso', '', V.x, V.y, c * .85, c * .85); lo.animate([{ transform: 'translate(-50%,-50%) scale(2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 180, fill: 'forwards' });
      burst('GOTCHA!', V.x, V.y - c * .7, '#e6c27a'); v.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(0)' }], { duration: 300 });
      return delay(380).then(function () {
        rope.animate([{ transform: 'rotate(' + ang + 'deg) scaleX(1)' }, { transform: 'rotate(' + ang + 'deg) scaleX(' + (c * .55 / dist) + ')' }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
        return a.animate([{ transform: 'rotate(' + (ux >= 0 ? -16 : 16) + 'deg)' }, { transform: 'translate(' + ux * near + 'px,' + uy * near + 'px) rotate(0)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).finished;
      }).then(function () { rope.remove(); lo.remove(); });
    }).then(function () {
      SND.choke(); var base = 'translate(' + ux * near + 'px,' + uy * near + 'px)', k = [], i;
      for (i = 0; i < 14; i++) k.push({ transform: base + ' translate(' + rnd(-3, 3) + 'px,' + rnd(-3, 3) + 'px) rotate(' + (i % 2 ? 5 : -5) + 'deg)' });
      a.animate(k, { duration: 900, fill: 'forwards' });
      var k2 = []; for (i = 0; i < 14; i++) k2.push({ transform: 'scale(' + (i % 2 ? 1.15 : 1.0) + ',' + (.75 - i * .008) + ') translate(' + rnd(-4, 4) + 'px,0) rotate(' + (i % 2 ? -7 : 7) + 'deg)' });
      v.animate(k2, { duration: 900, fill: 'forwards' });
      ring(V.x, V.y, '#d8434d', 1.8, 800); setTimeout(function () { ring(V.x, V.y, '#d8434d', 1.8, 700); }, 300);
      burst('GAK!', V.x, V.y - c * .65, '#e6e0cf');
      return delay(930);
    }).then(function () {
      v.animate([{ transform: 'scale(1,.7)', opacity: 1 }, { transform: 'translate(0,' + c * .15 + 'px) rotate(' + (ux >= 0 ? 88 : -88) + 'deg) scale(.7)', opacity: 0 }], { duration: 450, easing: 'ease-in', fill: 'forwards' });
      return delay(420);
    }).then(function () { return glide(a, f, t, 150); });
  }
  function explode(a, v, A, V, ux, uy, dist, c, f, t) { // king: orders an air strike
    a.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3) translateY(' + -c * .15 + 'px)' }], { duration: 300, fill: 'forwards', easing: 'ease-out' });
    var lamp = fx('cx-target', '', V.x, V.y, c * .9, c * .9); lamp.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 0 }], { duration: 520, fill: 'forwards' }).finished.then(function () { lamp.remove(); });
    return delay(520).then(function () {
      SND.boom(); flash(V.x, V.y, '#fff', 4.4, 650); ring(V.x, V.y, '#ffb347', 4, 650); ring(V.x, V.y, '#ff5a1f', 2.6, 520); burst('KABOOM!', V.x, V.y - c * .5, '#ff7a1f'); shake(14, 520);
      var i; for (i = 0; i < 10; i++) (function () { var s = fx('cx-spark', '', V.x, V.y), an = rnd(0, 6.28), r = c * rnd(1, 2.4); s.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(' + (-50 + Math.cos(an) * r) + 'px,' + (-50 + Math.sin(an) * r) + 'px)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).finished.then(function () { s.remove(); }); })();
      v.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: 'translate(' + ux * c * 2 + 'px,' + (uy * c * 2 - c * 1.2) + 'px) rotate(540deg) scale(.4)', opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' });
      return delay(760);
    }).then(function () { return glide(a, f, t, 240); });
  }

  /* ---------- the promotion party ---------- */
  function promotion(sq, piece, color) {
    var c = cell(), P = center(sq), pe = pieceEl(sq); SND.fan();
    var shade = fx('cx-shade', '', 0, 0); shade.style.left = '0'; shade.style.top = '0'; shade.style.width = '100%'; shade.style.height = '100%'; shade.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 2300, fill: 'forwards' });
    var rays = fx('cx-rays', '', P.x, P.y, c * 9, c * 9); rays.animate([{ transform: 'translate(-50%,-50%) rotate(0) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(90deg) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) rotate(220deg) scale(1.1)', opacity: 0 }], { duration: 2300, fill: 'forwards' });
    var beam = fx('cx-beam', '', P.x, 0, c * 1.1, c * 8); beam.animate([{ opacity: 0, transform: 'translateX(-50%) scaleX(.2)' }, { opacity: .95, transform: 'translateX(-50%) scaleX(1)', offset: .2 }, { opacity: 0, transform: 'translateX(-50%) scaleX(1.6)' }], { duration: 1800, fill: 'forwards' });
    var title = fx('cx-ptext', 'PROMOTED!<small>to ' + PNAME[piece] + '</small>', c * 4, c * 3.2); title.style.left = '50%'; title.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-70%) scale(1)', opacity: 0 }], { duration: 2300, fill: 'forwards' });
    if (pe) pe.animate([{ transform: 'translateY(0) scale(1) rotate(0)', filter: 'brightness(1)' }, { transform: 'translateY(' + -c * .25 + 'px) scale(1.5) rotate(360deg)', filter: 'brightness(2.4)', offset: .35 }, { transform: 'translateY(' + -c * .25 + 'px) scale(1.6) rotate(720deg)', filter: 'brightness(4)', offset: .55 }, { transform: 'translateY(0) scale(1.15) rotate(720deg)', filter: 'brightness(1.3)' }], { duration: 1200, easing: 'ease-in-out', fill: 'forwards' });
    return delay(650).then(function () {
      flash(P.x, P.y, '#fff', 5, 600); ring(P.x, P.y, '#ffe27a', 5, 800); shake(6, 300);
      var d = pieceEl(sq); if (d) { d.innerHTML = glyph(piece * color); d.animate([{ transform: 'scale(.2) rotate(-180deg)', filter: 'brightness(5)' }, { transform: 'scale(1.55)', filter: 'brightness(2.4)', offset: .55 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 700, easing: 'ease-out' }); }
      var i, cols = ['#ffd23a', '#ff4d5a', '#fff2cf', '#7be0ff', '#ff9a3a', '#b46bff'];
      for (i = 0; i < 46; i++) (function () { var s = fx('cx-conf', '', rnd(0, el.board.clientWidth), -10); s.style.background = cols[Math.floor(Math.random() * cols.length)]; var dd = rnd(900, 1700); s.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + rnd(-80, 80) + 'px,' + (el.board.clientWidth + 20) + 'px) rotate(' + rnd(-900, 900) + 'deg)', opacity: 1 }], { duration: dd, delay: rnd(0, 500), easing: 'ease-in', fill: 'forwards' }).finished.then(function () { s.remove(); }); })();
      for (i = 0; i < 14; i++) (function () { var s = fx('cx-star', '\u2726', P.x, P.y), an = rnd(0, 6.28), r = c * rnd(1.2, 3); s.style.color = '#ffe27a'; s.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(' + (-50 + Math.cos(an) * r) + 'px,' + (-50 + Math.sin(an) * r) + 'px) scale(1.2) rotate(180deg)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).finished.then(function () { s.remove(); }); })();
      return delay(1700);
    }).then(function () { el.fx.textContent = ''; });
  }

  document.addEventListener('ss:cvgame', function (e) {
    if (e.detail !== 'cx') return;
    if (!S.started) { if (!body.firstChild) menu(); } else if (el.board) { render(); }
  });
  window.__cx = { S: S, play: play, load: load, menu: menu, tap: tap, setFen: function (f) { S.pos = E.fromFen(f); S.snaps = [f]; S.moves = []; S.sans = []; S.cap = { w: [], b: [] }; S.over = null; S.busy = false; render(); } };
})();
