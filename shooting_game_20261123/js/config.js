const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const hpFill = document.getElementById("hpFill");

const bossContainer = document.getElementById("bossContainer");
const bossFill = document.getElementById("bossFill");

const rankingList = document.getElementById("rankingList");

const gameOverScreen = document.getElementById("gameOver");
const clearScreen = document.getElementById("clearScreen");

const finalScore = document.getElementById("finalScore");
const clearScore = document.getElementById("clearScore");

const restartBtn = document.getElementById("restartBtn");
const clearRestartBtn = document.getElementById("clearRestartBtn");

const titleScreen = document.getElementById("titleScreen");
const startBtn = document.getElementById("startBtn");
const highScore = document.getElementById("highScore");
const warningEl = document.getElementById("warning");

let stageMessage = "";
let stageMessageTimer = 0;

const items = [];

/* ==========================
   MEMORY CLEANUP
========================== */
function cleanupEffects() {

    bullets.length = 0;
    enemies.length = 0;
    enemyBullets.length = 0;
    explosions.length = 0;
    shockwaves.length = 0;

    shakePower = 0;
    shakeTime = 0;

    stage = 1;
    stageStartScore = 0;

    updateStageDisplay();
}

/* ==========================
   SHARED STATE & ARRAYS
========================== */
let score = 0;
let stageStartScore = 0;
let gameRunning = false;

let shakePower = 0;
let shakeTime = 0;
const MAX_BULLETS = 40;
const MAX_EXPLOSIONS = 36;
const MAX_SHOCKWAVES = 14;
const bullets = [];
const enemies = [];
const enemyBullets = [];
const explosions = [];
const shockwaves = [];
const stars = [];

/* ==========================
   STAGE SYSTEM
========================== */

let stage = 1;

const MAX_STAGE = 4;

/* ステージごとのボスHP（なだらかな上昇） */
const STAGE_BOSS_HP = {
    1: 150,
    2: 200,
    3: 270,
    4: 360
};
const STAGE_BOSS_IMAGE = {
    1: "assets/png/yellow_sun.png",
    2: "assets/png/water_spider.png",
    3: "assets/png/red_can.png",
    4: "assets/png/water_spider.png"
};


/* 各ステージ内で獲得する目標スコア */
const STAGE_BOSS_SCORE = {
    1: 2000,
    2: 3000,
    3: 4000,
    4: 5000
};

const stageDisplay =
    document.getElementById(
        "stageDisplay"
    );

/* ==========================
   STAGE THEME & GRADIENT CACHE
========================== */

let stageTheme = {

    bg1: "#081020",
    bg2: "#000000",

    star: "#ffffff",

    ui: "#00ffff"
};

let cachedBgGradient = null;

function rebuildBgGradient() {

    if (!ctx || canvas.width <= 0 || canvas.height <= 0) {
        return;
    }

    const grad = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        0,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height)
    );

    grad.addColorStop(0, stageTheme.bg1);
    grad.addColorStop(1, stageTheme.bg2);

    cachedBgGradient = grad;
}

/* ==========================
   CANVAS & STARS
========================== */
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    rebuildBgGradient();
}

function initStars() {
    stars.length = 0;
    const starCount = window.innerWidth < 768 ? 40 : 60;
    for (let i = 0; i < starCount; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2 + 1,
            speed: Math.random() * 3 + 1
        });
    }
}

function updateStarsAndEffects() {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.radius += 6;
        s.alpha -= 0.05;
        if (s.alpha <= 0) {
            shockwaves.splice(i, 1);
        }
    }

    for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        star.x -= star.speed;
        if (star.x < -10) {
            star.x = canvas.width + 10;
            star.y = Math.random() * canvas.height;
        }
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
        const p = explosions[i];
        p.x += p.dx;
        p.y += p.dy;
        p.life--;
        p.size *= 0.94;
        if (p.life <= 0) {
            explosions.splice(i, 1);
        }
    }

    if (shakeTime > 0) {
        shakeTime--;
        shakePower *= 0.9;
        if (shakePower < 0.2) {
            shakePower = 0;
            shakeTime = 0;
        }
    }
}

function drawStarsAndEffects() {
    ctx.fillStyle = stageTheme.star || "#ffffff";
    for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        ctx.globalAlpha = 0.4 + star.speed / 4;
        ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    ctx.save();

    if (shakeTime > 0) {
        ctx.translate(
            (Math.random() - 0.5) * shakePower,
            (Math.random() - 0.5) * shakePower
        );
    }
}

function endShakeTransform() {
    ctx.restore();
}

/* ==========================
   AUDIO（iPad Safari 安定版：ノード使い回し）
========================== */
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioContextClass ? new AudioContextClass() : null;

let bgmOsc1 = null;
let bgmOsc2 = null;
let bgmGain = null;
let bgmStep = 0;
let bgmTimer = 0;
let bgmMode = "none"; // "none" | "normal" | "boss"

const NORMAL_MELODY = [110, 139, 165, 220, 165, 139, 185, 247];
const BOSS_MELODY = [82, 98, 110, 82, 147, 110, 98, 73];

function unlockAudio() {
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => { });
    }
}

function playSound(freq, duration = 0.06) {
    if (!audioCtx || audioCtx.state !== "running") return;

    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + duration);
    } catch (e) { }
}

function ensureBGMNodes() {
    if (!audioCtx || bgmOsc1) return;

    try {
        bgmOsc1 = audioCtx.createOscillator();
        bgmOsc2 = audioCtx.createOscillator();
        bgmGain = audioCtx.createGain();

        bgmOsc1.type = "sawtooth";
        bgmOsc2.type = "triangle";

        bgmOsc1.frequency.value = 110;
        bgmOsc2.frequency.value = 220;
        bgmGain.gain.value = 0;

        bgmOsc1.connect(bgmGain);
        bgmOsc2.connect(bgmGain);
        bgmGain.connect(audioCtx.destination);

        bgmOsc1.start();
        bgmOsc2.start();
    } catch (e) {
        bgmOsc1 = null;
        bgmOsc2 = null;
        bgmGain = null;
    }
}

function setBGMMode(mode) {

    if (bgmMode === mode) {
        return;
    }

    bgmMode = mode;

    bgmStep = 0;
    bgmTimer = 0;

    if (!audioCtx) {
        return;
    }

    if (audioCtx.state !== "running") {
        return;
    }

    ensureBGMNodes();

    if (
        !bgmGain ||
        !bgmOsc1 ||
        !bgmOsc2
    ) {
        return;
    }

    try {

        const now =
            audioCtx.currentTime;

        bgmGain.gain.cancelScheduledValues(
            now
        );

        bgmGain.gain.setValueAtTime(
            bgmGain.gain.value,
            now
        );

        switch (mode) {

            case "none":

                bgmGain.gain.linearRampToValueAtTime(
                    0,
                    now + 0.1
                );

                break;

            case "normal":

                bgmOsc1.type = "sawtooth";
                bgmOsc2.type = "triangle";

                bgmGain.gain.linearRampToValueAtTime(
                    0.02,
                    now + 0.1
                );

                break;

            case "boss":

                bgmOsc1.type = "sawtooth";
                bgmOsc2.type = "square";

                bgmGain.gain.linearRampToValueAtTime(
                    0.025,
                    now + 0.1
                );

                break;
        }

    } catch (err) {

        console.error(
            "BGM MODE ERROR",
            err
        );
    }
}

function updateBGM() {

    if (
        bgmMode === "none" ||
        !audioCtx ||
        audioCtx.state !== "running"
    ) {
        return;
    }

    if (!bgmOsc1 || !bgmOsc2) return;

    bgmTimer++;

    const intervalFrames =
        bgmMode === "boss" ? 20 : 18;

    if (bgmTimer < intervalFrames) return;

    bgmTimer = 0;

    const melody =
        bgmMode === "boss"
            ? BOSS_MELODY
            : NORMAL_MELODY;

    const note =
        melody[bgmStep % melody.length];

    bgmStep++;

    const now = audioCtx.currentTime;

    bgmOsc1.frequency.linearRampToValueAtTime(
        note,
        now + 0.05
    );

    bgmOsc2.frequency.linearRampToValueAtTime(
        note * 2,
        now + 0.05
    );
}

const bossImages = {};
/* ==========================
   ASSETS & EFFECTS & RANKING
========================== */
const images = {};

function loadImageAndCache(src, w, h) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            try {
                const off = document.createElement("canvas");
                off.width = w;
                off.height = h;
                const offCtx = off.getContext("2d");
                offCtx.drawImage(img, 0, 0, w, h);
                resolve(off);
            } catch (e) {
                resolve(img);
            }
        };
        img.onerror = reject;
        img.src = src;
    });
}

async function loadAssets() {
    images.player = await loadImageAndCache("assets/svg/player.svg", 60, 60);
    images.enemy = await loadImageAndCache("assets/png/water_spider.png", 50, 50);
    for (const stageNo in STAGE_BOSS_IMAGE) {
        bossImages[stageNo] =
            await loadImageAndCache(
                STAGE_BOSS_IMAGE[stageNo],
                240,
                200
            );
    }
    images.bullet = await loadImageAndCache("assets/svg/bullet.svg", 20, 12);
}

function updateStageDisplay() {

    if (!stageDisplay) {
        return;
    }

    if (stage >= MAX_STAGE) {

        stageDisplay.textContent =
            "FINAL STAGE";

    } else {

        stageDisplay.textContent =
            "STAGE " + stage;
    }
}

function updateStageTheme() {

    switch (stage) {

        case 1:

            stageTheme = {

                bg1: "#081020",
                bg2: "#000000",

                star: "#ffffff",

                ui: "#00ffff"
            };

            break;

        case 2:

            stageTheme = {

                bg1: "#1a0033",
                bg2: "#000000",

                star: "#ff77ff",

                ui: "#ff77ff"
            };

            break;

        case 3:

            stageTheme = {

                bg1: "#330000",
                bg2: "#000000",

                star: "#ff6666",

                ui: "#ff4444"
            };

            break;

        default:

            stageTheme = {

                bg1: "#180018",
                bg2: "#000000",

                star: "#ffff66",

                ui: "#ffaa00"
            };
    }

    rebuildBgGradient();
}

function startShake(power, duration) {
    shakePower = Math.max(shakePower, power);
    shakeTime = Math.max(shakeTime, duration);
}

function createExplosion(x, y, color = "#ff9900", count = 8) {
    for (let i = 0; i < count; i++) {
        if (explosions.length >= MAX_EXPLOSIONS) {
            explosions.shift();
        }
        explosions.push({
            x,
            y,
            dx: (Math.random() - 0.5) * 8,
            dy: (Math.random() - 0.5) * 8,
            size: Math.random() * 6 + 3,
            life: 20,
            color
        });
    }
}

function drawExplosionsAndShockwaves() {
    for (let i = 0; i < explosions.length; i++) {
        const p = explosions[i];
        ctx.globalAlpha = Math.max(0, p.life / 20);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let i = 0; i < shockwaves.length; i++) {
        const s = shockwaves[i];
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.strokeStyle = "#ffff88";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.globalAlpha = 1;
}

function hit(a, b) {

    if (!a || !b) {
        return false;
    }

    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function loadHighScore() {
    const ranking = JSON.parse(localStorage.getItem("shootingRanking")) || [];
    highScore.textContent = ranking[0] || 0;
}

function loadRanking() {
    const ranking = JSON.parse(localStorage.getItem("shootingRanking")) || [];
    rankingList.innerHTML = "";

    ranking.forEach(s => {
        const li = document.createElement("li");
        li.textContent = s;
        rankingList.appendChild(li);
    });
}

function saveRanking() {
    let ranking = JSON.parse(localStorage.getItem("shootingRanking")) || [];
    ranking.push(score);
    ranking.sort((a, b) => b - a);
    ranking = ranking.slice(0, 5);
    localStorage.setItem("shootingRanking", JSON.stringify(ranking));
}

resizeCanvas();
initStars();
updateStageDisplay();

function getBannerFontSize() {
    return Math.max(36, Math.min(64, Math.floor(canvas.width * 0.08)));
}

function drawWarningMessage() {

    if (!bossWarningActive) {
        return;
    }

    const alpha =
        0.5 +
        Math.sin(
            performance.now() * 0.02
        ) * 0.5;

    ctx.save();

    ctx.globalAlpha = alpha;

    ctx.fillStyle = "#ff3333";

    ctx.textAlign = "center";

    ctx.font =
        "bold " + getBannerFontSize() + "px Arial";

    ctx.strokeStyle = "#ffffff";

    ctx.lineWidth = 2;

    const text =
        stage >= MAX_STAGE
            ? "FINAL WARNING"
            : "WARNING";

    ctx.strokeText(
        text,
        canvas.width / 2,
        canvas.height / 2
    );

    ctx.fillText(
        text,
        canvas.width / 2,
        canvas.height / 2
    );

    ctx.restore();
}

function showStageMessage(text, frames = 120) {

    stageMessage = text;
    stageMessageTimer = frames;
}

function drawStageMessage() {

    if (stageMessageTimer <= 0) {
        return;
    }

    stageMessageTimer--;

    const alpha =
        Math.min(
            1,
            stageMessageTimer / 30
        );

    ctx.save();

    ctx.globalAlpha = alpha;

    ctx.fillStyle = stageTheme.star;

    ctx.textAlign = "center";

    ctx.font =
        "bold " + getBannerFontSize() + "px Arial";

    ctx.strokeStyle = "#00ffff";

    ctx.lineWidth = 2;

    ctx.strokeText(
        stageMessage,
        canvas.width / 2,
        canvas.height / 2
    );

    ctx.fillText(
        stageMessage,
        canvas.width / 2,
        canvas.height / 2
    );

    ctx.restore();
}