const INITIAL = [
  "r","n","b","a","k","a","b","n","r",
  "","","","","","","","","",
  "","c","","","","","","c","",
  "p","","p","","p","","p","","p",
  "","","","","","","","","",
  "","","","","","","","","",
  "P","","P","","P","","P","","P",
  "","C","","","","","","C","",
  "","","","","","","","","",
  "R","N","B","A","K","A","B","N","R"
];

const LABELS = {
  han: {
    K: "帥", A: "仕", B: "相", N: "傌", R: "俥", C: "炮", P: "兵",
    k: "將", a: "士", b: "象", n: "馬", r: "車", c: "砲", p: "卒"
  },
  vi: {
    K: "Tg", A: "Sĩ", B: "Tự", N: "Mã", R: "Xe", C: "Ph", P: "Bt",
    k: "Tg", a: "Sĩ", b: "Tự", n: "Mã", r: "Xe", c: "Ph", p: "Ch"
  }
};

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const depthEl = document.getElementById("depth");
const labelEl = document.getElementById("labelMode");
const musicBtn = document.getElementById("musicBtn");
const drawBtn = document.getElementById("drawBtn");
const resignBtn = document.getElementById("resignBtn");
const undoBtn = document.getElementById("undoBtn");
const newBtn = document.getElementById("newBtn");

const worker = new Worker("./ai-worker.js");
worker.onerror = (err) => {
  statusEl.textContent = "Lỗi AI dòng " + err.lineno + ": " + err.message;
};

let board = INITIAL.slice();
let history = [];
let turn = "r";
let selected = -1;
let validMoves = [];
let lastMove = null;
let gameOver = false;
let outcome = null;
let moveCount = 0;

let audioCtx = null;
let musicTimer = null;
let musicOn = false;
let noteStep = 0;

// Giai điệu ngũ cung trầm kiểu cổ cầm / tạng cờ quý tộc
const NOBLE_MELODY = [
  [293.66, 146.83], [0, 0], [329.63, 0], [392.0, 196.0],
  [440.0, 220.0], [0, 0], [392.0, 0], [329.63, 0],
  [293.66, 146.83], [261.63, 0], [220.0, 110.0], [0, 0],
  [261.63, 0], [293.66, 146.83], [0, 0], [0, 0]
];

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function pluck(freq, dur, gainVal, delay = 0, type = "triangle") {
  if (!audioCtx || !freq) return;
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.exponentialRampToValueAtTime(380, now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

function playWinFanfare() {
  ensureAudio();
  const notes = [293.66, 392.0, 440.0, 587.33, 659.25, 783.99];
  notes.forEach((f, i) => pluck(f, 0.45, 0.085, i * 0.11, "triangle"));
  pluck(587.33, 1.1, 0.06, 0.68, "sine");
}

function playLoseMelody() {
  ensureAudio();
  const notes = [392.0, 329.63, 293.66, 261.63, 220.0];
  notes.forEach((f, i) => pluck(f, 0.65, 0.075, i * 0.24, "sine"));
}

function playDrawChord() {
  ensureAudio();
  pluck(293.66, 0.85, 0.06, 0, "sine");
  pluck(440.0, 0.85, 0.055, 0.12, "sine");
}

function toggleMusic() {
  ensureAudio();
  musicOn = !musicOn;
  musicBtn.textContent = musicOn ? "Nhạc: Bật" : "Nhạc: Tắt";
  musicBtn.classList.toggle("active", musicOn);
  if (musicOn) {
    musicTimer = setInterval(() => {
      const [lead, bass] = NOBLE_MELODY[noteStep % NOBLE_MELODY.length];
      noteStep++;
      if (lead) pluck(lead, 1.25, 0.05, 0, "triangle");
      if (bass) pluck(bass, 1.8, 0.038, 0.02, "sine");
    }, 560);
  } else {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

const W = 540, H = 600, PAD = 34;
const CELL = (W - PAD * 2) / 8;
canvas.width = W;
canvas.height = H;

function pos(idx) {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  return [PAD + c * CELL, PAD + r * CELL];
}

function drawCornerFret(x, y, sx, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = "rgba(92, 47, 16, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(22, 0);
  ctx.lineTo(22, 10);
  ctx.lineTo(10, 10);
  ctx.lineTo(10, 18);
  ctx.lineTo(0, 18);
  ctx.stroke();
  ctx.restore();
}

function drawImperialBackground() {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#ebd09c");
  grad.addColorStop(0.5, "#dfba77");
  grad.addColorStop(1, "#cfa15a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Vân gỗ cổ nhẹ
  ctx.strokeStyle = "rgba(110, 62, 20, 0.07)";
  ctx.lineWidth = 1.5;
  for (let y = 8; y < H; y += 11) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + Math.sin(y) * 5, W * 0.7, y - Math.cos(y) * 5, W, y);
    ctx.stroke();
  }

  // Khung kép và hoa văn hồi văn 4 góc phong kiến
  ctx.strokeStyle = "#5c2f10";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  drawCornerFret(16, 16, 1, 1);
  drawCornerFret(W - 16, 16, -1, 1);
  drawCornerFret(16, H - 16, 1, -1);
  drawCornerFret(W - 16, H - 16, -1, -1);

  // Hoa văn mây triện mờ giữa sông
  ctx.strokeStyle = "rgba(92, 47, 16, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 10, 0, Math.PI * 2);
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawImperialBackground();

  ctx.strokeStyle = "#4d2b10";
  ctx.lineWidth = 2;

  for (let r = 0; r < 10; r++) {
    const [x1, y] = pos(r * 9);
    const [x2] = pos(r * 9 + 8);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }

  for (let c = 0; c < 9; c++) {
    const [x, y0] = pos(c);
    const [, y4] = pos(36 + c);
    const [, y5] = pos(45 + c);
    const [, y9] = pos(81 + c);
    ctx.beginPath();
    if (c === 0 || c === 8) {
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y9);
    } else {
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y4);
      ctx.moveTo(x, y5);
      ctx.lineTo(x, y9);
    }
    ctx.stroke();
  }

  const palaces = [];
  palaces.push(Array(3, 23));
  palaces.push(Array(5, 21));
  palaces.push(Array(66, 86));
  palaces.push(Array(68, 84));
  for (const [a, b] of palaces) {
    const [x1, y1] = pos(a);
    const [x2, y2] = pos(b);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.fillStyle = "#4a2409";
  ctx.font = "bold 24px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("楚 河", PAD + CELL * 1.8, PAD + CELL * 4.5);
  ctx.fillText("漢 界", PAD + CELL * 6.2, PAD + CELL * 4.5);

  if (lastMove) {
    ctx.strokeStyle = "rgba(33, 128, 70, 0.85)";
    ctx.lineWidth = 3;
    for (const sq of lastMove) {
      const [x, y] = pos(sq);
      ctx.beginPath();
      ctx.arc(x, y, CELL * 0.44, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (selected >= 0) {
    for (const m of validMoves) {
      if (m[0] !== selected) continue;
      const [x, y] = pos(m[1]);
      ctx.fillStyle = board[m[1]] ? "rgba(180, 30, 30, 0.36)" : "rgba(33, 128, 70, 0.58)";
      ctx.beginPath();
      ctx.arc(x, y, board[m[1]] ? CELL * 0.45 : 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const mode = labelEl.value;
  for (let i = 0; i < 90; i++) {
    const p = board[i];
    if (!p) continue;
    const [x, y] = pos(i);
    const red = p === p.toUpperCase();
    const isSel = selected === i;

    ctx.fillStyle = isSel ? "#fff2c2" : "#f8ecd4";
    ctx.strokeStyle = red ? "#9e1c1c" : "#1f1f1f";
    ctx.lineWidth = isSel ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(x, y, CELL * 0.41, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = red ? "#9e1c1c" : "#1f1f1f";
    ctx.font = mode === "han" ? "bold 27px serif" : "bold 17px sans-serif";
    ctx.fillText(LABELS[mode][p], x, y + 1);
  }

  if (outcome === "draw") {
    ctx.fillStyle = "rgba(44, 26, 11, 0.55)";
    ctx.fillRect(90, 235, W - 180, 130);
    ctx.strokeStyle = "#e8c47a";
    ctx.lineWidth = 3;
    ctx.strokeRect(90, 235, W - 180, 130);
    ctx.font = "54px sans-serif";
    ctx.fillText("🤝", W / 2, 286);
    ctx.fillStyle = "#fff6e3";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Hòa cờ — Bắt tay!", W / 2, 338);
  }
}

function requestTurnState() {
  worker.postMessage({ type: "legal", board, side: turn });
}

function commitMove(m) {
  const captured = Boolean(board[m[1]]);
  history.push({ board: board.slice(), lastMove, moveCount });
  board[m[1]] = board[m[0]];
  board[m[0]] = "";
  lastMove = m;
  selected = -1;
  moveCount++;
  turn = turn === "r" ? "b" : "r";
  pluck(captured ? 185 : 310, 0.09, 0.09, 0, "triangle");
  draw();
  requestTurnState();
}

worker.onmessage = (e) => {
  if (e.data.type === "legal") {
    validMoves = e.data.moves;
    if (validMoves.length === 0) {
      gameOver = true;
      if (turn === "r") {
        outcome = "lose";
        statusEl.textContent = "Bạn đã thua (chiếu bí)";
        playLoseMelody();
      } else {
        outcome = "win";
        statusEl.textContent = "Bạn thắng! AI hết nước";
        playWinFanfare();
      }
      draw();
      return;
    }
    if (turn === "r") {
      if (e.data.inCheck) pluck(520, 0.18, 0.08, 0, "sawtooth");
      statusEl.textContent = e.data.inCheck ? "Đang bị chiếu! Lượt bạn" : "Lượt của bạn (Đỏ)";
      draw();
    } else {
      statusEl.textContent = "AI đang tính sâu...";
      worker.postMessage({ type: "best", board, depth: Number(depthEl.value) });
    }
  } else if (e.data.type === "best" && turn === "b" && !gameOver) {
    if (e.data.move) commitMove(e.data.move);
  } else if (e.data.type === "drawReply" && !gameOver) {
    if (e.data.accept) {
      gameOver = true;
      outcome = "draw";
      selected = -1;
      statusEl.textContent = "🤝 Hòa cờ (AI đồng ý)";
      playDrawChord();
      draw();
    } else {
      statusEl.textContent = "AI từ chối hòa — đánh tiếp!";
    }
  }
};

canvas.addEventListener("pointerdown", (e) => {
  if (turn !== "r" || gameOver) return;
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  const c = Math.round((x - PAD) / CELL);
  const r = Math.round((y - PAD) / CELL);
  if (r < 0 || r > 9 || c < 0 || c > 8) return;
  const idx = r * 9 + c;

  if (selected >= 0) {
    const move = validMoves.find((m) => m[0] === selected && m[1] === idx);
    if (move) {
      commitMove(move);
      return;
    }
  }

  const p = board[idx];
  selected = p && p === p.toUpperCase() ? idx : -1;
  draw();
});

musicBtn.addEventListener("click", toggleMusic);

drawBtn.addEventListener("click", () => {
  if (gameOver || turn !== "r") return;
  ensureAudio();
  if (moveCount < 6) {
    statusEl.textContent = "Đánh ít nhất 3 hiệp mới cầu hòa";
    return;
  }
  worker.postMessage({ type: "drawOffer", board });
});

resignBtn.addEventListener("click", () => {
  if (gameOver) return;
  ensureAudio();
  gameOver = true;
  outcome = "lose";
  selected = -1;
  statusEl.textContent = "Bạn đã xin thua — AI thắng";
  playLoseMelody();
  draw();
});

undoBtn.addEventListener("click", () => {
  if (turn !== "r" || history.length < 2) return;
  history.pop();
  const prev = history.pop();
  board = prev.board;
  lastMove = prev.lastMove;
  moveCount = prev.moveCount;
  selected = -1;
  gameOver = false;
  outcome = null;
  requestTurnState();
});

newBtn.addEventListener("click", () => {
  board = INITIAL.slice();
  history = [];
  turn = "r";
  selected = -1;
  lastMove = null;
  gameOver = false;
  outcome = null;
  moveCount = 0;
  requestTurnState();
});

labelEl.addEventListener("change", draw);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

draw();
requestTurnState();
