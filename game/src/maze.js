// maze.js — seeded reef-maze generation: carved coral corridors, braided loops,
// pearl placement off the solution path, tidal currents and jellyfish patrols.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Cells are rooms on a cols x rows lattice; walls[x][y] is a bitmask of open
// passages (1=E, 2=W, 4=S, 8=N). A recursive backtracker carves a perfect
// maze, then braiding knocks extra walls down so wrong turns loop back
// instead of dead-ending every time — depth grows by size, braid and tide.
export function generateMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const open = Array.from({ length: cols }, () => new Array(rows).fill(0));
  const seen = Array.from({ length: cols }, () => new Array(rows).fill(false));
  const stack = [[0, rows - 1]];
  seen[0][rows - 1] = true;
  const bit = (dx, dy) => (dx === 1 ? 1 : dx === -1 ? 2 : dy === 1 ? 4 : 8);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = DIRS.filter(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[nx][ny];
    });
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = next[(rng() * next.length) | 0];
    open[x][y] |= bit(dx, dy);
    open[x + dx][y + dy] |= bit(-dx, -dy);
    seen[x + dx][y + dy] = true;
    stack.push([x + dx, y + dy]);
  }
  let knocked = 0;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= cols || ny >= rows) continue;
      if (!(open[x][y] & bit(dx, dy)) && rng() < braid) {
        open[x][y] |= bit(dx, dy);
        open[nx][ny] |= bit(-dx, -dy);
        knocked++;
      }
    }
  }
  return { cols, rows, open, knocked, rng };
}

export function canGo(maze, x, y, dx, dy) {
  const bit = dx === 1 ? 1 : dx === -1 ? 2 : dy === 1 ? 4 : 8;
  return (maze.open[x][y] & bit) !== 0;
}

// Breadth-first route between two cells; also the mouse click-to-swim brain
// and the yardstick the score is measured against (par steps).
export function findPath(maze, sx, sy, tx, ty) {
  const { cols, rows } = maze;
  const prev = new Map([[sx + ',' + sy, null]]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!canGo(maze, x, y, dx, dy) || prev.has(nx + ',' + ny)) continue;
      prev.set(nx + ',' + ny, [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(tx + ',' + ty)) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(cur[0] + ',' + cur[1]); }
  return path.reverse();
}

export function distancesFrom(maze, sx, sy) {
  const dist = Array.from({ length: maze.cols }, () => new Array(maze.rows).fill(-1));
  dist[sx][sy] = 0;
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (!canGo(maze, x, y, dx, dy) || dist[nx][ny] >= 0) continue;
      dist[nx][ny] = dist[x][y] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// A full depth: maze plus everything placed in it. The beacon gate sits at
// the far corner; pearls hide in cells far from the solution route so the
// chart, not luck, earns them; currents shove the swimmer one cell along
// their arrow; jellyfish drift on patrol loops between two anchor cells.
export function buildDepth(level, seed) {
  const cols = 13 + level * 2;
  const rows = 10 + level;
  const maze = generateMaze(cols, rows, seed + level * 7919, 0.10 + level * 0.03);
  const rng = maze.rng;
  const start = [0, rows - 1];
  const exit = [cols - 1, 0];
  const solution = findPath(maze, start[0], start[1], exit[0], exit[1]);
  const onSolution = new Set(solution.map(([x, y]) => x + ',' + y));
  const dist = distancesFrom(maze, start[0], start[1]);

  const farCells = [];
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    if (onSolution.has(x + ',' + y)) continue;
    if (dist[x][y] > (cols + rows) / 3) farCells.push([x, y, dist[x][y]]);
  }
  farCells.sort((a, b) => b[2] - a[2]);
  const pearls = [];
  for (const [x, y] of farCells) {
    if (pearls.length >= 3) break;
    if (pearls.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < 5)) continue;
    pearls.push([x, y]);
  }

  const currents = [];
  const used = new Set([...onSolution].filter(() => rng() < 0.5));
  for (let tries = 0; tries < 300 && currents.length < 2 + level; tries++) {
    const x = 1 + ((rng() * (cols - 2)) | 0);
    const y = 1 + ((rng() * (rows - 2)) | 0);
    const [dx, dy] = DIRS[(rng() * 4) | 0];
    if (!canGo(maze, x, y, dx, dy)) continue;
    if (used.has(x + ',' + y) || pearls.some(([px, py]) => px === x && py === y)) continue;
    used.add(x + ',' + y);
    currents.push({ x, y, dx, dy });
  }

  const jellies = [];
  for (let i = 0; i < Math.min(1 + level, 5); i++) {
    const ax = 2 + ((rng() * (cols - 4)) | 0);
    const ay = 1 + ((rng() * (rows - 2)) | 0);
    const route = findPath(maze, ax, ay, cols - 1 - ax, rows - 1 - ay) || [[ax, ay]];
    jellies.push({ route, at: (rng() * route.length) | 0, dir: 1, x: ax, y: ay, phase: rng() * 6.28 });
  }

  return {
    level, maze, start, exit, solution, par: solution.length - 1,
    pearls: pearls.map(([x, y]) => ({ x, y, taken: false })),
    currents, jellies,
    tideSeconds: 150 - level * 12,
  };
}
