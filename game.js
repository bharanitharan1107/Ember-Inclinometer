
"use strict";

// ==========================================
// G1443 - EMBER INCLINOMETER
// Three-Level Adventure Game
// ==========================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD elements
const levelDisplay = document.getElementById("levelDisplay");
const stabilityDisplay = document.getElementById("stabilityDisplay");
const loadDisplay = document.getElementById("loadDisplay");
const activationDisplay = document.getElementById("activationDisplay");
const scoreDisplay = document.getElementById("scoreDisplay");
const bestScoreDisplay = document.getElementById("bestScoreDisplay");

const gameTitle = document.getElementById("gameTitle");
const message = document.getElementById("message");
const conveyorDisplay = document.getElementById("conveyorDisplay");
const draftDisplay = document.getElementById("draftDisplay");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const muteBtn = document.getElementById("muteBtn");
const levelButtons = document.querySelectorAll(".level-btn");
const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
const activateBtn = document.getElementById("activateBtn");

// ==========================================
// LEVEL CONFIGURATION
// ==========================================

const levels = [
    {
        name: "Blacksmith Training Room",
        target: 5,
        difficulty: 1,
        maxTilt: 13,
        draftCount: 0,
        draftSpeed: 0,
        description: "Learn to balance the two-node inclinometer."
    },
    {
        name: "Bellows Chamber",
        target: 7,
        difficulty: 2,
        maxTilt: 10,
        draftCount: 2,
        draftSpeed: 1.5,
        description: "Watch the moving charcoal drafts and reversing conveyors."
    },
    {
        name: "Inferno Switchbacks",
        target: 10,
        difficulty: 3,
        maxTilt: 8,
        draftCount: 3,
        draftSpeed: 2.5,
        description: "Survive the extreme forge and grade every load."
    }
];

// ==========================================
// GAME STATE
// ==========================================

let levelIndex = 0;
let stability = 100;
let gradedLoads = 0;
let activationCount = 0;
let score = 0;

let tilt = 0;
let plumbAngle = 0;
let plumbVelocity = 0;
let status = "ready";

let conveyorDirection = 1;
let animationTime = 0;
let lastTime = 0;

let keyLeft = false;
let keyRight = false;
let holdLeft = false;
let holdRight = false;

let drafts = [];
let particles = [];
let popups = [];
let shakeTime = 0;
let shakeIntensity = 0;

let loadX = 0;
let loadY = 0;

let level = levels[levelIndex];
let bestScore = loadBestScore();
let isMuted = false;
let audioCtx = null;

// ==========================================
// AUDIO SYNTHESIZER
// ==========================================

function ensureAudioContext() {
    if (isMuted || typeof window === "undefined") return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) {
        audioCtx = new AudioCtor();
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTone(freq, duration, type = "triangle", gainPeak = 0.08, delay = 0) {
    try {
        const ctxAudio = ensureAudioContext();
        if (!ctxAudio) return;

        const now = ctxAudio.currentTime + delay;
        const osc = ctxAudio.createOscillator();
        const gain = ctxAudio.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ctxAudio.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    } catch (_err) {
        // Ignore audio errors in restricted environments
    }
}

function playSound(effect) {
    if (isMuted) return;
    if (effect === "grade") {
        playTone(440, 0.11, "triangle", 0.07, 0);
        playTone(660, 0.14, "triangle", 0.07, 0.07);
    } else if (effect === "reverse") {
        playTone(320, 0.12, "sawtooth", 0.06, 0);
        playTone(240, 0.16, "sawtooth", 0.06, 0.08);
    } else if (effect === "hit") {
        playTone(140, 0.22, "sawtooth", 0.09, 0);
    } else if (effect === "win") {
        playTone(523.25, 0.12, "triangle", 0.08, 0);
        playTone(659.25, 0.12, "triangle", 0.08, 0.1);
        playTone(783.99, 0.24, "triangle", 0.09, 0.2);
    } else if (effect === "lose") {
        playTone(220, 0.18, "sawtooth", 0.08, 0);
        playTone(146.83, 0.3, "sawtooth", 0.08, 0.15);
    }
}

// ==========================================
// UTILITIES
// ==========================================

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function setMessage(title, text) {
    gameTitle.textContent = title;
    message.textContent = text;
}

function currentTarget() {
    return levels[levelIndex].target;
}

function loadBestScore() {
    try {
        const stored = Number(window.localStorage.getItem("ember_inclinometer_best"));
        return Number.isFinite(stored) && stored > 0 ? stored : 0;
    } catch (_err) {
        return 0;
    }
}

function saveBestScore(value) {
    try {
        window.localStorage.setItem("ember_inclinometer_best", String(value));
    } catch (_err) {
        // Ignore storage errors in restricted environments
    }
}

function getLoadCoordinates(index = gradedLoads) {
    const x = 245 + (index % 5) * 95;
    const y = 380 - (index % 2) * 20;
    return { x, y };
}

// ==========================================
// LEVEL INITIALIZATION
// ==========================================

function createDrafts() {
    drafts = [];

    for (let i = 0; i < level.draftCount; i++) {
        drafts.push({
            x: random(180, 820),
            y: random(240, 440),
            radius: random(22, 34),
            speed: level.draftSpeed * (i % 2 === 0 ? 1 : -1),
            phase: random(0, Math.PI * 2)
        });
    }
}

function startLevel(index) {
    levelIndex = index;
    level = levels[levelIndex];

    stability = 100;
    gradedLoads = 0;
    activationCount = 0;
    tilt = 0;
    plumbAngle = 0;
    plumbVelocity = 0;
    conveyorDirection = 1;
    loadX = 245;
    loadY = 380;

    status = "playing";

    createDrafts();
    particles = [];
    popups = [];
    shakeTime = 0;
    shakeIntensity = 0;

    startBtn.textContent = "GAME IN PROGRESS";
    startBtn.disabled = true;
    pauseBtn.textContent = "PAUSE";
    pauseBtn.disabled = false;

    setMessage(
        level.name,
        level.description
    );

    updateHUD();
    updateLevelButtons();
}

// ==========================================
// HUD
// ==========================================

function updateHUD() {
    levelDisplay.textContent = `${levelIndex + 1} / 3`;

    stabilityDisplay.textContent =
        Math.round(stability) + "%";

    loadDisplay.textContent =
        `${gradedLoads} / ${currentTarget()}`;

    activationDisplay.textContent = activationCount;

    scoreDisplay.textContent = score;
    if (bestScoreDisplay) {
        bestScoreDisplay.textContent = bestScore;
    }

    conveyorDisplay.textContent =
        conveyorDirection === 1
            ? "Conveyor: Normal Direction"
            : "Conveyor: REVERSED";

    draftDisplay.textContent =
        level.draftCount === 0
            ? "Charcoal Draft: Inactive"
            : `Charcoal Drafts: ${level.draftCount} Active`;
}

// ==========================================
// PARTICLE EFFECTS
// ==========================================

function createSparks(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x,
            y,
            vx: random(-3, 3),
            vy: random(-4, 1),
            life: random(20, 45),
            size: random(2, 5)
        });
    }
}

function createPopup(x, y, text, color = "#ffd166") {
    popups.push({
        x,
        y,
        text,
        color,
        life: 48,
        maxLife: 48
    });
}

function triggerShake(intensity = 6, duration = 12) {
    const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTime = Math.max(shakeTime, duration);
}

function updateParticles(deltaFactor = 1) {
    particles.forEach(p => {
        p.x += p.vx * deltaFactor;
        p.y += p.vy * deltaFactor;
        p.vy += 0.08 * deltaFactor;
        p.life -= deltaFactor;
    });

    particles = particles.filter(p => p.life > 0);

    popups.forEach(popup => {
        popup.y -= 0.7 * deltaFactor;
        popup.life -= deltaFactor;
    });

    popups = popups.filter(popup => popup.life > 0);

    if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - deltaFactor);
        if (shakeTime === 0) shakeIntensity = 0;
    }
}

// ==========================================
// INCLINOMETER CONTROLS
// ==========================================

function changeTilt(amount) {
    if (status !== "playing") return;

    tilt = clamp(tilt + amount, -20, 20);
    updateHUD();
    updateLevelButtons();
}

leftBtn.addEventListener("pointerdown", () => {
    holdLeft = true;
    changeTilt(-1.5);
});
leftBtn.addEventListener("pointerup", () => { holdLeft = false; });
leftBtn.addEventListener("pointerleave", () => { holdLeft = false; });
leftBtn.addEventListener("pointercancel", () => { holdLeft = false; });

rightBtn.addEventListener("pointerdown", () => {
    holdRight = true;
    changeTilt(1.5);
});
rightBtn.addEventListener("pointerup", () => { holdRight = false; });
rightBtn.addEventListener("pointerleave", () => { holdRight = false; });
rightBtn.addEventListener("pointercancel", () => { holdRight = false; });

// Keyboard controls
document.addEventListener("keydown", event => {
    if (
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight"
    ) {
        event.preventDefault();
    }

    if (event.repeat && event.code === "Space") return;

    if (
        event.code === "ArrowLeft" ||
        event.code === "KeyA"
    ) {
        keyLeft = true;
    }

    if (
        event.code === "ArrowRight" ||
        event.code === "KeyD"
    ) {
        keyRight = true;
    }

    if (event.code === "Space") {
        event.preventDefault();
        activateMechanism();
    }

    if (event.code === "Enter" && !event.repeat) {
        event.preventDefault();
        handleStartAction();
    }

    if (event.code === "KeyR" && !event.repeat) {
        event.preventDefault();
        handleRestartAction();
    }

    if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
        event.preventDefault();
        togglePause();
    }
});

document.addEventListener("keyup", event => {
    if (
        event.code === "ArrowLeft" ||
        event.code === "KeyA"
    ) {
        keyLeft = false;
    }

    if (
        event.code === "ArrowRight" ||
        event.code === "KeyD"
    ) {
        keyRight = false;
    }
});

window.addEventListener("blur", () => {
    keyLeft = false;
    keyRight = false;
    holdLeft = false;
    holdRight = false;
});

function updateKeyboard(deltaFactor = 1) {
    if (status !== "playing") return;

    const step = 0.14 * deltaFactor;
    if (keyLeft || holdLeft) {
        tilt = clamp(tilt - step, -20, 20);
    }

    if (keyRight || holdRight) {
        tilt = clamp(tilt + step, -20, 20);
    }
}

function updateInclinometerDrift(deltaFactor = 1) {
    if (status !== "playing") return;

    const conveyorPull = 0.014 * level.difficulty * conveyorDirection;
    const bellowsSway = Math.sin(animationTime * 0.0022) * 0.024 * level.difficulty;
    tilt = clamp(tilt + (conveyorPull + bellowsSway) * deltaFactor, -20, 20);
}

function updatePlumbBobs(deltaFactor = 1) {
    // Plumb-bobs hang downward toward gravity, so target local angle is -tilt
    const targetAngle = -tilt;
    const springForce = (targetAngle - plumbAngle) * 0.14;
    plumbVelocity = (plumbVelocity + springForce * deltaFactor) * Math.pow(0.84, deltaFactor);
    plumbAngle += plumbVelocity * deltaFactor;
}

// Pointer controls: press left or right side of canvas to tilt
canvas.addEventListener("pointerdown", event => {
    if (status !== "playing") return;

    const rect = canvas.getBoundingClientRect();
    const x =
        (event.clientX - rect.left) *
        (canvas.width / rect.width);

    if (x < 500) {
        holdLeft = true;
        changeTilt(-1.5);
    } else {
        holdRight = true;
        changeTilt(1.5);
    }
});

canvas.addEventListener("pointerup", () => {
    holdLeft = false;
    holdRight = false;
});

canvas.addEventListener("pointerleave", () => {
    holdLeft = false;
    holdRight = false;
});

canvas.addEventListener("pointercancel", () => {
    holdLeft = false;
    holdRight = false;
});

// ==========================================
// LOAD GRADING MECHANISM
// ==========================================

function activateMechanism() {
    if (status !== "playing") return;

    activationCount++;

    const balanceError = Math.abs(tilt);
    const safeBalance = balanceError <= level.maxTilt;

    if (!safeBalance) {
        const penalty = 15 + level.difficulty * 3;
        stability -= penalty;

        createSparks(500, 350, 18);
        createPopup(500, 290, `-${penalty}% STABILITY`, "#ff6b57");
        triggerShake(7, 14);
        playSound("hit");

        setMessage(
            "LOAD TIPPING!",
            "The inclinometer is unbalanced. Correct the plumb-bobs before activating again."
        );

        checkLose();
        updateHUD();
        return;
    }

    // Moving charcoal draft collision check
    const loadCoords = getLoadCoordinates(gradedLoads);
    const loadCenterY = loadCoords.y - 10;

    const draftHit = drafts.some(draft => {
        const dx = draft.x - loadCoords.x;
        const dy = draft.y - loadCenterY;

        return Math.sqrt(dx * dx + dy * dy) <
            draft.radius + 22;
    });

    if (draftHit) {
        stability -= 20;

        createSparks(loadCoords.x, loadCenterY, 20);
        createPopup(loadCoords.x, loadCenterY - 25, "-20% DRAFT HIT!", "#ff6b57");
        triggerShake(8, 16);
        playSound("hit");

        setMessage(
            "CHARCOAL DRAFT!",
            "A dying charcoal draft struck the load. Wait for a safe opening."
        );

        checkLose();
        updateHUD();
        return;
    }

    // Successful grading
    gradedLoads++;
    stability = Math.min(100, stability + 3);

    const gainedScore = 100 * level.difficulty;
    score += gainedScore;
    if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
    }

    const nextLoadCoords = getLoadCoordinates(gradedLoads);
    loadX = nextLoadCoords.x;
    loadY = nextLoadCoords.y;

    createSparks(loadCoords.x, loadCenterY, 15);
    createPopup(loadCoords.x, loadCenterY - 25, `+${gainedScore}`, "#90e896");

    // Every third activation reverses conveyors
    if (activationCount % 3 === 0) {
        conveyorDirection *= -1;
        createPopup(500, 445, "BELT REVERSED!", "#ffb15d");
        triggerShake(4, 9);
        playSound("reverse");

        setMessage(
            "CONVEYOR REVERSAL!",
            "Every third activation reverses the adjacent conveyor directions!"
        );
    } else {
        playSound("grade");
        setMessage(
            "LOAD GRADED!",
            "Excellent balance! The load passed the switchback safely."
        );
    }

    tilt *= 0.35;

    // Level completion
    if (gradedLoads >= currentTarget()) {
        completeLevel();
    }

    updateHUD();
    updateLevelButtons();
}

activateBtn.addEventListener("click", activateMechanism);

// ==========================================
// LEVEL COMPLETION
// ==========================================

function completeLevel() {
    status = "won";
    playSound("win");

    if (levelIndex < levels.length - 1) {
        setMessage(
            "LEVEL COMPLETED!",
            `${level.name} cleared! Press the button to enter the next forge.`
        );

        startBtn.textContent = "NEXT LEVEL";
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        pauseBtn.textContent = "PAUSE";
    } else {
        setMessage(
            "VICTORY!",
            `All three levels completed! Final score: ${score}. You mastered the Ember Inclinometer!`
        );

        startBtn.textContent = "PLAY AGAIN";
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        pauseBtn.textContent = "PAUSE";
    }
}

// ==========================================
// LOSE CONDITION
// ==========================================

function checkLose() {
    if (stability <= 0) {
        stability = 0;
        status = "lost";
        playSound("lose");

        setMessage(
            "MISSION FAILED!",
            "The load tipped and the forge mechanism lost stability. Restart to try again."
        );

        startBtn.textContent = "TRY AGAIN";
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        pauseBtn.textContent = "PAUSE";
    }
}

// ==========================================
// DRAFT MOVEMENT
// ==========================================

function updateDrafts(deltaFactor = 1) {
    if (status !== "playing") return;

    drafts.forEach(draft => {
        draft.x += draft.speed * deltaFactor;

        draft.y = clamp(
            draft.y + Math.sin(animationTime * 0.002 + draft.phase) * 0.6 * deltaFactor,
            210,
            445
        );

        if (draft.x > 900) {
            draft.x = 900;
            draft.speed = -Math.abs(draft.speed);
        } else if (draft.x < 100) {
            draft.x = 100;
            draft.speed = Math.abs(draft.speed);
        }
    });
}

// ==========================================
// BACKGROUND DRAWING
// ==========================================

function drawBackground() {
    const gradient = ctx.createLinearGradient(
        0, 0, 0, 600
    );

    gradient.addColorStop(0, "#211713");
    gradient.addColorStop(0.6, "#39231a");
    gradient.addColorStop(1, "#120d0a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1000, 600);

    // Forge walls
    ctx.fillStyle = "#302019";

    for (let x = 0; x < 1000; x += 100) {
        ctx.fillRect(x, 0, 3, 600);
    }

    // Furnace glow
    const glowPulse = 0.25 + Math.sin(animationTime * 0.004) * 0.05;
    const glow = ctx.createRadialGradient(
        500, 440, 20,
        500, 440, 340
    );

    glow.addColorStop(0, `rgba(255,105,20,${glowPulse.toFixed(3)})`);
    glow.addColorStop(1, "rgba(255,80,0,0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 150, 1000, 450);

    // Ceiling beams
    ctx.fillStyle = "#70452c";
    ctx.fillRect(0, 60, 1000, 18);

    ctx.fillStyle = "#50301f";

    for (let x = 80; x < 1000; x += 220) {
        ctx.fillRect(x, 0, 15, 80);
    }

    // Furnace
    ctx.fillStyle = "#24120d";
    ctx.fillRect(35, 325, 125, 190);

    ctx.fillStyle = "#a94316";
    ctx.fillRect(55, 365, 85, 110);

    const flameHeight = 62 + Math.sin(animationTime * 0.012) * 8;
    ctx.fillStyle = "#ff7a19";
    ctx.fillRect(75, 460 - flameHeight, 45, flameHeight);

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(82, 460);
    ctx.lineTo(97.5, 460 - flameHeight * 0.72);
    ctx.lineTo(113, 460);
    ctx.closePath();
    ctx.fill();

    // Rising ambient embers
    for (let i = 0; i < 8; i++) {
        const emberY = 540 - ((animationTime * 0.03 + i * 70) % 440);
        const emberX = 85 + i * 115 + Math.sin(animationTime * 0.002 + i) * 18;
        ctx.fillStyle = "rgba(255, 166, 72, 0.45)";
        ctx.beginPath();
        ctx.arc(emberX, emberY, 2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
    }

    // Furnace label
    ctx.fillStyle = "#f8b16a";
    ctx.font = "bold 13px Arial";
    ctx.fillText("CINDER HEARTH", 35, 300);
}

// ==========================================
// SWITCHBACK CONVEYORS
// ==========================================

function drawConveyors() {
    const belts = [
        { x: 160, y: 445, w: 280 },
        { x: 560, y: 445, w: 280 }
    ];

    const beltPhase = ((animationTime * 0.04 * conveyorDirection) % 35 + 35) % 35;
    const rollerAngle = animationTime * 0.004 * conveyorDirection;

    belts.forEach(belt => {
        ctx.fillStyle = "#40352d";
        ctx.fillRect(belt.x, belt.y, belt.w, 24);

        ctx.fillStyle = conveyorDirection === 1 ? "#b26b36" : "#d96b38";
        ctx.fillRect(belt.x, belt.y + 3, belt.w, 4);

        // Animated belt treads
        ctx.fillStyle = "#6c482c";
        for (let x = belt.x + beltPhase; x < belt.x + belt.w - 6; x += 35) {
            ctx.fillRect(x, belt.y + 3, 10, 4);
        }

        // Rollers with rotating spokes
        for (let x = belt.x + 14; x < belt.x + belt.w - 6; x += 35) {
            ctx.fillStyle = "#211a15";
            ctx.beginPath();
            ctx.arc(x, belt.y + 14, 7, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "#8a6242";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(
                x + Math.cos(rollerAngle) * 5,
                belt.y + 14 + Math.sin(rollerAngle) * 5
            );
            ctx.lineTo(
                x - Math.cos(rollerAngle) * 5,
                belt.y + 14 - Math.sin(rollerAngle) * 5
            );
            ctx.stroke();
        }

        // Directional chevron sequence
        ctx.fillStyle = conveyorDirection === 1 ? "#ffc078" : "#ff8d5c";
        ctx.font = "bold 14px Arial";
        const arrow = conveyorDirection === 1 ? "▶" : "◀";
        for (let i = 0; i < 3; i++) {
            const arrowX = belt.x + 85 + i * 48;
            ctx.fillText(arrow, arrowX, belt.y + 19);
        }
    });

    // Switchback ramp
    ctx.strokeStyle = "#bd7745";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(180, 420);
    ctx.lineTo(350, 365);
    ctx.lineTo(500, 420);
    ctx.lineTo(650, 365);
    ctx.lineTo(820, 420);
    ctx.stroke();

    ctx.strokeStyle = "#f0a05a";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(180, 420);
    ctx.lineTo(350, 365);
    ctx.lineTo(500, 420);
    ctx.lineTo(650, 365);
    ctx.lineTo(820, 420);
    ctx.stroke();
}

// ==========================================
// INCLINOMETER DRAWING
// ==========================================

function drawInclinometer() {
    const centerX = 500;
    const centerY = 260;

    // Mechanical frame
    ctx.fillStyle = "#4d382b";
    ctx.fillRect(420, 175, 160, 20);

    ctx.fillStyle = "#b87945";
    ctx.fillRect(435, 180, 130, 5);

    // Two nodes
    const nodePositions = [390, 610];

    nodePositions.forEach((x, index) => {
        ctx.fillStyle = "#8a522f";
        ctx.beginPath();
        ctx.arc(x, 270, 23, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffc078";
        ctx.beginPath();
        ctx.arc(x, 270, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f7d3a7";
        ctx.font = "bold 13px Arial";
        ctx.fillText(
            index === 0 ? "NODE 1" : "NODE 2",
            x - 28,
            225
        );
    });

    // Balance beam
    ctx.save();

    ctx.translate(centerX, centerY);
    ctx.rotate(tilt * Math.PI / 180);

    ctx.fillStyle = "#bd8a56";
    ctx.fillRect(-145, -8, 290, 16);

    ctx.fillStyle = "#ffe0a6";
    ctx.fillRect(-135, -5, 270, 4);

    // Plumb-bobs with damped pendulum swing
    const bobSwingRad = plumbAngle * Math.PI / 180;
    [-105, 105].forEach(x => {
        ctx.save();
        ctx.translate(x, 8);
        ctx.rotate(bobSwingRad);

        ctx.strokeStyle = "#d9c3a4";
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 67);
        ctx.stroke();

        ctx.fillStyle = "#e9a04f";
        ctx.beginPath();
        ctx.arc(0, 70, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff0c2";
        ctx.beginPath();
        ctx.arc(-3, 66, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });

    ctx.restore();

    // Center pivot
    ctx.fillStyle = "#e9a04f";
    ctx.beginPath();
    ctx.moveTo(500, 260);
    ctx.lineTo(465, 315);
    ctx.lineTo(535, 315);
    ctx.closePath();
    ctx.fill();

    // Tilt safe-zone arc gauge
    const gaugeY = 230;
    const gaugeRadius = 72;
    const maxSpan = 20 * (Math.PI / 180);
    const safeSpan = level.maxTilt * (Math.PI / 180);

    // Outer track (-20° to +20° centered at top -PI/2)
    ctx.strokeStyle = "#4b3327";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(centerX, gaugeY, gaugeRadius, -Math.PI / 2 - maxSpan * 1.4, -Math.PI / 2 + maxSpan * 1.4);
    ctx.stroke();

    // Safe zone green arc
    ctx.strokeStyle = "#62bb69";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(centerX, gaugeY, gaugeRadius, -Math.PI / 2 - safeSpan * 1.4, -Math.PI / 2 + safeSpan * 1.4);
    ctx.stroke();

    // Needle dot on arc
    const needleAngle = -Math.PI / 2 + (tilt * Math.PI / 180) * 1.4;
    const needleX = centerX + Math.cos(needleAngle) * gaugeRadius;
    const needleY = gaugeY + Math.sin(needleAngle) * gaugeRadius;
    const isSafe = Math.abs(tilt) <= level.maxTilt;

    ctx.fillStyle = isSafe ? "#90e896" : "#ff5a45";
    ctx.beginPath();
    ctx.arc(needleX, needleY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Tilt indicator
    ctx.fillStyle = isSafe ? "#ffe2b6" : "#ff8570";
    ctx.font = "bold 18px Arial";
    ctx.fillText(
        `ANGLE: ${tilt.toFixed(1)}° (SAFE ±${level.maxTilt}°)`,
        385,
        142
    );

    ctx.fillStyle = "#9d754e";
    ctx.font = "13px Arial";
    ctx.fillText(
        "BALANCE BOTH PLUMB-BOBS",
        412,
        335
    );
}

// ==========================================
// LOAD DRAWING
// ==========================================

function drawLoad() {
    // Switchback station progress markers
    for (let i = 0; i < Math.min(5, level.target); i++) {
        const station = getLoadCoordinates(i);
        ctx.fillStyle = i < (gradedLoads % 5) ? "#62bb69" : "#4d382b";
        ctx.beginPath();
        ctx.arc(station.x, station.y + 18, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    const { x, y } = getLoadCoordinates(gradedLoads);
    const isBalanced = Math.abs(tilt) <= level.maxTilt;
    const isThreatened = drafts.some(draft => {
        const dx = draft.x - x;
        const dy = draft.y - (y - 10);
        return Math.sqrt(dx * dx + dy * dy) < draft.radius + 22;
    });

    // Readiness aura around active load
    ctx.strokeStyle = isThreatened
        ? "rgba(255, 90, 69, 0.8)"
        : isBalanced
            ? "rgba(98, 187, 105, 0.65)"
            : "rgba(255, 173, 88, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 27, y - 32, 54, 45);

    // Load crate
    ctx.fillStyle = "#a66b39";
    ctx.fillRect(x - 22, y - 27, 44, 35);

    ctx.strokeStyle = "#f0bd78";
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 22, y - 27, 44, 35);

    ctx.strokeStyle = "#5d361f";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x - 20, y - 20);
    ctx.lineTo(x + 20, y - 2);
    ctx.moveTo(x + 20, y - 20);
    ctx.lineTo(x - 20, y - 2);
    ctx.stroke();

    ctx.fillStyle = "#ffe0ae";
    ctx.font = "bold 12px Arial";
    ctx.fillText(`LOAD ${gradedLoads + 1}`, x - 24, y - 38);
}

// ==========================================
// CHARCOAL DRAFT DRAWING
// ==========================================

function drawDrafts() {
    drafts.forEach(draft => {
        const pulse = Math.sin(animationTime * 0.005) * 5;

        ctx.fillStyle = "rgba(90, 70, 60, 0.22)";

        ctx.beginPath();
        ctx.arc(
            draft.x,
            draft.y,
            draft.radius + 12 + pulse,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "rgba(65, 55, 50, 0.55)";

        ctx.beginPath();
        ctx.arc(
            draft.x,
            draft.y,
            draft.radius + pulse,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#ff6b24";

        ctx.beginPath();
        ctx.arc(
            draft.x - 5,
            draft.y + 4,
            5,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#ffc078";
        ctx.font = "bold 11px Arial";
        ctx.fillText("DRAFT", draft.x - 20, draft.y - 35);
    });
}

// ==========================================
// SPARK DRAWING
// ==========================================

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.min(1, p.life / 30);
        ctx.fillStyle = "#ff9d38";

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });

    popups.forEach(popup => {
        ctx.globalAlpha = Math.min(1, popup.life / 18);
        ctx.fillStyle = popup.color;
        ctx.font = "bold 15px Arial";
        ctx.fillText(popup.text, popup.x - 40, popup.y);
    });

    ctx.globalAlpha = 1;
}

// ==========================================
// MAIN RENDER
// ==========================================

function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (shakeTime > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity * 2;
        const dy = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(dx, dy);
    }

    drawBackground();
    drawConveyors();
    drawInclinometer();
    drawLoad();
    drawDrafts();
    drawParticles();

    ctx.restore();

    // Current level label
    ctx.fillStyle = "#ffbf7d";
    ctx.font = "bold 16px Arial";
    ctx.fillText(
        "FORGE: " + level.name,
        25,
        35
    );

    // Stability bar
    ctx.fillStyle = "#4b3327";
    ctx.fillRect(25, 50, 190, 12);

    ctx.fillStyle =
        stability > 50 ? "#62bb69" :
        stability > 25 ? "#e9a13e" :
        "#df4b38";

    ctx.fillRect(
        25,
        50,
        190 * stability / 100,
        12
    );

    ctx.fillStyle = "#ffe2c4";
    ctx.font = "12px Arial";
    ctx.fillText("MECHANISM STABILITY", 25, 78);

    if (status === "paused") {
        ctx.fillStyle = "rgba(16, 13, 11, 0.72)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#ffad58";
        ctx.font = "bold 40px Arial";
        ctx.fillText("PAUSED", 418, 285);

        ctx.fillStyle = "#e8d5c2";
        ctx.font = "16px Arial";
        ctx.fillText("Press P, Esc, or RESUME to continue", 362, 325);
    }
}

// ==========================================
// GAME LOOP
// ==========================================

function gameLoop(timestamp) {
    const delta = lastTime
        ? Math.min(timestamp - lastTime, 40)
        : 16.6667;
    const deltaFactor = delta / 16.6667;

    lastTime = timestamp;

    if (status === "playing") {
        animationTime += delta;

        updateKeyboard(deltaFactor);
        updateInclinometerDrift(deltaFactor);
        updatePlumbBobs(deltaFactor);
        updateDrafts(deltaFactor);
        updateParticles(deltaFactor);
    }

    render();

    requestAnimationFrame(gameLoop);
}

// ==========================================
// START AND RESTART
// ==========================================

function handleStartAction() {
    if (status === "ready") {
        score = 0;
        startLevel(0);
        return;
    }

    if (status === "won") {
        if (levelIndex < levels.length - 1) {
            startLevel(levelIndex + 1);
        } else {
            score = 0;
            startLevel(0);
        }

        return;
    }

    if (status === "lost") {
        startLevel(levelIndex);
    }
}

function handleRestartAction() {
    if (status === "ready") {
        score = 0;
        startLevel(0);
    } else {
        score = Math.max(0, score);
        startLevel(levelIndex);
    }
}

function togglePause() {
    if (status === "playing") {
        status = "paused";
        keyLeft = false;
        keyRight = false;
        holdLeft = false;
        holdRight = false;
        pauseBtn.textContent = "RESUME";
        setMessage("GAME PAUSED", "Take a breather away from the hearth. Press P or RESUME to continue.");
    } else if (status === "paused") {
        status = "playing";
        pauseBtn.textContent = "PAUSE";
        setMessage(level.name, level.description);
    }
}

function updateLevelButtons() {
    levelButtons.forEach(btn => {
        const idx = Number(btn.dataset.level);
        const isActive = idx === levelIndex;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
    });
}

levelButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.level);
        if (!Number.isInteger(idx) || idx < 0 || idx >= levels.length) return;
        if (idx === 0 && status === "ready") score = 0;
        startLevel(idx);
    });
});

function toggleMute() {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "SOUND: OFF" : "SOUND: ON";
    muteBtn.setAttribute("aria-pressed", String(isMuted));
}

muteBtn.addEventListener("click", toggleMute);

pauseBtn.addEventListener("click", togglePause);

startBtn.addEventListener("click", handleStartAction);

restartBtn.addEventListener("click", handleRestartAction);

// ==========================================
// INITIAL SCREEN
// ==========================================

function initializeGame() {
    level = levels[0];

    updateHUD();

    setMessage(
        "THE BLACKSMITH'S CHALLENGE",
        "Press START GAME to enter the cinder-hearth forge."
    );

    render();

    requestAnimationFrame(gameLoop);
}

initializeGame();
