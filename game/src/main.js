// main.js — Tidepool Labyrinth game state and loop: smooth cell-to-cell
// swimming, keyboard + click-to-pathfind input, pearls, currents,
// jellyfish stings, the turning tide, scoring across five depths,
// and deterministic ?shot= states for the entry screenshots.

import { buildDepth, canGo, findPath } from './maze.js';
import { drawGame, mazeOrigin, VIEW_W, VIEW_H } from './render.js';
import { wakeAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const state = {
  screen: 'title',
  depth: null,
  cellX: 0, cellY: 0, px: 0, py: 0,
  facing: -Math.PI / 2,
  moving: false,
  moveQueue: [],
  explored: new Set(),
  elapsed: 0,
  steps: 0,
  pearlsFound: 0,
  score: 0,
  stings: 0,
  message: '',
  subMessage: '',
  hintPath: null,
  hintUntil: 0,
  best: Number(localStorage.getItem('tidepool-best') || 0),
  carriedScore: 0,
};

function exploreAround(x, y) {
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < state.depth.maze.cols && ny < state.depth.maze.rows) {
      state.explored.add(nx + ',' + ny);
    }
  }
}

function say(message, subMessage) {
  state.message = message;
  state.subMessage = subMessage;
}

function startDepth(level, keepScore) {
  state.depth = buildDepth(level, seed);
  state.cellX = state.depth.start[0];
  state.cellY = state.depth.start[1];
  state.px = state.cellX;
  state.py = state.cellY;
  state.facing = -Math.PI / 2;
  state.moveQueue = [];
  state.explored = new Set();
  exploreAround(state.cellX, state.cellY);
  state.elapsed = 0;
  state.steps = 0;
  state.pearlsFound = 0;
  state.stings = 0;
  state.hintPath = null;
  if (!keepScore) state.carriedScore = 0;
  state.score = state.carriedScore;
  say(`Depth ${level + 1} — find 3 pearls, light the EXIT`,
      'The gold beacon gate stays chained until every pearl is found. Watch the tide.');
}

function tryStep(dx, dy) {
  if (state.screen !== 'play') return;
  if (!canGo(state.depth.maze, state.cellX, state.cellY, dx, dy)) { sfx.bump(); return; }
  state.moveQueue.push([dx, dy]);
}

function arrive() {
  const { depth } = state;
  exploreAround(state.cellX, state.cellY);
  for (const p of depth.pearls) {
    if (!p.taken && p.x === state.cellX && p.y === state.cellY) {
      p.taken = true;
      state.pearlsFound++;
      state.score += 250;
      sfx.pearl(state.pearlsFound);
      if (state.pearlsFound >= depth.pearls.length) {
        sfx.gateOpen();
        say('The beacon is lit — swim for the EXIT!',
            'Follow your chart to the gold gate before the tide turns.');
      } else {
        say(`Pearl ${state.pearlsFound} of ${depth.pearls.length} found`,
            `${depth.pearls.length - state.pearlsFound} still hidden off the beaten path.`);
      }
    }
  }
  const current = depth.currents.find((c) => c.x === state.cellX && c.y === state.cellY);
  if (current && canGo(depth.maze, state.cellX, state.cellY, current.dx, current.dy)) {
    state.moveQueue.unshift([current.dx, current.dy]);
    sfx.current();
    say('A current catches you!', 'Blue arrows shove you one cell along — plan around them.');
  }
  const [ex, ey] = depth.exit;
  if (state.cellX === ex && state.cellY === ey) {
    if (state.pearlsFound >= depth.pearls.length) winDepth();
    else say('The gate is chained shut', `Find ${depth.pearls.length - state.pearlsFound} more pearl(s) to light the beacon.`);
  }
}

function winDepth() {
  const tideBonus = Math.max(0, Math.round((state.depth.tideSeconds - state.elapsed) * 4));
  const parBonus = Math.max(0, (state.depth.par + 30 - state.steps) * 6);
  state.score += 500 + tideBonus + parBonus;
  state.carriedScore = state.score;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem('tidepool-best', String(state.best));
  }
  state.screen = 'win';
  sfx.win();
}

function sting() {
  state.stings++;
  state.score = Math.max(state.carriedScore, state.score - 150);
  state.cellX = state.depth.start[0];
  state.cellY = state.depth.start[1];
  state.px = state.cellX;
  state.py = state.cellY;
  state.moveQueue = [];
  sfx.sting();
  say('Stung! Back to START', 'Jellyfish patrol the corridors — time your crossings. (-150)');
}

let jellyClock = 0;
let stingGraceUntil = 0; // a breath of safety after a sting, so one jellyfish cannot chain-sting
function updateJellies(dt) {
  jellyClock += dt;
  if (jellyClock < 0.85) return;
  jellyClock = 0;
  for (const j of state.depth.jellies) {
    j.at += j.dir;
    if (j.at >= j.route.length - 1) { j.at = j.route.length - 1; j.dir = -1; }
    if (j.at <= 0) { j.at = 0; j.dir = 1; }
    [j.x, j.y] = j.route[j.at];
    if (state.screen === 'play' && j.x === state.cellX && j.y === state.cellY
        && performance.now() > stingGraceUntil) {
      stingGraceUntil = performance.now() + 2500;
      sting();
    }
  }
}

let anim = null; // {fx, fy, tx, ty, k}
function update(dt) {
  if (state.screen === 'play') {
    state.elapsed += dt;
    if (state.elapsed >= state.depth.tideSeconds) {
      state.screen = 'flood';
      sfx.flood();
    }
    updateJellies(dt);
    if (state.hintPath && performance.now() > state.hintUntil) state.hintPath = null;
  }
  if (!anim && state.moveQueue.length && state.screen === 'play') {
    const [dx, dy] = state.moveQueue.shift();
    if (canGo(state.depth.maze, state.cellX, state.cellY, dx, dy)) {
      anim = { fx: state.cellX, fy: state.cellY, tx: state.cellX + dx, ty: state.cellY + dy, k: 0 };
      state.facing = Math.atan2(dy, dx);
      state.moving = true;
      sfx.step();
    }
  }
  if (anim) {
    anim.k += dt * 5.2;
    const k = Math.min(1, anim.k);
    const ease = k * k * (3 - 2 * k);
    state.px = anim.fx + (anim.tx - anim.fx) * ease;
    state.py = anim.fy + (anim.ty - anim.fy) * ease;
    if (k >= 1) {
      state.cellX = anim.tx;
      state.cellY = anim.ty;
      state.steps++;
      anim = null;
      state.moving = state.moveQueue.length > 0;
      arrive();
    }
  }
}

function nextScreen() {
  wakeAudio();
  if (state.screen === 'title') { state.screen = 'play'; }
  else if (state.screen === 'win') {
    const next = state.depth.level >= 4 ? 0 : state.depth.level + 1;
    startDepth(next, next !== 0);
    state.screen = 'play';
  } else if (state.screen === 'flood') {
    startDepth(state.depth.level, true);
    state.screen = 'play';
  }
}

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

addEventListener('keydown', (e) => {
  wakeAudio();
  if (KEYS[e.code]) {
    e.preventDefault();
    if (state.screen === 'play') tryStep(...KEYS[e.code]);
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); nextScreen(); }
  if (e.code === 'KeyM') say(toggleMute() ? 'Sound off' : 'Sound on', state.subMessage);
  if (e.code === 'KeyR' && state.screen === 'play') { startDepth(state.depth.level, true); }
  if (e.code === 'KeyH' && state.screen === 'play') {
    const target = state.pearlsFound >= state.depth.pearls.length
      ? state.depth.exit
      : (() => { const p = state.depth.pearls.find((q) => !q.taken); return [p.x, p.y]; })();
    state.hintPath = findPath(state.depth.maze, state.cellX, state.cellY, target[0], target[1]);
    state.hintUntil = performance.now() + 3500;
    state.score = Math.max(state.carriedScore, state.score - 25);
    say('Hint dashed in gold (-25)', state.pearlsFound >= state.depth.pearls.length ? 'That is the way to the EXIT.' : 'That is the way to the nearest pearl.');
  }
});

canvas.addEventListener('pointerdown', (e) => {
  wakeAudio();
  if (state.screen !== 'play') { nextScreen(); return; }
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * VIEW_W / rect.width;
  const my = (e.clientY - rect.top) * VIEW_H / rect.height;
  const { x: ox, y: oy, cs } = mazeOrigin(state.depth);
  const tx = Math.floor((mx - ox) / cs);
  const ty = Math.floor((my - oy) / cs);
  if (tx < 0 || ty < 0 || tx >= state.depth.maze.cols || ty >= state.depth.maze.rows) return;
  const path = findPath(state.depth.maze, state.cellX, state.cellY, tx, ty);
  if (!path || path.length < 2) return;
  state.moveQueue = path.slice(1).map(([x, y], i) => [x - path[i][0], y - path[i][1]]);
});

// Deterministic screenshot states: real game states, posed mid-run so the
// maze, the filling chart, the chained/lit EXIT and the counters all read
// at a glance. ?shot=cover|title|deep|win
function poseShot(name) {
  if (name === 'title') { startDepth(0, false); state.screen = 'title'; return; }
  if (name === 'deep') {
    startDepth(3, true);
    state.carriedScore = 1450; state.score = 1950;
    poseRun(0.62, 2, 84, 96);
    say('Depth 4 — Dusk Reef, two pearls found', 'Currents and jellyfish guard the last pearl. The tide is turning.');
    state.screen = 'play';
    return;
  }
  if (name === 'win') {
    startDepth(1, true);
    poseRun(0.9, 3, 71, 63);
    state.score = 2380; state.carriedScore = 2380;
    state.screen = 'win';
    return;
  }
  startDepth(0, false);
  poseRun(0.55, 2, 47, 58);
  say('Two pearls found — one still hidden', 'Your reef chart fills as you swim. The EXIT stays chained until the third pearl.');
  state.screen = 'play';
}

function poseRun(fraction, pearls, elapsed, steps) {
  const sol = state.depth.solution;
  const upto = Math.max(2, Math.floor(sol.length * fraction));
  for (let i = 0; i < upto; i++) exploreAround(sol[i][0], sol[i][1]);
  // a few wrong turns charted too, so the map reads as honestly explored
  for (const p of state.depth.pearls.slice(0, pearls)) {
    const path = findPath(state.depth.maze, state.depth.start[0], state.depth.start[1], p.x, p.y);
    if (path) for (const [x, y] of path) exploreAround(x, y);
    p.taken = true;
  }
  state.pearlsFound = pearls;
  const [cx, cy] = sol[upto - 1];
  state.cellX = cx; state.cellY = cy; state.px = cx; state.py = cy;
  const [nx, ny] = sol[Math.min(upto, sol.length - 1)];
  state.facing = Math.atan2(ny - cy, nx - cx);
  state.elapsed = elapsed;
  state.steps = steps;
  state.score = Math.max(state.score, pearls * 250 + 120);
}

if (shot) poseShot(shot);
else startDepth(0, false);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  drawGame(g, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
