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
let moveCount = 0;

let audioCtx = null;
let musicTimer = null;
let musicOn = false;
let noteStep = 0;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 220.0, 261.63];

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playTone(freq, dur, gainVal, type = "triangle") {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function toggleMusic() {
  ensureAudio();
  musicOn = !musicOn;
  musicBtn.textContent = musicOn ? "Nhạc: Bật" : "Nhạc: Tắt";
  musicBtn.classList.toggle("active", musicOn);
  if (musicOn) {
    musicTimer = setInterval(() => {
      const f = SCALE[noteStep % SCALE.length];
      noteStep++;
      playTone(f, 0.72, 0.045, "sine");
      if (noteStep % 4 === 1) playTone(f / 2, 1.1, 0.028, "triangle");
    }, 620);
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

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#e8bc79";
  ctx.fillRect(0, 0, W, H);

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

  ctx.fillStyle = "#4d2b10";
  ctx.font = "bold 24px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("楚 河", PAD + CELL * 2, PAD + CELL * 4.5);
  ctx.fillText("漢 界", PAD + CELL * 6, PAD + CELL * 4.5);

  if (lastMove) {
    ctx.strokeStyle = "rgba(33, 128, 70, 0.8)";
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

    ctx.fillStyle = isSel ? "#fff2c2" : "#f7ebd2";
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
  playTone(captured ? 190 : 320, 0.08, 0.09, "triangle");
  draw();
  requestTurnState();
}

worker.onmessage = (e) => {
  if (e.data.type === "legal") {
    validMoves = e.data.moves;
    if (validMoves.length === 0) {
      gameOver = true;
      statusEl.textContent = turn === "r" ? "Bạn đã thua (chiếu bí)" : "Bạn thắng! AI hết nước";
      draw();
      return;
    }
    if (turn === "r") {
      if (e.data.inCheck) playTone(520, 0.16, 0.08, "sawtooth");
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
      selected = -1;
      statusEl.textContent = "Hòa cờ (AI đồng ý)";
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
  if (moveCount < 6) {
    statusEl.textContent = "Đánh ít nhất 3 hiệp mới cầu hòa";
    return;
  }
  worker.postMessage({ type: "drawOffer", board });
});

resignBtn.addEventListener("click", () => {
  if (gameOver) return;
  gameOver = true;
  selected = -1;
  statusEl.textContent = "Bạn đã xin thua — AI thắng";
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
  requestTurnState();
});

newBtn.addEventListener("click", () => {
  board = INITIAL.slice();
  history = [];
  turn = "r";
  selected = -1;
  lastMove = null;
  gameOver = false;
  moveCount = 0;
  requestTurnState();
});

labelEl.addEventListener("change", draw);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

draw();
requestTurnState();
