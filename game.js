const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Overlay & button elements
const uiOverlay = document.getElementById("uiOverlay");
const overlayCard = document.getElementById("overlayCard");
const overlayTitle = document.getElementById("overlayTitle");
const overlayDesc = document.getElementById("overlayDesc");
const overlayStats = document.getElementById("overlayStats");
const actionBtn = document.getElementById("actionBtn");
const muteBtn = document.getElementById("muteBtn");

const playerSpeed = 5;
const playerColor = "#f8fafc";
const playerOutline = "#0f172a";
const playerScale = 1;
const winScore = 100;
const initialTime = 30;
const coinPickupEffectDurationMs = 1500;

let gameState = "start"; // "start" | "playing" | "gameOver" | "win"
let endReason = "";
let score = 0;
let timeLeft = initialTime;
let lastTime = 0;
let isMuted = false;

// Score
const floatingTexts = [];
let screenFlashAlpha = 0;
let screenFlashColor = "rgba(74, 222, 128, 0.25)";
let screenFlashExpiresAt = 0;

// SFX sources
const sounds = {
  coin: new Audio("SFX/taco_bell.mp3"),
  gameOver: new Audio("SFX/deltarune_encounter.mp3"),
  win: new Audio("SFX/trevor-ringtone.mp3")
};

function playSound(sound) {
  if (isMuted || !sound) return;
  sound.currentTime = 0;
  sound.play().catch(() => {
  });
}

function playCoinSound() {
  playSound(sounds.coin);
}

function playGameOverSound() {
  playSound(sounds.gameOver);
}

function playWinSound() {
  playSound(sounds.win);
}

// Environment objects
const building1 = {
  x: 450,
  y: 150,
  width: 70,
  height: 350,
  color: "#38bdf8"
};

const building2 = {
  x: 580,
  y: 150,
  width: 70,
  height: 350,
  color: "#38bdf8"
};

const playerShapes = [
  { x: 0, y: 20, width: 100, height: 30 },
  { x: 0, y: 10, width: 20, height: 20 },
  { x: 40, y: 0, width: 20, height: 70 }
];

const coins = [
  { x: 300, y: 300, width: 44, height: 44, color: "#4ade80" },
  { x: 350, y: 100, width: 44, height: 44, color: "#4ade80" },
  { x: 700, y: 400, width: 44, height: 44, color: "#4ade80" },
  { x: 700, y: 200, width: 44, height: 44, color: "#4ade80" }
];

const coinStarts = coins.map(coin => ({ x: coin.x, y: coin.y }));

const spike = {
  x: 200,
  y: 220,
  width: 72,
  height: 72,
  color: "#ef4444"
};

const player = {
  x: 50,
  y: 5,
  width: 100,
  height: 70,
  speed: playerSpeed
};

const keys = {};

function drawObject(obj, color = obj.color, scale = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(obj.x * scale, obj.y * scale, obj.width * scale, obj.height * scale);
}

function drawCoinVisual(coin) {
  const cx = coin.x + coin.width / 2;
  const cy = coin.y + coin.height / 2;
  const radius = coin.width / 2;

  ctx.save();
  ctx.fillStyle = coin.color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#bbf7d0";
  ctx.stroke();

  ctx.fillStyle = "#052e16";
  ctx.font = "bold 18px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Hi", cx, cy + 1);
  ctx.restore();
}

function drawSpikeVisual(s) {
  ctx.save();
  ctx.fillStyle = s.color;
  ctx.fillRect(s.x, s.y, s.width, s.height);

  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.moveTo(s.x + s.width / 2, s.y + 10);
  ctx.lineTo(s.x + s.width - 10, s.y + s.height / 2);
  ctx.lineTo(s.x + s.width / 2, s.y + s.height - 10);
  ctx.lineTo(s.x + 10, s.y + s.height / 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#fca5a5";
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x + 2, s.y + 2, s.width - 4, s.height - 4);
  ctx.restore();
}

function spawnCoinFeedback(x, y) {
  const expiresAt = performance.now() + coinPickupEffectDurationMs;
  floatingTexts.push({
    x,
    y: y - 10,
    vy: -1.4,
    text: "+5",
    alpha: 1,
    expiresAt
  });

  screenFlashColor = "rgba(74, 222, 128, 0.14)";
  screenFlashAlpha = 0.14;
  screenFlashExpiresAt = expiresAt;
}

function updateEffects() {
  const now = performance.now();
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y += ft.vy;
    ft.alpha = Math.max(0, (ft.expiresAt - now) / coinPickupEffectDurationMs);
    if (now >= ft.expiresAt) {
      floatingTexts.splice(i, 1);
    }
  }

  if (now >= screenFlashExpiresAt) {
    screenFlashAlpha = 0;
  } else {
    screenFlashAlpha = 0.14 * Math.max(0, (screenFlashExpiresAt - now) / coinPickupEffectDurationMs);
  }
}

function drawEffects() {
  if (screenFlashAlpha > 0) {
    ctx.save();
    ctx.fillStyle = screenFlashColor.replace(/[\d.]+\)$/, `${screenFlashAlpha})`);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  floatingTexts.forEach(ft => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.alpha);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

function isColliding(a, b) {
  return a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
}

function syncOverlayUI() {
  overlayCard.classList.remove("gameover-theme", "win-theme");

  if (gameState === "playing") {
    uiOverlay.classList.add("hidden");
    return;
  }

  uiOverlay.classList.remove("hidden");

  if (gameState === "start") {
    overlayTitle.textContent = "NINER RUSH";
    overlayTitle.style.color = "#ffd43b";
    overlayDesc.innerHTML =
      "Collect as many green circles as you can before time runs out!<br>" +
      "Avoid the Red Squares!";
    overlayStats.classList.add("hidden");
    actionBtn.textContent = "START";
  } else if (gameState === "gameOver") {
    overlayCard.classList.add("gameover-theme");
    overlayTitle.textContent = "GAME OVER";
    overlayTitle.style.color = "#ff595e";
    overlayDesc.textContent =
      endReason === "spike"
        ? "You touched a Red Square and died a horrible death! Bozo!"
        : "Time has run out, the trade center is gone.";
    overlayStats.classList.remove("hidden");
    overlayStats.textContent = `Final Score: ${score} / ${winScore}  |  Time Left: ${Math.max(0, timeLeft)}s`;
    actionBtn.textContent = "RESTART";
  } else if (gameState === "win") {
    overlayCard.classList.add("win-theme");
    overlayTitle.textContent = "YOU WIN!";
    overlayTitle.style.color = "#ffd43b";
    overlayDesc.textContent = "Great! You saved the world trade center before the timer ran out.";
    overlayStats.classList.remove("hidden");
    overlayStats.textContent = `Final Score: ${score} / ${winScore}  |  Time Left: ${Math.max(0, timeLeft)}s`;
    actionBtn.textContent = "RESTART";
  }
}

function resetGame() {
  score = 0;
  timeLeft = initialTime;
  endReason = "";
  floatingTexts.length = 0;
  screenFlashAlpha = 0;

  player.x = 50;
  player.y = 5;

  coins.forEach((coin, index) => {
    coin.x = coinStarts[index].x;
    coin.y = coinStarts[index].y;
  });

  gameState = "playing";
  lastTime = performance.now();
  syncOverlayUI();
}

function setGameState(nextState, reason = "") {
  if (gameState === nextState) return;
  gameState = nextState;
  endReason = reason;
  syncOverlayUI();

  if (nextState === "gameOver") {
    playGameOverSound();
  } else if (nextState === "win") {
    playWinSound();
  }
}

function drawHUD() {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(14, 12, 235, 74);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 12, 235, 74);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`Score: ${score} / ${winScore}`, 26, 22);

  ctx.fillStyle = timeLeft <= 5 ? "#f87171" : "#38bdf8";
  ctx.fillText(`Timer: ${Math.max(0, timeLeft)}s`, 26, 52);
  ctx.restore();
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Obstacles
  drawObject(building1);
  drawObject(building2);
  drawSpikeVisual(spike);

  // Coins
  coins.forEach(coin => drawCoinVisual(coin));

  // Player 
  ctx.save();
  ctx.translate(player.x, player.y);
  playerShapes.forEach(shape => {
    drawObject(shape, playerColor, playerScale);
    ctx.strokeStyle = playerOutline;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      shape.x * playerScale,
      shape.y * playerScale,
      shape.width * playerScale,
      shape.height * playerScale
    );
  });

  ctx.fillStyle = playerOutline;
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("   9 - NINER", 50, 35);
  ctx.restore();

  drawEffects();

  drawHUD();
}

actionBtn.addEventListener("click", () => {
  if (gameState !== "playing") {
    resetGame();
  }
});

muteBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  muteBtn.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
  muteBtn.setAttribute("aria-pressed", String(isMuted));

  Object.values(sounds).forEach(sound => {
    sound.muted = isMuted;
  });
});

document.addEventListener("keydown", event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys[key] = true;

  if (event.key === "Enter" && gameState !== "playing") {
    event.preventDefault();
    resetGame();
  }

  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
    event.preventDefault();
  }
});

document.addEventListener("keyup", event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys[key] = false;
});

window.addEventListener("blur", () => {
  Object.keys(keys).forEach(key => {
    keys[key] = false;
  });
});

function update() {
  updateEffects();

  if (gameState !== "playing") {
    return;
  }

  if ((keys["ArrowUp"] || keys["w"]) && player.y > 0) {
    player.y = Math.max(0, player.y - player.speed);
  }
  if ((keys["ArrowDown"] || keys["s"]) && player.y + player.height < canvas.height) {
    player.y = Math.min(canvas.height - player.height, player.y + player.speed);
  }
  if ((keys["ArrowLeft"] || keys["a"]) && player.x > 0) {
    player.x = Math.max(0, player.x - player.speed);
  }
  if ((keys["ArrowRight"] || keys["d"]) && player.x + player.width < canvas.width) {
    player.x = Math.min(canvas.width - player.width, player.x + player.speed);
  }

  coins.forEach(coin => {
    if (isColliding(player, coin)) {
      score += 5;
      playCoinSound();
      spawnCoinFeedback(coin.x + coin.width / 2, coin.y + coin.height / 2);

      // Respawn coin 
      coin.x = 20 + Math.random() * (canvas.width - coin.width - 40);
      coin.y = 95 + Math.random() * (canvas.height - coin.height - 115);
    }
  });

  if (score >= winScore) {
    setGameState("win");
    return;
  }

  if (isColliding(player, spike)) {
    setGameState("gameOver", "spike");
    return;
  }

  if (timeLeft <= 0) {
    setGameState("gameOver", "timeout");
  }
}

function gameLoop(now) {
  if (gameState === "playing") {
    const elapsed = now - lastTime;
    if (elapsed >= 1000) {
      const elapsedSeconds = Math.floor(elapsed / 1000);
      timeLeft -= elapsedSeconds;
      lastTime += elapsedSeconds * 1000;
    }
  }

  update();
  drawScene();
  requestAnimationFrame(gameLoop);
}

syncOverlayUI();
drawScene();
requestAnimationFrame(gameLoop);