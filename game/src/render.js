// render.js — every pixel of Tidepool Labyrinth: the coral maze viewport,
// the reef chart that fills in as you swim, the timed-and-counted HUD,
// and the title / victory panels. Canvas 2D, drawn fresh each frame.

export const VIEW_W = 1280;
export const VIEW_H = 800;
const PANEL_X = 892;

// One palette per depth: shallow lagoon down to the midnight trench.
// The exit beacon stays gold in every palette so it is always findable.
export const PALETTES = [
  { name: 'Shallows', deep: '#0b3d5c', water: '#12608a', sand: '#f2dfae', sandEdge: '#e3c98d', coral: '#ff7a66', coralDark: '#d84f3d', kelp: '#2fae72', ink: '#eaf7ff' },
  { name: 'Kelp Gardens', deep: '#083f3a', water: '#0e6b5c', sand: '#efe3b0', sandEdge: '#d9c884', coral: '#ffb35c', coralDark: '#d97e2b', kelp: '#57c785', ink: '#eafff3' },
  { name: 'Coral City', deep: '#2c1e5c', water: '#46348f', sand: '#f6e3c5', sandEdge: '#e0c096', coral: '#ff6fa5', coralDark: '#c9407c', kelp: '#4fd8c8', ink: '#f3efff' },
  { name: 'Dusk Reef', deep: '#3d1440', water: '#5e2160', sand: '#f3d9b8', sandEdge: '#d9b184', coral: '#ff9e57', coralDark: '#cc6a2e', kelp: '#7fe0a8', ink: '#fff0fa' },
  { name: 'Midnight Trench', deep: '#050d2b', water: '#10255c', sand: '#dfe6f5', sandEdge: '#b9c4de', coral: '#5cc8ff', coralDark: '#2b7fc4', kelp: '#9d7bff', ink: '#e8f2ff' },
];

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function text(g, str, x, y, size, color, align = 'left', weight = 700) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

export function cellSize(depth) {
  return Math.min((PANEL_X - 48) / depth.maze.cols, (VIEW_H - 150) / depth.maze.rows);
}

export function mazeOrigin(depth) {
  const cs = cellSize(depth);
  return {
    x: 24 + ((PANEL_X - 48) - cs * depth.maze.cols) / 2,
    y: 118 + ((VIEW_H - 150) - cs * depth.maze.rows) / 2,
    cs,
  };
}

// The maze itself: sandy corridors carved through coral. Explored cells
// glow warm; unvisited water stays deep blue, so the chart and the maze
// fill in together and a wrong turn visibly costs tide time.
function drawMaze(g, state, t) {
  const { depth, explored } = state;
  const pal = PALETTES[Math.min(depth.level, PALETTES.length - 1)];
  const { x: ox, y: oy, cs } = mazeOrigin(depth);
  const { cols, rows, open } = depth.maze;

  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, pal.water);
  grad.addColorStop(1, pal.deep);
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_X, VIEW_H);

  // drifting light rays + bubbles for depth
  g.save();
  g.globalAlpha = 0.07;
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const rx = ((i * 211 + t * 12) % (PANEL_X + 240)) - 120;
    g.beginPath();
    g.moveTo(rx, 0); g.lineTo(rx + 70, 0); g.lineTo(rx + 190, VIEW_H); g.lineTo(rx + 60, VIEW_H);
    g.closePath(); g.fill();
  }
  g.restore();
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 26; i++) {
    const bx = (i * 173) % PANEL_X;
    const by = VIEW_H - ((t * (14 + (i % 5) * 6) + i * 97) % (VIEW_H + 40));
    g.beginPath(); g.arc(bx, by, 2 + (i % 3), 0, 6.29); g.stroke();
  }
  g.restore();

  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const px = ox + x * cs, py = oy + y * cs;
    const seen = explored.has(x + ',' + y);
    // coral block base
    g.fillStyle = seen ? pal.coralDark : pal.deep;
    roundRect(g, px + 1, py + 1, cs - 2, cs - 2, Math.min(9, cs / 4));
    g.fill();
    // sandy corridor cross where passages open
    const w = cs * 0.62, inset = (cs - w) / 2;
    g.fillStyle = seen ? pal.sand : 'rgba(190,220,240,0.20)';
    roundRect(g, px + inset, py + inset, w, w, w / 3); g.fill();
    const o = open[x][y];
    if (o & 1) g.fillRect(px + cs / 2, py + inset, cs / 2, w);
    if (o & 2) g.fillRect(px, py + inset, cs / 2, w);
    if (o & 4) g.fillRect(px + inset, py + cs / 2, w, cs / 2);
    if (o & 8) g.fillRect(px + inset, py, w, cs / 2);
    if (seen) {
      // coral bumps + kelp tufts on the walls, seeded by cell so they hold still
      const h = (x * 31 + y * 57) % 7;
      g.fillStyle = pal.coral;
      g.beginPath(); g.arc(px + cs * 0.16, py + cs * 0.16, cs * 0.10, 0, 6.29); g.fill();
      if (h < 3) {
        g.strokeStyle = pal.kelp; g.lineWidth = Math.max(2, cs * 0.05); g.lineCap = 'round';
        g.beginPath();
        g.moveTo(px + cs * 0.85, py + cs * 0.95);
        g.quadraticCurveTo(px + cs * 0.78, py + cs * 0.7, px + cs * (0.85 + 0.05 * Math.sin(t * 2 + x + y)), py + cs * 0.55);
        g.stroke();
      }
    }
  }

  // start dock
  const [sx, sy] = depth.start;
  g.fillStyle = '#8a5a33';
  roundRect(g, ox + sx * cs + cs * 0.14, oy + sy * cs + cs * 0.62, cs * 0.72, cs * 0.24, 4); g.fill();
  text(g, 'START', ox + sx * cs + cs * 0.52, oy + sy * cs + cs * 0.30, Math.max(9, cs * 0.22), '#7a4a21', 'center', 900);

  drawCurrents(g, state, t, ox, oy, cs);
  drawPearls(g, state, t, ox, oy, cs);
  drawBeacon(g, state, t, ox, oy, cs);
  drawJellies(g, state, t, ox, oy, cs);
  drawSwimmer(g, state, t, ox, oy, cs);
}

function drawCurrents(g, state, t, ox, oy, cs) {
  for (const c of state.depth.currents) {
    if (!state.explored.has(c.x + ',' + c.y)) continue;
    const cx = ox + (c.x + 0.5) * cs, cy = oy + (c.y + 0.5) * cs;
    const pulse = 0.65 + 0.35 * Math.sin(t * 5 + c.x);
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.atan2(c.dy, c.dx));
    g.fillStyle = `rgba(64,180,255,${pulse})`;
    for (const off of [-0.22, 0.05]) {
      g.beginPath();
      g.moveTo(cs * (off + 0.16), 0);
      g.lineTo(cs * off, -cs * 0.16);
      g.lineTo(cs * off, cs * 0.16);
      g.closePath(); g.fill();
    }
    g.restore();
  }
}

function drawPearls(g, state, t, ox, oy, cs) {
  for (const p of state.depth.pearls) {
    if (p.taken) continue;
    const cx = ox + (p.x + 0.5) * cs, cy = oy + (p.y + 0.5) * cs + Math.sin(t * 3 + p.x) * 2;
    const glow = g.createRadialGradient(cx, cy, 1, cx, cy, cs * 0.55);
    glow.addColorStop(0, 'rgba(255,240,200,0.85)');
    glow.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(cx, cy, cs * 0.55, 0, 6.29); g.fill();
    // open clam shell
    g.fillStyle = '#ff9db1';
    g.beginPath(); g.ellipse(cx, cy + cs * 0.13, cs * 0.30, cs * 0.13, 0, 0, 6.29); g.fill();
    g.fillStyle = '#fff7e0';
    g.beginPath(); g.arc(cx, cy, cs * 0.17, 0, 6.29); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(cx - cs * 0.06, cy - cs * 0.06, cs * 0.05, 0, 6.29); g.fill();
  }
}

// The way out: a gold beacon gate, chained shut until every pearl is found,
// then lit with a beam. Always labelled, always findable.
function drawBeacon(g, state, t, ox, oy, cs) {
  const [ex, ey] = state.depth.exit;
  const cx = ox + (ex + 0.5) * cs, cy = oy + (ey + 0.5) * cs;
  const openGate = state.pearlsFound >= state.depth.pearls.length;
  if (openGate) {
    const beam = g.createLinearGradient(cx, cy, cx, cy - cs * 4);
    beam.addColorStop(0, 'rgba(255,214,90,0.75)');
    beam.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(cx - cs * 0.16, cy); g.lineTo(cx + cs * 0.16, cy);
    g.lineTo(cx + cs * 0.55, cy - cs * 4); g.lineTo(cx - cs * 0.55, cy - cs * 4);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#8a5a33';
  g.fillRect(cx - cs * 0.34, cy - cs * 0.42, cs * 0.12, cs * 0.84);
  g.fillRect(cx + cs * 0.22, cy - cs * 0.42, cs * 0.12, cs * 0.84);
  g.fillRect(cx - cs * 0.40, cy - cs * 0.52, cs * 0.80, cs * 0.14);
  const lamp = openGate ? '#ffd65a' : '#7d8aa0';
  const glow = g.createRadialGradient(cx, cy - cs * 0.05, 1, cx, cy - cs * 0.05, cs * (openGate ? 0.85 : 0.4));
  glow.addColorStop(0, openGate ? 'rgba(255,214,90,0.95)' : 'rgba(160,175,200,0.5)');
  glow.addColorStop(1, 'rgba(255,214,90,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(cx, cy - cs * 0.05, cs * 0.85, 0, 6.29); g.fill();
  g.fillStyle = lamp;
  g.beginPath(); g.arc(cx, cy - cs * 0.05, cs * 0.20, 0, 6.29); g.fill();
  g.strokeStyle = '#5c3d1e'; g.lineWidth = Math.max(2, cs * 0.05);
  g.beginPath(); g.arc(cx, cy - cs * 0.05, cs * 0.20, 0, 6.29); g.stroke();
  if (!openGate) {
    g.strokeStyle = '#3c4658'; g.lineWidth = Math.max(2, cs * 0.06);
    g.beginPath(); g.moveTo(cx - cs * 0.3, cy + cs * 0.18); g.lineTo(cx + cs * 0.3, cy + cs * 0.34); g.stroke();
    g.beginPath(); g.moveTo(cx - cs * 0.3, cy + cs * 0.34); g.lineTo(cx + cs * 0.3, cy + cs * 0.18); g.stroke();
  }
  text(g, openGate ? 'EXIT OPEN!' : 'EXIT', cx, cy - cs * 0.72, Math.max(10, cs * 0.30), '#ffd65a', 'center', 900);
}

function drawJellies(g, state, t, ox, oy, cs) {
  for (const j of state.depth.jellies) {
    const cx = ox + (j.x + 0.5) * cs, cy = oy + (j.y + 0.5) * cs + Math.sin(t * 2.4 + j.phase) * 3;
    g.fillStyle = 'rgba(255,140,220,0.85)';
    g.beginPath(); g.arc(cx, cy, cs * 0.26, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,140,220,0.8)';
    g.lineWidth = Math.max(2, cs * 0.05); g.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(cx + i * cs * 0.16, cy);
      g.quadraticCurveTo(cx + i * cs * 0.22, cy + cs * 0.22, cx + i * cs * 0.13 + Math.sin(t * 6 + i) * 3, cy + cs * 0.42);
      g.stroke();
    }
    g.fillStyle = '#5c1450';
    g.beginPath(); g.arc(cx - cs * 0.09, cy - cs * 0.10, cs * 0.035, 0, 6.29); g.fill();
    g.beginPath(); g.arc(cx + cs * 0.09, cy - cs * 0.10, cs * 0.035, 0, 6.29); g.fill();
  }
}

// You: a little sea turtle with a brass diving lamp, paddling toward facing.
function drawSwimmer(g, state, t, ox, oy, cs) {
  const cx = ox + (state.px + 0.5) * cs, cy = oy + (state.py + 0.5) * cs;
  const lamp = g.createRadialGradient(cx, cy, 1, cx, cy, cs * 1.15);
  lamp.addColorStop(0, 'rgba(255,244,190,0.55)');
  lamp.addColorStop(1, 'rgba(255,244,190,0)');
  g.fillStyle = lamp;
  g.beginPath(); g.arc(cx, cy, cs * 1.15, 0, 6.29); g.fill();
  g.save();
  g.translate(cx, cy);
  g.rotate(state.facing);
  const paddle = Math.sin(t * (state.moving ? 14 : 4)) * 0.5;
  g.fillStyle = '#3f9e63';
  for (const s of [-1, 1]) {
    g.save(); g.rotate(s * (0.7 + paddle * s));
    g.beginPath(); g.ellipse(cs * 0.30, 0, cs * 0.20, cs * 0.09, 0, 0, 6.29); g.fill();
    g.restore();
    g.save(); g.rotate(s * (2.5 - paddle * s));
    g.beginPath(); g.ellipse(cs * 0.28, 0, cs * 0.17, cs * 0.08, 0, 0, 6.29); g.fill();
    g.restore();
  }
  g.fillStyle = '#2e7d4f';
  g.beginPath(); g.ellipse(0, 0, cs * 0.34, cs * 0.28, 0, 0, 6.29); g.fill();
  g.fillStyle = '#57b877';
  g.beginPath(); g.ellipse(-cs * 0.03, 0, cs * 0.25, cs * 0.20, 0, 0, 6.29); g.fill();
  g.strokeStyle = '#2e7d4f'; g.lineWidth = Math.max(1.5, cs * 0.04);
  g.beginPath(); g.ellipse(-cs * 0.03, 0, cs * 0.14, cs * 0.11, 0, 0, 6.29); g.stroke();
  g.fillStyle = '#7fd69a';
  g.beginPath(); g.arc(cs * 0.40, 0, cs * 0.14, 0, 6.29); g.fill();
  g.fillStyle = '#123524';
  g.beginPath(); g.arc(cs * 0.45, -cs * 0.05, cs * 0.03, 0, 6.29); g.fill();
  g.beginPath(); g.arc(cs * 0.45, cs * 0.05, cs * 0.03, 0, 6.29); g.fill();
  // brass lamp on the shell
  g.fillStyle = '#c9973f';
  roundRect(g, -cs * 0.10, -cs * 0.09, cs * 0.16, cs * 0.18, 3); g.fill();
  g.fillStyle = '#ffe9a3';
  g.beginPath(); g.arc(cs * 0.02, 0, cs * 0.055, 0, 6.29); g.fill();
  g.restore();
}

// Right panel: the run, timed and counted, and the reef chart filling in.
function drawPanel(g, state, t) {
  const pal = PALETTES[Math.min(state.depth.level, PALETTES.length - 1)];
  g.fillStyle = '#07263d';
  g.fillRect(PANEL_X, 0, VIEW_W - PANEL_X, VIEW_H);
  g.fillStyle = pal.coral;
  g.fillRect(PANEL_X, 0, 4, VIEW_H);
  const cx = PANEL_X + (VIEW_W - PANEL_X) / 2;

  text(g, 'TIDEPOOL', cx, 44, 34, '#ffd65a', 'center', 900);
  text(g, 'LABYRINTH', cx, 80, 34, pal.ink, 'center', 900);
  text(g, `Depth ${state.depth.level + 1} · ${pal.name}`, cx, 112, 17, pal.kelp, 'center', 700);

  const mm = String(Math.floor(state.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  const tideLeft = Math.max(0, state.depth.tideSeconds - state.elapsed);
  const stats = [
    ['TIME', `${mm}:${ss}`],
    ['STEPS', `${state.steps} / par ${state.depth.par}`],
    ['PEARLS', `${state.pearlsFound} / ${state.depth.pearls.length}`],
    ['SCORE', `${state.score}`],
  ];
  stats.forEach(([label, value], i) => {
    const y = 150 + i * 44;
    g.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(g, PANEL_X + 22, y - 18, VIEW_W - PANEL_X - 44, 38, 9); g.fill();
    text(g, label, PANEL_X + 38, y, 15, '#9fd0ee', 'left', 800);
    text(g, value, VIEW_W - 38, y, 21, '#ffffff', 'right', 900);
  });

  // tide bar: the run's clock you can feel
  const ty = 150 + 4 * 44 + 6;
  text(g, 'TIDE', PANEL_X + 38, ty, 15, '#9fd0ee', 'left', 800);
  text(g, `${Math.ceil(tideLeft)}s`, VIEW_W - 38, ty, 17, tideLeft < 25 ? '#ff8a7a' : '#ffffff', 'right', 900);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, PANEL_X + 22, ty + 16, VIEW_W - PANEL_X - 44, 14, 7); g.fill();
  const frac = tideLeft / state.depth.tideSeconds;
  g.fillStyle = tideLeft < 25 ? '#ff6a55' : '#3fb6e8';
  if (frac > 0) { roundRect(g, PANEL_X + 22, ty + 16, (VIEW_W - PANEL_X - 44) * frac, 14, 7); g.fill(); }

  drawChart(g, state, t);
  drawLegend(g, state);
}

function drawChart(g, state, t) {
  const { depth, explored } = state;
  const pal = PALETTES[Math.min(depth.level, PALETTES.length - 1)];
  const boxX = PANEL_X + 22, boxY = 392, boxW = VIEW_W - PANEL_X - 44, boxH = 238;
  text(g, 'REEF CHART — fills as you swim', boxX + 4, boxY - 14, 15, '#9fd0ee', 'left', 800);
  const pct = Math.round(100 * explored.size / (depth.maze.cols * depth.maze.rows));
  text(g, `${pct}% charted`, boxX + boxW - 4, boxY - 14, 15, '#ffd65a', 'right', 900);
  g.fillStyle = '#0a3552';
  roundRect(g, boxX, boxY, boxW, boxH, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2;
  roundRect(g, boxX, boxY, boxW, boxH, 10); g.stroke();
  const cs = Math.min((boxW - 16) / depth.maze.cols, (boxH - 16) / depth.maze.rows);
  const ox = boxX + (boxW - cs * depth.maze.cols) / 2;
  const oy = boxY + (boxH - cs * depth.maze.rows) / 2;
  for (let x = 0; x < depth.maze.cols; x++) for (let y = 0; y < depth.maze.rows; y++) {
    const seen = explored.has(x + ',' + y);
    g.fillStyle = seen ? pal.sand : 'rgba(120,170,210,0.16)';
    g.fillRect(ox + x * cs + 0.5, oy + y * cs + 0.5, cs - 1, cs - 1);
    if (seen) {
      g.strokeStyle = pal.coralDark; g.lineWidth = 1;
      const o = depth.maze.open[x][y];
      g.beginPath();
      if (!(o & 1)) { g.moveTo(ox + (x + 1) * cs, oy + y * cs); g.lineTo(ox + (x + 1) * cs, oy + (y + 1) * cs); }
      if (!(o & 4)) { g.moveTo(ox + x * cs, oy + (y + 1) * cs); g.lineTo(ox + (x + 1) * cs, oy + (y + 1) * cs); }
      g.stroke();
    }
  }
  for (const p of depth.pearls) {
    if (p.taken || !explored.has(p.x + ',' + p.y)) continue;
    g.fillStyle = '#fff3c4';
    g.beginPath(); g.arc(ox + (p.x + 0.5) * cs, oy + (p.y + 0.5) * cs, Math.max(2.5, cs * 0.22), 0, 6.29); g.fill();
  }
  const [ex, ey] = depth.exit;
  g.fillStyle = '#ffd65a';
  g.beginPath(); g.arc(ox + (ex + 0.5) * cs, oy + (ey + 0.5) * cs, Math.max(3.5, cs * 0.32), 0, 6.29); g.fill();
  text(g, 'EXIT', Math.min(ox + (ex + 0.5) * cs, boxX + boxW - 20), oy + (ey + 1) * cs + 9, 11, '#ffd65a', 'center', 900);
  const blink = 0.6 + 0.4 * Math.sin(t * 6);
  g.fillStyle = `rgba(87,184,119,${blink})`;
  g.beginPath(); g.arc(ox + (state.cellX + 0.5) * cs, oy + (state.cellY + 0.5) * cs, Math.max(3.5, cs * 0.34), 0, 6.29); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(ox + (state.cellX + 0.5) * cs, oy + (state.cellY + 0.5) * cs, Math.max(3.5, cs * 0.34), 0, 6.29); g.stroke();
}

function drawLegend(g, state) {
  const x = PANEL_X + 26;
  let y = 664;
  const rows = [
    ['#fff3c4', 'Pearl — collect all 3 to light the EXIT'],
    ['#ff8cdc', 'Jellyfish — a sting sends you to START'],
    ['#40b4ff', 'Current — shoves you one cell along'],
  ];
  for (const [color, label] of rows) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x + 7, y, 7, 0, 6.29); g.fill();
    text(g, label, x + 24, y, 14.5, '#d7ecfa', 'left', 600);
    y += 26;
  }
  text(g, 'WASD / arrows swim · click a cell to pathfind', x, y + 6, 14.5, '#9fd0ee', 'left', 700);
  text(g, 'H hint · R restart · M mute · Enter next depth', x, y + 30, 14.5, '#9fd0ee', 'left', 700);
}

function drawHeader(g, state) {
  const pal = PALETTES[Math.min(state.depth.level, PALETTES.length - 1)];
  text(g, state.message, 28, 40, 25, '#ffffff', 'left', 900);
  text(g, state.subMessage, 28, 72, 16.5, pal.ink, 'left', 600);
  if (state.hintPath && state.hintPath.length) {
    const { x: ox, y: oy, cs } = mazeOrigin(state.depth);
    g.save();
    g.strokeStyle = 'rgba(255,214,90,0.9)';
    g.lineWidth = Math.max(3, cs * 0.10);
    g.setLineDash([cs * 0.28, cs * 0.20]);
    g.lineCap = 'round';
    g.beginPath();
    state.hintPath.forEach(([x, y], i) => {
      const px = ox + (x + 0.5) * cs, py = oy + (y + 0.5) * cs;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.stroke();
    g.restore();
  }
}

function drawOverlay(g, state, t) {
  if (state.screen === 'play') return;
  g.fillStyle = 'rgba(4,26,44,0.72)';
  g.fillRect(0, 0, PANEL_X, VIEW_H);
  const cx = PANEL_X / 2;
  if (state.screen === 'title') {
    text(g, 'TIDEPOOL LABYRINTH', cx, 210, 58, '#ffd65a', 'center', 900);
    text(g, 'Chart the reef. Find 3 pearls. Light the beacon before the tide turns.', cx, 262, 21, '#eaf7ff', 'center', 600);
    const lines = [
      'Swim with WASD / arrow keys, or click a cell and pathfind there.',
      'Your reef chart fills in as you explore — wrong turns cost tide time.',
      'Currents shove you along. Jellyfish sting you back to START.',
      'Five depths, each bigger, tighter and faster than the last.',
    ];
    lines.forEach((l, i) => text(g, l, cx, 330 + i * 34, 19, '#cfe9f7', 'center', 600));
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    g.save(); g.globalAlpha = pulse;
    text(g, 'Press ENTER or click to dive in', cx, 520, 27, '#7fe0a8', 'center', 900);
    g.restore();
    if (state.best) text(g, `Best score ${state.best}`, cx, 566, 17, '#9fd0ee', 'center', 700);
  } else if (state.screen === 'win') {
    text(g, 'BEACON LIT!', cx, 220, 56, '#ffd65a', 'center', 900);
    text(g, `Depth ${state.depth.level + 1} charted — the way out glows gold.`, cx, 272, 21, '#eaf7ff', 'center', 600);
    const rows = [
      ['Time', `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`],
      ['Steps', `${state.steps} (par ${state.depth.par})`],
      ['Charted', `${Math.round(100 * state.explored.size / (state.depth.maze.cols * state.depth.maze.rows))}%`],
      ['Score', `${state.score}`],
    ];
    rows.forEach(([k, v], i) => {
      text(g, k, cx - 130, 340 + i * 42, 21, '#9fd0ee', 'left', 700);
      text(g, v, cx + 130, 340 + i * 42, 24, '#ffffff', 'right', 900);
    });
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    g.save(); g.globalAlpha = pulse;
    text(g, state.depth.level >= 4 ? 'Press ENTER to swim the shallows again' : 'Press ENTER for the next depth', cx, 560, 26, '#7fe0a8', 'center', 900);
    g.restore();
  } else if (state.screen === 'flood') {
    text(g, 'THE TIDE TURNED', cx, 250, 52, '#ff8a7a', 'center', 900);
    text(g, 'The reef flooded before the beacon lit. The chart remembers.', cx, 304, 20, '#eaf7ff', 'center', 600);
    text(g, `You charted ${Math.round(100 * state.explored.size / (state.depth.maze.cols * state.depth.maze.rows))}% and found ${state.pearlsFound} of ${state.depth.pearls.length} pearls.`, cx, 352, 19, '#cfe9f7', 'center', 600);
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    g.save(); g.globalAlpha = pulse;
    text(g, 'Press ENTER to try this depth again', cx, 470, 26, '#7fe0a8', 'center', 900);
    g.restore();
  }
}

export function drawGame(g, state, t) {
  drawMaze(g, state, t);
  drawHeader(g, state);
  drawPanel(g, state, t);
  drawOverlay(g, state, t);
}
