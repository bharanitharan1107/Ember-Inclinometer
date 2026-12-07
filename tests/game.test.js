"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createMockElement(id = "") {
    const classes = new Set();
    const attrs = {};
    const listeners = {};
    return {
        id,
        textContent: "",
        disabled: false,
        dataset: {},
        style: {},
        classList: {
            toggle(name, force) {
                if (force === undefined) {
                    if (classes.has(name)) classes.delete(name);
                    else classes.add(name);
                } else if (force) {
                    classes.add(name);
                } else {
                    classes.delete(name);
                }
            },
            contains(name) {
                return classes.has(name);
            }
        },
        setAttribute(k, v) {
            attrs[k] = String(v);
        },
        getAttribute(k) {
            return attrs[k];
        },
        addEventListener(type, fn) {
            listeners[type] = listeners[type] || [];
            listeners[type].push(fn);
        },
        dispatch(type, event = {}) {
            for (const fn of listeners[type] || []) fn(event);
        }
    };
}

function createMockContext2D() {
    const gradient = { addColorStop() {} };
    return {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        lineCap: "butt",
        font: "",
        globalAlpha: 1,
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        fill() {},
        stroke() {},
        fillText() {},
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        createLinearGradient() { return gradient; },
        createRadialGradient() { return gradient; }
    };
}

function loadGameSandbox() {
    const ids = [
        "levelDisplay",
        "stabilityDisplay",
        "loadDisplay",
        "activationDisplay",
        "scoreDisplay",
        "bestScoreDisplay",
        "gameTitle",
        "message",
        "conveyorDisplay",
        "draftDisplay",
        "startBtn",
        "pauseBtn",
        "restartBtn",
        "muteBtn",
        "leftBtn",
        "rightBtn",
        "activateBtn"
    ];

    const elements = Object.fromEntries(ids.map(id => [id, createMockElement(id)]));
    const canvas = createMockElement("gameCanvas");
    canvas.width = 1000;
    canvas.height = 600;
    canvas.getBoundingClientRect = () => ({ left: 0, width: 1000 });
    canvas.getContext = () => createMockContext2D();
    elements.gameCanvas = canvas;

    const levelBtns = [0, 1, 2].map(i => {
        const btn = createMockElement(`level-${i}`);
        btn.dataset.level = String(i);
        return btn;
    });

    const storage = new Map();
    const docListeners = {};

    const sandbox = {
        Math,
        Number,
        String,
        Array,
        Object,
        console,
        requestAnimationFrame: () => 1,
        document: {
            getElementById: id => elements[id] || createMockElement(id),
            querySelectorAll: selector => (selector === ".level-btn" ? levelBtns : []),
            addEventListener(type, fn) {
                docListeners[type] = docListeners[type] || [];
                docListeners[type].push(fn);
            }
        },
        window: {
            localStorage: {
                getItem: k => (storage.has(k) ? storage.get(k) : null),
                setItem: (k, v) => storage.set(k, String(v))
            },
            matchMedia: () => ({ matches: false }),
            addEventListener() {}
        }
    };

    const code = fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8");
    vm.runInNewContext(code, sandbox, { filename: "game.js" });

    return { sandbox, elements, levelBtns, storage };
}

test("initializes in ready state with 3 configured levels", () => {
    const { sandbox, elements } = loadGameSandbox();
    assert.equal(vm.runInContext("status", sandbox), "ready");
    assert.equal(vm.runInContext("levels.length", sandbox), 3);
    assert.equal(elements.levelDisplay.textContent, "1 / 3");
    assert.equal(elements.stabilityDisplay.textContent, "100%");
});

test("changeTilt clamps angle within [-20, 20] during play", () => {
    const { sandbox } = loadGameSandbox();
    sandbox.startLevel(0);
    sandbox.changeTilt(50);
    assert.equal(vm.runInContext("tilt", sandbox), 20);
    sandbox.changeTilt(-100);
    assert.equal(vm.runInContext("tilt", sandbox), -20);
});

test("activateMechanism grades loads and reverses conveyor every 3rd activation", () => {
    const { sandbox, elements, storage } = loadGameSandbox();
    sandbox.startLevel(0);

    for (let i = 1; i <= 3; i++) {
        vm.runInContext("tilt = 0", sandbox);
        sandbox.activateMechanism();
    }

    assert.equal(vm.runInContext("gradedLoads", sandbox), 3);
    assert.equal(vm.runInContext("activationCount", sandbox), 3);
    assert.equal(vm.runInContext("conveyorDirection", sandbox), -1);
    assert.equal(vm.runInContext("score", sandbox), 300);
    assert.equal(elements.conveyorDisplay.textContent, "Conveyor: REVERSED");
    assert.equal(storage.get("ember_inclinometer_best"), "300");
});

test("activateMechanism penalizes stability when unbalanced or hit by draft", () => {
    const { sandbox } = loadGameSandbox();
    sandbox.startLevel(1);

    // Unbalanced tilt
    vm.runInContext("tilt = 18", sandbox);
    sandbox.activateMechanism();
    assert.equal(vm.runInContext("stability", sandbox), 79);

    // Balanced tilt but overlapping draft at current load coordinates
    vm.runInContext("tilt = 0", sandbox);
    vm.runInContext(
        "const coords = getLoadCoordinates(gradedLoads); drafts = [{ x: coords.x, y: coords.y - 10, radius: 25, speed: 1, phase: 0 }];",
        sandbox
    );
    sandbox.activateMechanism();
    assert.equal(vm.runInContext("stability", sandbox), 59);
});

test("level win and lose transitions update status and controls", () => {
    const { sandbox, elements } = loadGameSandbox();
    sandbox.startLevel(0);

    for (let i = 0; i < 5; i++) {
        vm.runInContext("tilt = 0", sandbox);
        sandbox.activateMechanism();
    }
    assert.equal(vm.runInContext("status", sandbox), "won");
    assert.equal(elements.startBtn.textContent, "NEXT LEVEL");
    assert.equal(elements.startBtn.disabled, false);

    // Trigger loss on level 2
    sandbox.startLevel(1);
    for (let i = 0; i < 5; i++) {
        vm.runInContext("tilt = 19", sandbox);
        sandbox.activateMechanism();
    }
    assert.equal(vm.runInContext("status", sandbox), "lost");
    assert.equal(vm.runInContext("stability", sandbox), 0);
    assert.equal(elements.startBtn.textContent, "TRY AGAIN");
});

test("pause and mute toggles update state and ARIA attributes", () => {
    const { sandbox, elements } = loadGameSandbox();
    sandbox.startLevel(0);

    sandbox.togglePause();
    assert.equal(vm.runInContext("status", sandbox), "paused");
    assert.equal(elements.pauseBtn.textContent, "RESUME");

    sandbox.togglePause();
    assert.equal(vm.runInContext("status", sandbox), "playing");
    assert.equal(elements.pauseBtn.textContent, "PAUSE");

    sandbox.toggleMute();
    assert.equal(vm.runInContext("isMuted", sandbox), true);
    assert.equal(elements.muteBtn.textContent, "SOUND: OFF");
    assert.equal(elements.muteBtn.getAttribute("aria-pressed"), "true");
});
