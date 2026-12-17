/* Runs the chess search off the main thread so the page never freezes while the computer thinks. */
importScripts('chess-engine.js');
self.onmessage = function (e) {
  var d = e.data, pos = self.SSChess.fromFen(d.fen), r = self.SSChess.bestMove(pos, d.level);
  self.postMessage({ id: d.id, uci: r && r.move ? self.SSChess.uci(r.move) : null, score: r ? r.score : 0 });
};
