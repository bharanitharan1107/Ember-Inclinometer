
# G1443: Ember Inclinometer

## Game Information
- **Game ID:** G1443
- **Game Name:** Ember Inclinometer
- **Genre:** Adventure
- **Difficulty:** Medium
- **Technology:** HTML5, CSS, JavaScript, Canvas

## About the Game
Ember Inclinometer is a 2D adventure game set inside dangerous blacksmith bellows rooms.

The player must balance plumb-bobs using a cinder-hearth inclinometer mechanism and safely grade loads across steep switchbacks without tipping them.

Every third mechanism activation reverses the direction of adjacent conveyors. In higher levels, moving dying-charcoal drafts create additional challenges.

## Game Objective
- Balance the inclinometer.
- Grade loads safely across switchbacks.
- Avoid tipping loads.
- Watch out for moving charcoal drafts.
- Survive conveyor direction reversals.

## Game Levels

### Level 1 – Blacksmith Training Room
- Single-screen introductory level.
- Learn the two-node inclinometer mechanism.
- Balance and grade loads safely.
- No active charcoal drafts.

### Level 2 – Bellows Chamber
- Introduces moving dying-charcoal drafts.
- Balance loads carefully.
- Every third activation reverses adjacent conveyor directions.

### Level 3 – Inferno Switchbacks
- Advanced and challenging level.
- Faster moving hazards.
- More difficult balancing challenges.
- Conveyor direction reversals.
- Requires careful timing and control.

## Controls

| Key / Button | Action |
|---|---|
| A / Left Arrow | Tilt left |
| D / Right Arrow | Tilt right |
| Space | Activate mechanism |
| P / Escape | Pause or resume game |
| Enter | Start game / Next level / Try again |
| R | Restart current level |
| Left / Right Button (click or hold) | Tilt left or right |
| Activate Button | Activate mechanism |
| Pause / Sound / Level Buttons | Pause, toggle audio, or switch forge level |
| Restart Button | Restart the current level |

## Features
- Three playable levels with a direct level-selection bar.
- 2D HTML5 Canvas gameplay with delta-time scaled physics.
- Safe-zone arc gauge (`±maxTilt`) and damped plumb-bob pendulum motion.
- Hearth sway and conveyor-direction tilt drift.
- Animated conveyor belts, rollers, furnace flames, and rising embers.
- Floating score/damage popups and screen-shake impact feedback.
- Synthesized Web Audio API forge sound effects with mute toggle.
- Persistent Best Score saved in `localStorage`.
- Keyboard, mouse, and continuous touch/pointer hold-to-tilt controls.
- Pause/resume overlay and ARIA live accessibility support.

## Technologies Used
- HTML5
- CSS3
- JavaScript
- HTML5 Canvas

## How to Play
1. Open the `index.html` file in a web browser.
2. Start the game.
3. Use the left and right controls to balance the inclinometer.
4. Activate the mechanism when the load is balanced.
5. Avoid charcoal drafts in the higher levels.
6. Complete all three levels to win.

## Project Structure

```text
Ember-Inclinometer/
│
├── index.html
├── style.css
├── game.js
├── README.md
├── .gitignore
└── tests/
    └── game.test.js
```

## Running Tests
Requires Node.js (v18+):

```bash
node --test tests/game.test.js
```

## Developer
Created as a 2D game development project.

**Project:** G1443 – Ember Inclinometer
