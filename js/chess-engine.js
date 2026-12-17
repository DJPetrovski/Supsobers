/* Chess engine for the Sobercade: legal move generation, check/mate/draw rules and a small alpha-beta search.
   Squares are 0..63, a8 = 0, h1 = 63 (row = sq >> 3 from the top, col = sq & 7). Pieces: 1 pawn .. 6 king, white positive, black negative. */
(function (root) {
  'use strict';
  var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  var WK = 1, WQ = 2, BK = 4, BQ = 8;
  var KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  var KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var VAL = [0, 100, 320, 330, 500, 900, 0];
  var MATE = 100000;

  // piece-square tables from white's point of view, a8 first
  var PST = {
    1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    6: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  var KEG = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

  function Position() { this.b = new Int8Array(64); this.turn = 1; this.castle = 0; this.ep = -1; this.half = 0; this.full = 1; this.ksq = [60, 4]; }
  Position.prototype.clone = function () { var p = new Position(); p.b.set(this.b); p.turn = this.turn; p.castle = this.castle; p.ep = this.ep; p.half = this.half; p.full = this.full; p.ksq = this.ksq.slice(); return p; };
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var LET = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  function fromFen(fen) {
    var p = new Position(), f = (fen || START).split(' '), rows = f[0].split('/'), r, c, i, ch, n;
    for (r = 0; r < 8; r++) { c = 0; for (i = 0; i < rows[r].length; i++) { ch = rows[r][i]; if (ch >= '1' && ch <= '8') c += +ch; else { n = LET[ch.toLowerCase()] * (ch === ch.toLowerCase() ? -1 : 1); p.b[r * 8 + c] = n; if (n === 6) p.ksq[0] = r * 8 + c; if (n === -6) p.ksq[1] = r * 8 + c; c++; } } }
    p.turn = f[1] === 'b' ? -1 : 1;
    var cs = f[2] || '-'; p.castle = (cs.indexOf('K') >= 0 ? WK : 0) | (cs.indexOf('Q') >= 0 ? WQ : 0) | (cs.indexOf('k') >= 0 ? BK : 0) | (cs.indexOf('q') >= 0 ? BQ : 0);
    p.ep = f[3] && f[3] !== '-' ? (8 - +f[3][1]) * 8 + (f[3].charCodeAt(0) - 97) : -1;
    p.half = +f[4] || 0; p.full = +f[5] || 1; return p;
  }
  function toFen(p) {
    var s = '', r, c, e, v, L = 'pnbrqk';
    for (r = 0; r < 8; r++) { e = 0; for (c = 0; c < 8; c++) { v = p.b[r * 8 + c]; if (!v) { e++; continue; } if (e) { s += e; e = 0; } s += v > 0 ? L[v - 1].toUpperCase() : L[-v - 1]; } if (e) s += e; if (r < 7) s += '/'; }
    var cs = (p.castle & WK ? 'K' : '') + (p.castle & WQ ? 'Q' : '') + (p.castle & BK ? 'k' : '') + (p.castle & BQ ? 'q' : '');
    return s + ' ' + (p.turn === 1 ? 'w' : 'b') + ' ' + (cs || '-') + ' ' + (p.ep >= 0 ? sqName(p.ep) : '-') + ' ' + p.half + ' ' + p.full;
  }
  function sqName(s) { return String.fromCharCode(97 + (s & 7)) + (8 - (s >> 3)); }
  function positionKey(p) { return toFen(p).split(' ').slice(0, 4).join(' '); }

  function attacked(p, sq, by) { // is sq attacked by colour 'by'?
    var b = p.b, r = sq >> 3, c = sq & 7, i, rr, cc, v, d;
    var pr = r + (by === 1 ? 1 : -1);
    if (pr >= 0 && pr < 8) { if (c > 0 && b[pr * 8 + c - 1] === P * by) return true; if (c < 7 && b[pr * 8 + c + 1] === P * by) return true; }
    for (i = 0; i < 8; i++) { rr = r + KN[i][0]; cc = c + KN[i][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === N * by) return true; }
    for (i = 0; i < 8; i++) { rr = r + KG[i][0]; cc = c + KG[i][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === K * by) return true; }
    for (i = 0; i < 4; i++) { d = DIAG[i]; rr = r + d[0]; cc = c + d[1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { v = b[rr * 8 + cc]; if (v) { if (v === B * by || v === Q * by) return true; break; } rr += d[0]; cc += d[1]; } }
    for (i = 0; i < 4; i++) { d = ORTH[i]; rr = r + d[0]; cc = c + d[1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { v = b[rr * 8 + cc]; if (v) { if (v === R * by || v === Q * by) return true; break; } rr += d[0]; cc += d[1]; } }
    return false;
  }
  function inCheck(p, color) { return attacked(p, p.ksq[color === 1 ? 0 : 1], -color); }

  // move = from | to << 6 | promo << 12 | flag << 15   (flag 1 double push, 2 en passant, 3 castle king side, 4 castle queen side)
  function mk(f, t, pr, fl) { return f | (t << 6) | ((pr || 0) << 12) | ((fl || 0) << 15); }
  function mFrom(m) { return m & 63; } function mTo(m) { return (m >> 6) & 63; } function mPromo(m) { return (m >> 12) & 7; } function mFlag(m) { return (m >> 15) & 7; }

  function pseudo(p, capsOnly) {
    var out = [], b = p.b, us = p.turn, sq, v, r, c, i, rr, cc, t, d, tv, fwd, start, promoRow, j;
    for (sq = 0; sq < 64; sq++) {
      v = b[sq]; if (!v || (v > 0) !== (us > 0)) continue;
      var pt = v * us; r = sq >> 3; c = sq & 7;
      if (pt === P) {
        fwd = us === 1 ? -1 : 1; start = us === 1 ? 6 : 1; promoRow = us === 1 ? 0 : 7; rr = r + fwd;
        if (rr >= 0 && rr < 8) {
          if (!b[rr * 8 + c] && (!capsOnly || rr === promoRow)) {
            if (rr === promoRow) for (j = Q; j >= N; j--) out.push(mk(sq, rr * 8 + c, j, 0)); else { out.push(mk(sq, rr * 8 + c, 0, 0)); if (r === start && !b[(rr + fwd) * 8 + c]) out.push(mk(sq, (rr + fwd) * 8 + c, 0, 1)); }
          }
          for (d = -1; d <= 1; d += 2) { cc = c + d; if (cc < 0 || cc > 7) continue; t = rr * 8 + cc; tv = b[t];
            if (tv && (tv > 0) !== (us > 0)) { if (rr === promoRow) for (j = Q; j >= N; j--) out.push(mk(sq, t, j, 0)); else out.push(mk(sq, t, 0, 0)); }
            else if (t === p.ep && !tv) out.push(mk(sq, t, 0, 2)); }
        }
      } else if (pt === N || pt === K) {
        var tab = pt === N ? KN : KG;
        for (i = 0; i < 8; i++) { rr = r + tab[i][0]; cc = c + tab[i][1]; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; t = rr * 8 + cc; tv = b[t]; if (tv && (tv > 0) === (us > 0)) continue; if (capsOnly && !tv) continue; out.push(mk(sq, t, 0, 0)); }
        if (pt === K && !capsOnly) {
          var row = us === 1 ? 7 : 0, ks = us === 1 ? WK : BK, qs = us === 1 ? WQ : BQ;
          if (sq === row * 8 + 4 && !attacked(p, sq, -us)) {
            if ((p.castle & ks) && !b[row * 8 + 5] && !b[row * 8 + 6] && b[row * 8 + 7] === R * us && !attacked(p, row * 8 + 5, -us) && !attacked(p, row * 8 + 6, -us)) out.push(mk(sq, row * 8 + 6, 0, 3));
            if ((p.castle & qs) && !b[row * 8 + 3] && !b[row * 8 + 2] && !b[row * 8 + 1] && b[row * 8] === R * us && !attacked(p, row * 8 + 3, -us) && !attacked(p, row * 8 + 2, -us)) out.push(mk(sq, row * 8 + 2, 0, 4));
          }
        }
      } else {
        var dirs = pt === B ? DIAG : pt === R ? ORTH : DIAG.concat(ORTH);
        for (i = 0; i < dirs.length; i++) { d = dirs[i]; rr = r + d[0]; cc = c + d[1];
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { t = rr * 8 + cc; tv = b[t]; if (tv) { if ((tv > 0) !== (us > 0)) out.push(mk(sq, t, 0, 0)); break; } if (!capsOnly) out.push(mk(sq, t, 0, 0)); rr += d[0]; cc += d[1]; } }
      }
    }
    return out;
  }

  function make(p, m) {
    var b = p.b, f = mFrom(m), t = mTo(m), pr = mPromo(m), fl = mFlag(m), v = b[f], us = p.turn;
    var u = { m: m, cap: b[t], castle: p.castle, ep: p.ep, half: p.half, full: p.full, v: v, ksq0: p.ksq[0], ksq1: p.ksq[1] };
    b[t] = pr ? pr * us : v; b[f] = 0;
    if (fl === 2) { u.epSq = t + (us === 1 ? 8 : -8); u.cap = b[u.epSq]; b[u.epSq] = 0; }
    if (fl === 3) { b[t - 1] = b[t + 1]; b[t + 1] = 0; } else if (fl === 4) { b[t + 1] = b[t - 2]; b[t - 2] = 0; }
    if (v === K * us) p.ksq[us === 1 ? 0 : 1] = t;
    p.ep = fl === 1 ? (f + t) >> 1 : -1;
    if (v === K) p.castle &= ~(WK | WQ); else if (v === -K) p.castle &= ~(BK | BQ);
    if (f === 63 || t === 63) p.castle &= ~WK; if (f === 56 || t === 56) p.castle &= ~WQ; if (f === 7 || t === 7) p.castle &= ~BK; if (f === 0 || t === 0) p.castle &= ~BQ;
    p.half = (v * us === P || u.cap) ? 0 : p.half + 1; if (us === -1) p.full++;
    p.turn = -us; return u;
  }
  function unmake(p, u) {
    var m = u.m, f = mFrom(m), t = mTo(m), fl = mFlag(m), us = -p.turn, b = p.b;
    p.turn = us; b[f] = u.v;
    if (fl === 2) { b[t] = 0; b[u.epSq] = u.cap; } else b[t] = u.cap;
    if (fl === 3) { b[t + 1] = b[t - 1]; b[t - 1] = 0; } else if (fl === 4) { b[t - 2] = b[t + 1]; b[t + 1] = 0; }
    p.castle = u.castle; p.ep = u.ep; p.half = u.half; p.full = u.full; p.ksq[0] = u.ksq0; p.ksq[1] = u.ksq1;
  }
  function legal(p, capsOnly) {
    var ms = pseudo(p, capsOnly), out = [], i, u, us = p.turn;
    for (i = 0; i < ms.length; i++) { u = make(p, ms[i]); if (!attacked(p, p.ksq[us === 1 ? 0 : 1], -us)) out.push(ms[i]); unmake(p, u); }
    return out;
  }
  function perft(p, d) { if (d === 0) return 1; var ms = legal(p), n = 0, i, u; if (d === 1) return ms.length; for (i = 0; i < ms.length; i++) { u = make(p, ms[i]); n += perft(p, d - 1); unmake(p, u); } return n; }

  function insufficient(p) {
    var minors = 0, bishops = [], i, v;
    for (i = 0; i < 64; i++) { v = Math.abs(p.b[i]); if (!v || v === K) continue; if (v === P || v === R || v === Q) return false; minors++; if (v === B) bishops.push(((i >> 3) + (i & 7)) & 1); }
    if (minors <= 1) return true;
    if (minors === bishops.length) { for (i = 1; i < bishops.length; i++) if (bishops[i] !== bishops[0]) return false; return true; }
    return false;
  }
  // result for the side to move: null while play goes on
  function status(p, keys) {
    var ms = legal(p);
    if (!ms.length) return inCheck(p, p.turn) ? { over: true, result: p.turn === 1 ? '0-1' : '1-0', why: 'checkmate' } : { over: true, result: '1/2-1/2', why: 'stalemate' };
    if (insufficient(p)) return { over: true, result: '1/2-1/2', why: 'insufficient material' };
    if (p.half >= 100) return { over: true, result: '1/2-1/2', why: 'fifty-move rule' };
    if (keys) { var k = positionKey(p), n = 0, i; for (i = 0; i < keys.length; i++) if (keys[i] === k) n++; if (n >= 3) return { over: true, result: '1/2-1/2', why: 'threefold repetition' }; }
    return { over: false, check: inCheck(p, p.turn) };
  }

  var PN = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  function san(p, m) { // p is the position BEFORE m
    var f = mFrom(m), t = mTo(m), fl = mFlag(m), v = Math.abs(p.b[f]), s = '', cap = p.b[t] || fl === 2;
    if (fl === 3) s = 'O-O'; else if (fl === 4) s = 'O-O-O';
    else {
      if (v === P) { if (cap) s += String.fromCharCode(97 + (f & 7)) + 'x'; s += sqName(t); if (mPromo(m)) s += '=' + PN[mPromo(m)]; }
      else {
        s += PN[v]; var others = legal(p).filter(function (o) { return o !== m && mTo(o) === t && Math.abs(p.b[mFrom(o)]) === v; });
        if (others.length) { var sameFile = others.some(function (o) { return (mFrom(o) & 7) === (f & 7); }), sameRank = others.some(function (o) { return (mFrom(o) >> 3) === (f >> 3); });
          if (!sameFile) s += String.fromCharCode(97 + (f & 7)); else if (!sameRank) s += (8 - (f >> 3)); else s += sqName(f); }
        if (cap) s += 'x'; s += sqName(t);
      }
    }
    var u = make(p, m), st = status(p); unmake(p, u);
    return s + (st.over && st.why === 'checkmate' ? '#' : st.check ? '+' : '');
  }
  function uci(m) { return sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? 'nbrq'[mPromo(m) - 2] : ''); }
  function parseUci(p, s) { var ms = legal(p), i; for (i = 0; i < ms.length; i++) if (uci(ms[i]) === s) return ms[i]; return 0; }

  // ---------- search ----------
  function evaluate(p) { // from the side to move's point of view
    var sc = 0, b = p.b, i, v, a, endg = 0, wb = 0, bb = 0;
    for (i = 0; i < 64; i++) { v = b[i]; if (v) { a = Math.abs(v); if (a === Q || a === R) endg += a === Q ? 4 : 2; else if (a === B || a === N) endg += 1; } }
    var late = endg <= 7;
    for (i = 0; i < 64; i++) {
      v = b[i]; if (!v) continue; a = Math.abs(v);
      if (v > 0) { sc += VAL[a] + (a === K && late ? KEG[i] : PST[a][i]); if (a === B) wb++; }
      else { sc -= VAL[a] + (a === K && late ? KEG[63 - ((i >> 3) * 8 + (7 - (i & 7)))] : PST[a][((7 - (i >> 3)) * 8) + (i & 7)]); if (a === B) bb++; }
    }
    if (wb > 1) sc += 30; if (bb > 1) sc -= 30;
    return p.turn === 1 ? sc : -sc;
  }
  function orderScore(p, m, killers, ply) {
    var s = 0, cap = p.b[mTo(m)] ? Math.abs(p.b[mTo(m)]) : (mFlag(m) === 2 ? 1 : 0);
    if (cap) s = 10000 + VAL[cap] * 10 - VAL[Math.abs(p.b[mFrom(m)])] / 10;
    if (mPromo(m)) s += 9000 + VAL[mPromo(m)];
    if (killers && (killers[ply * 2] === m || killers[ply * 2 + 1] === m)) s += 5000;
    return s;
  }
  function Search(p, opts) { this.p = p; this.nodes = 0; this.stop = false; this.deadline = opts.deadline || 0; this.killers = new Int32Array(128); this.rand = opts.rand || 0; }
  Search.prototype.check = function () { if ((this.nodes & 2047) === 0 && this.deadline && Date.now() > this.deadline) this.stop = true; };
  Search.prototype.quiesce = function (alpha, beta, ply) {
    this.nodes++; this.check(); if (this.stop) return 0;
    var p = this.p, stand = evaluate(p); if (stand >= beta) return stand; if (stand > alpha) alpha = stand;
    if (ply > 12) return stand;
    var ms = legal(p, true), self = this, i, u, sc;
    ms.sort(function (a, b) { return orderScore(p, b, null, 0) - orderScore(p, a, null, 0); });
    for (i = 0; i < ms.length; i++) { u = make(p, ms[i]); sc = -this.quiesce(-beta, -alpha, ply + 1); unmake(p, u); if (this.stop) return 0; if (sc >= beta) return sc; if (sc > alpha) alpha = sc; }
    return alpha;
  };
  Search.prototype.ab = function (depth, alpha, beta, ply) {
    this.nodes++; this.check(); if (this.stop) return 0;
    var p = this.p, us = p.turn, chk = inCheck(p, us);
    if (chk) depth++;
    if (depth <= 0) return this.quiesce(alpha, beta, ply);
    if (p.half >= 100) return 0;
    var ms = legal(p), self = this, i, u, sc, best = -MATE - 1, bm = 0, killers = this.killers;
    if (!ms.length) return chk ? -MATE + ply : 0;
    ms.sort(function (a, b) { return orderScore(p, b, killers, ply) - orderScore(p, a, killers, ply); });
    for (i = 0; i < ms.length; i++) {
      u = make(p, ms[i]); sc = -this.ab(depth - 1, -beta, -alpha, ply + 1); unmake(p, u); if (this.stop) return 0;
      if (sc > best) { best = sc; bm = ms[i]; }
      if (sc > alpha) { alpha = sc; if (alpha >= beta) { if (!p.b[mTo(ms[i])]) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = ms[i]; } break; } }
    }
    return best;
  };
  // level: 1 beginner, 2 casual, 3 club, 4 strong. Returns { move, score, depth }
  function bestMove(pos, level, ms) {
    var p = pos.clone(); ms = ms || legal(p); if (!ms.length) return null; if (ms.length === 1) return { move: ms[0], score: 0, depth: 0 };
    var cfg = { 1: { depth: 1, noise: 140, ms: 150 }, 2: { depth: 2, noise: 45, ms: 350 }, 3: { depth: 3, noise: 8, ms: 900 }, 4: { depth: 6, noise: 0, ms: 1800 } }[level] || { depth: 2, noise: 45, ms: 350 };
    var deadline = Date.now() + cfg.ms, best = null, d, i, u, sc, results;
    for (d = 1; d <= cfg.depth; d++) {
      var s = new Search(p, { deadline: d === 1 ? 0 : deadline }); results = [];
      ms.sort(function (a, b) { return (best && a === best.move ? -1 : 0) - (best && b === best.move ? -1 : 0) || orderScore(p, b, null, 0) - orderScore(p, a, null, 0); });
      var alpha = -MATE - 1;
      for (i = 0; i < ms.length; i++) {
        u = make(p, ms[i]); sc = -s.ab(d - 1, -MATE - 1, cfg.noise ? MATE + 1 : -alpha, 1); unmake(p, u);
        if (s.stop) break; results.push({ move: ms[i], score: sc }); if (!cfg.noise && sc > alpha) alpha = sc;
      }
      if (s.stop) { if (!best && results.length) best = pick(results, cfg.noise); break; }
      best = pick(results, cfg.noise); best.depth = d;
      if (Math.abs(best.score) > MATE - 100) break;
    }
    return best || { move: ms[0], score: 0, depth: 0 };
  }
  function pick(results, noise) {
    var top = results.reduce(function (a, r) { return r.score > a.score ? r : a; }, results[0]);
    if (!noise) return { move: top.move, score: top.score };
    var cand = results.filter(function (r) { return r.score >= top.score - noise; });
    if (top.score > MATE - 100) return { move: top.move, score: top.score };
    var c = cand[Math.floor(Math.random() * cand.length)]; return { move: c.move, score: c.score };
  }

  root.SSChess = { fromFen: fromFen, toFen: toFen, START: START, legal: legal, make: make, unmake: unmake, status: status, inCheck: inCheck, san: san, uci: uci, parseUci: parseUci, positionKey: positionKey, bestMove: bestMove, perft: perft, from: mFrom, to: mTo, promo: mPromo, flag: mFlag, sqName: sqName };
  if (typeof module !== 'undefined') module.exports = root.SSChess;
})(typeof window !== 'undefined' ? window : globalThis);
