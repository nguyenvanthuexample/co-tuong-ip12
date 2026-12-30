const VAL = { k: 10000, r: 900, c: 450, n: 410, b: 210, a: 210, p: 100 };
const parsePST = (rows) => rows.join(" ").trim().split(/\s+/).map(Number);

const PST = {
  p: parsePST([
    "9 9 9 12 14 12 9 9 9",
    "19 24 34 42 46 42 34 24 19",
    "19 24 32 38 40 38 32 24 19",
    "19 23 27 30 32 30 27 23 19",
    "14 18 20 27 30 27 20 18 14",
    "7 0 13 0 16 0 13 0 7",
    "7 0 7 0 15 0 7 0 7",
    "0 0 0 0 0 0 0 0 0",
    "0 0 0 0 0 0 0 0 0",
    "0 0 0 0 0 0 0 0 0"
  ]),
  n: parsePST([
    "4 8 16 12 4 12 16 8 4",
    "4 10 28 16 8 16 28 10 4",
    "12 14 16 20 18 20 16 14 12",
    "8 24 18 24 20 24 18 24 8",
    "6 16 14 18 16 18 14 16 6",
    "4 12 16 14 12 14 16 12 4",
    "2 6 8 6 10 6 8 6 2",
    "4 2 8 8 4 8 8 2 4",
    "0 2 4 4 -2 4 4 2 0",
    "0 -4 0 0 0 0 0 -4 0"
  ]),
  c: parsePST([
    "6 4 0 -10 -12 -10 0 4 6",
    "2 2 0 -4 -14 -4 0 2 2",
    "2 2 0 -10 -8 -10 0 2 2",
    "0 0 -2 4 10 4 -2 0 0",
    "0 0 0 2 8 2 0 0 0",
    "-2 0 4 2 6 2 4 0 -2",
    "0 0 0 2 4 2 0 0 0",
    "4 0 8 6 10 6 8 0 4",
    "0 2 4 6 6 6 4 2 0",
    "0 0 2 6 6 6 2 0 0"
  ]),
  r: parsePST([
    "14 14 12 18 16 18 12 14 14",
    "16 20 18 24 26 24 18 20 16",
    "12 12 12 18 18 18 12 12 12",
    "12 18 16 22 22 22 16 18 12",
    "12 14 12 18 18 18 12 14 12",
    "12 16 14 20 20 20 14 16 12",
    "6 10 8 14 14 14 8 10 6",
    "4 8 6 14 12 14 6 8 4",
    "8 4 8 16 8 16 8 4 8",
    "-2 10 6 14 12 14 6 10 -2"
  ])
};

const isRed = (p) => p && p <= "Z";
const sideOf = (p) => (p ? (p <= "Z" ? "r" : "b") : null);
const tt = new Map();
let stopAt = 0;
let aborted = false;

function findKing(b, side) {
  const k = side === "r" ? "K" : "k";
  for (let i = 0; i < 90; i++) if (b[i] === k) return i;
  return -1;
}

function kingsFacing(b) {
  const rk = findKing(b, "r");
  const bk = findKing(b, "b");
  if (rk < 0 || bk < 0 || rk % 9 !== bk % 9) return false;
  for (let i = bk + 9; i < rk; i += 9) if (b[i]) return false;
  return true;
}

function pseudoFrom(b, i) {
  const p = b[i];
  if (!p) return [];
  const side = sideOf(p);
  const t = p.toLowerCase();
  const r = (i / 9) | 0;
  const c = i % 9;
  const out = [];
  const push = (nr, nc) => {
    if (nr < 0 || nr > 9 || nc < 0 || nc > 8) return;
    const to = nr * 9 + nc;
    if (sideOf(b[to]) === side) return;
    out.push([i, to]);
  };

  if (t === "k" || t === "a") {
    const rMin = side === "r" ? 7 : 0;
    const rMax = side === "r" ? 9 : 2;
    const dirs = t === "k" ? [[1,0],[-1,0],[0,1],[0,-1]] : [[1,1],[1,-1],[-1,1],[-1,-1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr >= rMin && nr <= rMax && nc >= 3 && nc <= 5) push(nr, nc);
    }
  } else if (t === "b") {
    const rMin = side === "r" ? 5 : 0;
    const rMax = side === "r" ? 9 : 4;
    for (const [dr, dc] of [[2,2],[2,-2],[-2,2],[-2,-2]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= rMin && nr <= rMax && nc >= 0 && nc <= 8 && !b[(r + dr / 2) * 9 + c + dc / 2]) {
        push(nr, nc);
      }
    }
  } else if (t === "n") {
    const jumps = [
      [-2,-1,-1,0],[-2,1,-1,0],[2,-1,1,0],[2,1,1,0],
      [-1,-2,0,-1],[1,-2,0,-1],[-1,2,0,1],[1,2,0,1]
    ];
    for (const [dr, dc, lr, lc] of jumps) {
      const lr2 = r + lr, lc2 = c + lc;
      if (lr2 >= 0 && lr2 <= 9 && lc2 >= 0 && lc2 <= 8 && !b[lr2 * 9 + lc2]) {
        push(r + dr, c + dc);
      }
    }
  } else if (t === "r") {
    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr <= 9 && nc >= 0 && nc <= 8) {
        const to = nr * 9 + nc;
        if (!b[to]) out.push([i, to]);
        else {
          if (sideOf(b[to]) !== side) out.push([i, to]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (t === "c") {
    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      let nr = r + dr, nc = c + dc, jumped = false;
      while (nr >= 0 && nr <= 9 && nc >= 0 && nc <= 8) {
        const to = nr * 9 + nc;
        if (!jumped) {
          if (!b[to]) out.push([i, to]);
          else jumped = true;
        } else if (b[to]) {
          if (sideOf(b[to]) !== side) out.push([i, to]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (t === "p") {
    const dir = side === "r" ? -1 : 1;
    const crossed = side === "r" ? r <= 4 : r >= 5;
    push(r + dir, c);
    if (crossed) {
      push(r, c - 1);
      push(r, c + 1);
    }
  }
  return out;
}

function isInCheck(b, side) {
  if (kingsFacing(b)) return true;
  const k = findKing(b, side);
  if (k < 0) return true;
  const opp = side === "r" ? "b" : "r";
  for (let i = 0; i < 90; i++) {
    if (sideOf(b[i]) === opp) {
      const ms = pseudoFrom(b, i);
      for (let j = 0; j < ms.length; j++) if (ms[j][1] === k) return true;
    }
  }
  return false;
}

function genMoves(b, side, capsOnly = false) {
  const out = [];
  for (let i = 0; i < 90; i++) {
    if (sideOf(b[i]) !== side) continue;
    const ms = pseudoFrom(b, i);
    for (let j = 0; j < ms.length; j++) {
      const m = ms[j];
      if (capsOnly && !b[m[1]]) continue;
      const cap = b[m[1]];
      b[m[1]] = b[m[0]];
      b[m[0]] = "";
      if (!isInCheck(b, side)) out.push(m);
      b[m[0]] = b[m[1]];
      b[m[1]] = cap;
    }
  }
  return out;
}

function evaluate(b) {
  let score = 0;
  const bk = findKing(b, "b");
  const bkCol = bk >= 0 ? bk % 9 : 4;

  for (let i = 0; i < 90; i++) {
    const p = b[i];
    if (!p) continue;
    const t = p.toLowerCase();
    const s = sideOf(p);
    const r = (i / 9) | 0;
    const c = i % 9;
    let v = VAL[t];
    if (PST[t]) {
      const rr = s === "r" ? r : 9 - r;
      v += PST[t][rr * 9 + c] * 2;
    } else if (t === "a" || t === "b") {
      if (c === 4 || (t === "b" && (c === 2 || c === 6))) v += 12;
    }

    if (t === "r") {
      let openSteps = 0;
      for (let rr = r - 1; rr >= 0 && !b[rr * 9 + c]; rr--) openSteps++;
      for (let rr = r + 1; rr <= 9 && !b[rr * 9 + c]; rr++) openSteps++;
      v += openSteps * 4;
    }

    if (p === "C" && c === bkCol && bk >= 0 && r > ((bk / 9) | 0)) {
      let screens = 0;
      for (let rr = ((bk / 9) | 0) + 1; rr < r; rr++) if (b[rr * 9 + c]) screens++;
      if (screens === 1) v += 55;
    }

    score += s === "b" ? v : -v;
  }  
  let totalPieces = 0;
  for (let i = 0; i < 90; i++) if (b[i]) totalPieces++;
  if (totalPieces >= 28) {
    if (b[1] === "n") score -= 28;
    if (b[7] === "n") score -= 28;
    if (b[0] === "r") score -= 18;
    if (b[8] === "r") score -= 18;
    for (let r = 4; r <= 6; r++) {
      for (let c = 0; c < 9; c++) {
        if (b[r * 9 + c] === "c") score -= 45;
      }
    }
  }

  return score;
}

function moveScore(b, m, hashMove) {
  if (hashMove && m[0] === hashMove[0] && m[1] === hashMove[1]) return 1000000;
  const cap = b[m[1]];
  if (!cap) return 0;
  return VAL[cap.toLowerCase()] * 10 - VAL[b[m[0]].toLowerCase()];
}

function orderMoves(b, moves, hashMove) {
  return moves.sort((a, z) => moveScore(b, z, hashMove) - moveScore(b, a, hashMove));
}

function keyOf(b, side) {
  let s = side;
  for (let i = 0; i < 90; i++) s += b[i] || ".";
  return s;
}

function hasMajor(b, side) {
  for (let i = 0; i < 90; i++) {
    if (sideOf(b[i]) === side) {
      const t = b[i].toLowerCase();
      if (t === "r" || t === "c" || t === "n") return true;
    }
  }
  return false;
}

function quiescence(b, alpha, beta, side, qd) {
  if (performance.now() > stopAt) {
    aborted = true;
    return 0;
  }
  const stand = side === "b" ? evaluate(b) : -evaluate(b);
  if (qd === 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;

  const caps = orderMoves(b, genMoves(b, side, true), null);
  const opp = side === "b" ? "r" : "b";
  for (let i = 0; i < caps.length; i++) {
    const m = caps[i];
    const cap = b[m[1]];
    b[m[1]] = b[m[0]];
    b[m[0]] = "";
    const val = -quiescence(b, -beta, -alpha, opp, qd - 1);
    b[m[0]] = b[m[1]];
    b[m[1]] = cap;
    if (aborted) return 0;
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

function negamax(b, depth, alpha, beta, side, allowNull) {
  if (performance.now() > stopAt) {
    aborted = true;
    return 0;
  }
  const key = keyOf(b, side);
  const cached = tt.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === 0) return cached.val;
    if (cached.flag === 1 && cached.val > alpha) alpha = cached.val;
    else if (cached.flag === 2 && cached.val < beta) beta = cached.val;
    if (alpha >= beta) return cached.val;
  }

  const moves = genMoves(b, side, false);
  if (moves.length === 0) return -90000 - depth;
  if (depth <= 0) return quiescence(b, alpha, beta, side, 6);

  const opp = side === "b" ? "r" : "b";
  

  orderMoves(b, moves, cached ? cached.move : null);
  const origAlpha = alpha;
  let bestVal = -Infinity;
  let bestMove = moves[0];

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const cap = b[m[1]];
    b[m[1]] = b[m[0]];
    b[m[0]] = "";
    const val = -negamax(b, depth - 1, -beta, -alpha, opp, true);
    b[m[0]] = b[m[1]];
    b[m[1]] = cap;
    if (aborted) return 0;
    if (val > bestVal) {
      bestVal = val;
      bestMove = m;
    }
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }

  let flag = 0;
  if (bestVal <= origAlpha) flag = 2;
  else if (bestVal >= beta) flag = 1;
  if (tt.size > 60000) tt.clear();
  tt.set(key, { depth, val: bestVal, flag, move: bestMove });
  return bestVal;
}

const BOOK = [
  { from: 70, to: 67, reply: [7, 24] },
  { from: 64, to: 67, reply: [1, 20] },
  { from: 83, to: 67, reply: [25, 22] },
  { from: 87, to: 67, reply: [19, 22] }
];

self.onmessage = (e) => {
  const { type, board, side, depth } = e.data;
  if (type === "legal") {
    self.postMessage({
      type: "legal",
      moves: genMoves(board, side, false),
      inCheck: isInCheck(board, side)
    });
    return;
  }
  if (type === "drawOffer") {
    const ev = evaluate(board);
    self.postMessage({ type: "drawReply", accept: ev <= 120 });
    return;
  }
  if (type === "best") {
    let pieces = 0;
    for (let i = 0; i < 90; i++) if (board[i]) pieces++;
    if (pieces === 32) {
      for (const entry of BOOK) {
        if (!board[entry.from] && board[entry.to] === "C") {
          self.postMessage({ type: "best", move: entry.reply });
          return;
        }
      }
    }

    const budgetMs = depth <= 2 ? 1200 : depth === 3 ? 4500 : 12000;
    const maxDepth = depth <= 2 ? 5 : depth === 3 ? 7 : 10;
    stopAt = performance.now() + budgetMs;
    aborted = false;

    const rootMoves = orderMoves(board, genMoves(board, "b", false), null);
    let chosen = rootMoves[0] || null;

    for (let d = 2; d <= maxDepth; d++) {
      let bestMove = chosen;
      let bestVal = -Infinity;
      orderMoves(board, rootMoves, chosen);
      for (let i = 0; i < rootMoves.length; i++) {
        const m = rootMoves[i];
        const cap = board[m[1]];
        board[m[1]] = board[m[0]];
        board[m[0]] = "";
        const val = -negamax(board, d - 1, -Infinity, Infinity, "r", true);
        board[m[0]] = board[m[1]];
        board[m[1]] = cap;
        if (aborted) break;
        if (val > bestVal) {
          bestVal = val;
          bestMove = m;
        }
      }
      if (aborted) break;
      chosen = bestMove;
    }
    self.postMessage({ type: "best", move: chosen });
  }
};
