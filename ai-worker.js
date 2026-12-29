const VAL = { k: 10000, r: 900, c: 450, n: 400, b: 200, a: 200, p: 100 };

function cloneBoard(b) {
  return b.map((row) => row.slice());
}

function inside(r, c) {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function isRed(p) {
  return p && p === p.toUpperCase();
}

function sideOf(p) {
  if (!p) return null;
  return isRed(p) ? "r" : "b";
}

function findKing(b, side) {
  const target = side === "r" ? "K" : "k";
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (b[r][c] === target) return [r, c];
    }
  }
  return null;
}

function kingsFacing(b) {
  const rk = findKing(b, "r");
  const bk = findKing(b, "b");
  if (!rk || !bk || rk[1] !== bk[1]) return false;
  const col = rk[1];
  for (let r = bk[0] + 1; r < rk[0]; r++) {
    if (b[r][col]) return false;
  }
  return true;
}

function pseudoMovesFrom(b, r, c) {
  const p = b[r][c];
  if (!p) return [];
  const side = sideOf(p);
  const type = p.toLowerCase();
  const out = [];
  const push = (nr, nc) => {
    if (!inside(nr, nc)) return;
    if (sideOf(b[nr][nc]) === side) return;
    out.push([r, c, nr, nc]);
  };

  if (type === "k") {
    const rMin = side === "r" ? 7 : 0;
    const rMax = side === "r" ? 9 : 2;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= rMin && nr <= rMax && nc >= 3 && nc <= 5) push(nr, nc);
    }
  } else if (type === "a") {
    const rMin = side === "r" ? 7 : 0;
    const rMax = side === "r" ? 9 : 2;
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= rMin && nr <= rMax && nc >= 3 && nc <= 5) push(nr, nc);
    }
  } else if (type === "b") {
    const rMin = side === "r" ? 5 : 0;
    const rMax = side === "r" ? 9 : 4;
    for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= rMin && nr <= rMax && inside(nr, nc) && !b[r + dr / 2][c + dc / 2]) {
        push(nr, nc);
      }
    }
  } else if (type === "n") {
    const jumps = [
      [-2, -1, -1, 0], [-2, 1, -1, 0],
      [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [1, -2, 0, -1],
      [-1, 2, 0, 1], [1, 2, 0, 1]
    ];
    for (const [dr, dc, lr, lc] of jumps) {
      if (inside(r + lr, c + lc) && !b[r + lr][c + lc]) push(r + dr, c + dc);
    }
  } else if (type === "r") {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr, nc = c + dc;
      while (inside(nr, nc)) {
        if (!b[nr][nc]) out.push([r, c, nr, nc]);
        else {
          if (sideOf(b[nr][nc]) !== side) out.push([r, c, nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === "c") {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nr = r + dr, nc = c + dc, jumped = false;
      while (inside(nr, nc)) {
        if (!jumped) {
          if (!b[nr][nc]) out.push([r, c, nr, nc]);
          else jumped = true;
        } else if (b[nr][nc]) {
          if (sideOf(b[nr][nc]) !== side) out.push([r, c, nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === "p") {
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

function applyMove(b, m) {
  const nb = cloneBoard(b);
  nb[m[2]][m[3]] = nb[m[0]][m[1]];
  nb[m[0]][m[1]] = "";
  return nb;
}

function isInCheck(b, side) {
  if (kingsFacing(b)) return true;
  const k = findKing(b, side);
  if (!k) return true;
  const opp = side === "r" ? "b" : "r";
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (sideOf(b[r][c]) === opp) {
        const ms = pseudoMovesFrom(b, r, c);
        if (ms.some((m) => m[2] === k[0] && m[3] === k[1])) return true;
      }
    }
  }
  return false;
}

function legalMoves(b, side) {
  const all = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (sideOf(b[r][c]) === side) {
        for (const m of pseudoMovesFrom(b, r, c)) {
          const nb = applyMove(b, m);
          if (!isInCheck(nb, side)) all.push(m);
        }
      }
    }
  }
  return all;
}

function evaluate(b) {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = b[r][c];
      if (!p) continue;
      let v = VAL[p.toLowerCase()];
      if (p === "P" && r <= 4) v += 60 + (4 - r) * 10;
      if (p === "p" && r >= 5) v += 60 + (r - 5) * 10;
      if (p.toLowerCase() === "n" && c >= 2 && c <= 6 && r >= 2 && r <= 7) v += 15;
      score += sideOf(p) === "b" ? v : -v;
    }
  }
  return score;
}

function orderMoves(b, moves) {
  return moves.sort((a, z) => {
    const va = b[a[2]][a[3]] ? VAL[b[a[2]][a[3]].toLowerCase()] : 0;
    const vz = b[z[2]][z[3]] ? VAL[b[z[2]][z[3]].toLowerCase()] : 0;
    return vz - va;
  });
}

function alphaBeta(b, depth, alpha, beta, side) {
  const moves = orderMoves(b, legalMoves(b, side));
  if (moves.length === 0) return side === "b" ? -90000 - depth : 90000 + depth;
  if (depth === 0) return evaluate(b);

  if (side === "b") {
    let best = -Infinity;
    for (const m of moves) {
      const val = alphaBeta(applyMove(b, m), depth - 1, alpha, beta, "r");
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = alphaBeta(applyMove(b, m), depth - 1, alpha, beta, "b");
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

self.onmessage = (e) => {
  const { type, board, side, depth } = e.data;
  if (type === "legal") {
    self.postMessage({
      type: "legal",
      moves: legalMoves(board, side),
      inCheck: isInCheck(board, side)
    });
    return;
  }
  if (type === "best") {
    const moves = orderMoves(board, legalMoves(board, "b"));
    let bestMove = null;
    let bestVal = -Infinity;
    for (const m of moves) {
      const val = alphaBeta(applyMove(board, m), depth - 1, -Infinity, Infinity, "r");
      if (val > bestVal) {
        bestVal = val;
        bestMove = m;
      }
    }
    self.postMessage({ type: "best", move: bestMove });
  }
};
