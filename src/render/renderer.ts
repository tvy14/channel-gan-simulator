import { SimState } from '../types';
import { GANSimulator } from '../model/gan';
import { QUALITY_COLOR } from '../model/channel';

// ─── Palette ────────────────────────────────────────────────────────────────
const C = {
  bg:      '#0d1117',
  panel:   '#161b22',
  border:  '#30363d',
  text:    '#e6edf3',
  muted:   '#8b949e',
  blue:    '#58a6ff',
  green:   '#3fb950',
  orange:  '#f0883e',
  red:     '#f85149',
  purple:  '#d2a8ff',
  yellow:  '#d29922',
};

// ─── Animated particles for GAN diagram ─────────────────────────────────────
interface Particle { x: number; y: number; t: number; lane: 'gen'|'real'; }
const particles: Particle[] = [];

function spawnParticles(time: number): void {
  if (Math.random() < 0.25) particles.push({ x: 0, y: 0, t: time, lane: 'gen' });
  if (Math.random() < 0.20) particles.push({ x: 0, y: 0, t: time, lane: 'real' });
  // prune old
  const now = time;
  for (let i = particles.length - 1; i >= 0; i--) {
    if (now - particles[i].t > 2.0) particles.splice(i, 1);
  }
}

// ─── Utility drawing helpers ─────────────────────────────────────────────────
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string, x: number, y: number,
  color = C.muted, size = 10, align: CanvasTextAlign = 'left'
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${size}px 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function panelBg(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, title: string
): void {
  ctx.save();
  ctx.fillStyle = C.panel;
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 6);
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, title, x + 10, y + 18, C.blue, 11, 'left');
  ctx.restore();
}

// ─── Panel 1: Network topology ───────────────────────────────────────────────
export function drawNetwork(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  x: number, y: number, w: number, h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  panelBg(ctx, x, y, w, h, 'Network Topology  —  Random Waypoint Mobility');

  const { users, baseStations, config } = state;

  // Coverage circles per BS
  for (const bs of baseStations) {
    const radius = (w * 0.28) / (config.pathLossExp - 1.2);
    const grad = ctx.createRadialGradient(
      x + bs.pos.x, y + bs.pos.y, 0,
      x + bs.pos.x, y + bs.pos.y, radius
    );
    grad.addColorStop(0, bs.color + '22');
    grad.addColorStop(1, bs.color + '00');
    ctx.beginPath();
    ctx.arc(x + bs.pos.x, y + bs.pos.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Lines: user → BS
  for (const u of users) {
    const bs = baseStations[u.bsId];
    ctx.beginPath();
    ctx.moveTo(x + u.pos.x, y + u.pos.y);
    ctx.lineTo(x + bs.pos.x, y + bs.pos.y);
    ctx.strokeStyle = bs.color + '28';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // User trails
  for (const u of users) {
    if (u.trail.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(x + u.trail[0].x, y + u.trail[0].y);
    for (let i = 1; i < u.trail.length; i++) {
      ctx.lineTo(x + u.trail[i].x, y + u.trail[i].y);
    }
    ctx.strokeStyle = baseStations[u.bsId].color + '40';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Users
  for (const u of users) {
    const quality = u.snr > 15 ? 'good' : u.snr > 5 ? 'ok' : 'poor';
    const col = QUALITY_COLOR[quality];
    ctx.beginPath();
    ctx.arc(x + u.pos.x, y + u.pos.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Base stations
  for (const bs of baseStations) {
    const bx = x + bs.pos.x;
    const by = y + bs.pos.y;
    // Tower triangle
    ctx.beginPath();
    ctx.moveTo(bx, by - 14);
    ctx.lineTo(bx - 8, by + 2);
    ctx.lineTo(bx + 8, by + 2);
    ctx.closePath();
    ctx.fillStyle = bs.color;
    ctx.fill();
    // Base rect
    ctx.fillStyle = bs.color;
    ctx.fillRect(bx - 3, by + 2, 6, 8);
    // Label
    label(ctx, `BS${bs.id}`, bx, by + 22, bs.color, 9, 'center');
  }

  // Legend
  const lx = x + 10;
  let ly = y + h - 46;
  [['good', '> 15 dB'], ['ok', '5–15 dB'], ['poor', '< 5 dB']].forEach(([k, v]) => {
    ctx.beginPath();
    ctx.arc(lx + 5, ly + 4, 4, 0, Math.PI * 2);
    ctx.fillStyle = QUALITY_COLOR[k];
    ctx.fill();
    label(ctx, v, lx + 14, ly + 8, C.muted, 9);
    ly += 14;
  });

  // Stats
  const avgSnr = users.reduce((s, u) => s + u.snr, 0) / (users.length || 1);
  label(ctx, `Users: ${users.length}   Avg SNR: ${avgSnr.toFixed(1)} dB`, x + w - 10, y + h - 10, C.muted, 9, 'right');

  ctx.restore();
}

// ─── Panel 2: GAN Architecture diagram ───────────────────────────────────────
export function drawGANDiagram(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  gan: GANSimulator,
  time: number,
  x: number, y: number, w: number, h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  panelBg(ctx, x, y, w, h, 'Conditional GAN  —  Channel Model Training');

  const cx = x + w / 2;
  const my = y + h / 2 + 10;

  // ── Define box positions ──────────────────────────────
  const BOX_W = 72, BOX_H = 30;
  const boxes: Record<string, [number, number, string, string]> = {
    noise:  [x + 30,          my - 50, 'Noise  z',      C.purple],
    cond:   [x + 30,          my + 20, 'Condition c\n(x, Re(h), Im(h))', C.yellow],
    gen:    [cx - BOX_W / 2 - 30, my - 16, 'Generator  G', C.orange],
    fakeH:  [cx + 30,         my - 50, 'Fake  |h|',     C.orange],
    realH:  [cx + 30,         my + 20, 'Real  |h|\n(QuaDRiGa)', C.blue],
    disc:   [x + w - BOX_W - 30, my - 16, 'Discriminator D', C.red],
    out:    [x + w - 50,     my - 8,  '',               C.muted],
  };

  // Helper: draw a labelled box
  function drawBox(key: string): [number, number] {
    const [bx, by, txt, col] = boxes[key];
    roundRect(ctx, bx, by, BOX_W, BOX_H, 6);
    ctx.fillStyle = col + '22';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const lines = txt.split('\n');
    lines.forEach((line, li) => {
      label(ctx, line, bx + BOX_W / 2, by + 11 + li * 11, col, 9, 'center');
    });
    return [bx + BOX_W / 2, by + BOX_H / 2];
  }

  // Helper: arrow
  function arrow(x1: number, y1: number, x2: number, y2: number, col: string): void {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 8 * Math.cos(angle - 0.4), y2 - 8 * Math.sin(angle - 0.4));
    ctx.lineTo(x2 - 8 * Math.cos(angle + 0.4), y2 - 8 * Math.sin(angle + 0.4));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }

  // Draw boxes
  const [nx, ny] = drawBox('noise');
  const [condX, condY] = drawBox('cond');
  const [gx, gy] = drawBox('gen');
  const [fhx, fhy] = drawBox('fakeH');
  const [rhx, rhy] = drawBox('realH');
  const [dx, dy] = drawBox('disc');

  // Arrows
  arrow(nx + 36, ny, gx - 36, gy - 6, C.purple);
  arrow(condX + 36, condY, gx - 36, gy + 6, C.yellow);
  arrow(gx + 36, gy - 6, fhx - 36, fhy, C.orange);
  arrow(fhx + 36, fhy, dx - 36, dy - 6, C.orange);
  arrow(rhx + 36, rhy, dx - 36, dy + 6, C.blue);

  // Output labels
  label(ctx, 'Real?', dx + 36, dy - 8,  C.green,  9, 'left');
  label(ctx, 'Fake?', dx + 36, dy + 4,  C.red,    9, 'left');

  // Animated particles (flowing dots)
  spawnParticles(time);
  for (const p of particles) {
    const age = time - p.t;
    const frac = age / 2.0;
    let px: number, py: number, col: string;
    if (p.lane === 'gen') {
      px = nx + (fhx - nx) * frac;
      py = ny + (fhy - ny) * frac;
      col = C.orange;
    } else {
      px = rhx + (dx - rhx) * frac;
      py = rhy + (dy - rhy) * frac;
      col = C.blue;
    }
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = col + 'cc';
    ctx.fill();
  }

  // Training phase label
  const phase = gan.phaseLabel;
  const phaseCol = gan.phaseColor;
  const phaseY = y + h - 24;
  roundRect(ctx, x + 8, phaseY - 13, w - 16, 20, 4);
  ctx.fillStyle = phaseCol + '22';
  ctx.fill();
  ctx.strokeStyle = phaseCol + '66';
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, phase, cx, phaseY, phaseCol, 10, 'center');

  // Epoch
  label(ctx, `Epoch: ${gan.epoch}`, x + w - 10, y + 20, C.muted, 9, 'right');

  // Progress bar
  const pBarW = w - 20;
  ctx.fillStyle = C.border;
  roundRect(ctx, x + 10, y + h - 6, pBarW, 4, 2);
  ctx.fill();
  ctx.fillStyle = phaseCol;
  roundRect(ctx, x + 10, y + h - 6, pBarW * gan.progress, 4, 2);
  ctx.fill();

  ctx.restore();
}

// ─── Panel 3: Loss curves ─────────────────────────────────────────────────────
export function drawLossCurves(
  ctx: CanvasRenderingContext2D,
  gan: GANSimulator,
  x: number, y: number, w: number, h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  panelBg(ctx, x, y, w, h, 'Training Loss');

  const PAD = { l: 36, r: 12, t: 28, b: 28 };
  const pw = w - PAD.l - PAD.r;
  const ph = h - PAD.t - PAD.b;
  const ox = x + PAD.l;
  const oy = y + PAD.t;

  // Axes
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox, oy + ph);
  ctx.lineTo(ox + pw, oy + ph);
  ctx.stroke();

  const yMin = 0, yMax = 2.8;
  const toY = (v: number) => oy + ph - ((v - yMin) / (yMax - yMin)) * ph;
  const toX = (i: number, n: number) => ox + (i / Math.max(n - 1, 1)) * pw;

  // Nash equilibrium line
  const eqY = toY(Math.log(2));
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = C.muted + '80';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox, eqY);
  ctx.lineTo(ox + pw, eqY);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'log(2)≈0.693', ox + pw - 2, eqY - 3, C.muted, 8, 'right');

  // Y-axis ticks
  [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach(v => {
    const ty = toY(v);
    ctx.fillStyle = C.muted;
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v.toFixed(1), ox - 3, ty + 3);
  });

  // Draw loss curves
  function drawCurve(data: number[], col: string): void {
    if (data.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(toX(0, data.length), toY(data[0]));
    for (let i = 1; i < data.length; i++) {
      ctx.lineTo(toX(i, data.length), toY(data[i]));
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawCurve(gan.gLoss, C.orange);
  drawCurve(gan.dLoss, C.blue);

  // Legend
  const lx = ox + 4, lBaseY = oy + 10;
  [[C.orange, 'G loss (Generator)'], [C.blue, 'D loss (Discriminator)']].forEach(
    ([col, txt], i) => {
      ctx.fillStyle = col;
      ctx.fillRect(lx, lBaseY + i * 14, 14, 2);
      label(ctx, txt, lx + 18, lBaseY + 4 + i * 14, C.muted, 9);
    }
  );

  // Axis labels
  label(ctx, 'Loss', ox - 32, oy + ph / 2, C.muted, 9, 'left');
  label(ctx, 'Training steps →', ox + pw / 2, oy + ph + 18, C.muted, 9, 'center');

  ctx.restore();
}

// ─── Panel 4: |h| distribution histogram ─────────────────────────────────────
export function drawHistogram(
  ctx: CanvasRenderingContext2D,
  gan: GANSimulator,
  x: number, y: number, w: number, h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  panelBg(ctx, x, y, w, h, '|h| Distribution  —  Real vs Generated');

  const PAD = { l: 36, r: 10, t: 28, b: 28 };
  const pw = w - PAD.l - PAD.r;
  const ph = h - PAD.t - PAD.b;
  const ox = x + PAD.l;
  const oy = y + PAD.t;

  // Axes
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox, oy + ph);
  ctx.lineTo(ox + pw, oy + ph);
  ctx.stroke();

  const BINS = 20;
  const X_MAX = 2.5;
  const binW = pw / BINS;

  function buildHistogram(data: number[]): number[] {
    const bins = new Array(BINS).fill(0);
    for (const v of data) {
      const bi = Math.floor((v / X_MAX) * BINS);
      if (bi >= 0 && bi < BINS) bins[bi]++;
    }
    return bins;
  }

  const realBins = buildHistogram(gan.realMags);
  const fakeBins = buildHistogram(gan.fakeMags);
  const maxCount = Math.max(1, ...realBins, ...fakeBins);

  function drawBars(bins: number[], col: string, offset: number): void {
    bins.forEach((count, i) => {
      const bh = (count / maxCount) * ph;
      ctx.fillStyle = col;
      ctx.fillRect(ox + i * binW + offset, oy + ph - bh, binW * 0.48, bh);
    });
  }

  drawBars(realBins, C.blue + '88', 0);
  drawBars(fakeBins, C.orange + '88', binW * 0.5);

  // Rayleigh PDF overlay
  ctx.beginPath();
  const sigma = Math.SQRT1_2;
  for (let xi = 0; xi <= pw; xi++) {
    const xv = (xi / pw) * X_MAX;
    const pdf = (xv / (sigma * sigma)) * Math.exp(-(xv * xv) / (2 * sigma * sigma));
    // Normalize to histogram height
    const normH = pdf * (X_MAX / BINS) * (gan.realMags.length || 1);
    const cy = oy + ph - (normH / maxCount) * ph;
    if (xi === 0) ctx.moveTo(ox + xi, cy);
    else ctx.lineTo(ox + xi, cy);
  }
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // X-axis ticks
  [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach(v => {
    const tx = ox + (v / X_MAX) * pw;
    label(ctx, v.toFixed(1), tx, oy + ph + 14, C.muted, 8, 'center');
  });

  // Legend
  const lx = ox + 2, lBaseY = oy + 8;
  [
    [C.blue + '88', 'Real |h| (QuaDRiGa)'],
    [C.orange + '88', 'Generated |h| (G)'],
  ].forEach(([col, txt], i) => {
    ctx.fillStyle = col;
    ctx.fillRect(lx, lBaseY + i * 13, 10, 8);
    label(ctx, txt, lx + 13, lBaseY + 7 + i * 13, C.muted, 9);
  });

  // Axis labels
  label(ctx, '|h|', ox + pw + 6, oy + ph, C.muted, 9, 'left');
  label(ctx, 'Count', ox - 32, oy + ph / 2, C.muted, 9, 'left');

  ctx.restore();
}

// ─── Master render entry point ────────────────────────────────────────────────
export function render(
  ctx: CanvasRenderingContext2D,
  state: SimState,
  gan: GANSimulator,
  time: number
): void {
  const { canvasW: W, canvasH: H } = state;

  // Clear
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  const leftW  = Math.floor(W * 0.48);
  const rightW = W - leftW;
  const topH   = Math.floor(H * 0.50);
  const botH   = H - topH;

  // Panel 1: Network map (left, full height)
  drawNetwork(ctx, state, 0, 0, leftW, H);

  // Panel 2: GAN diagram (right top)
  drawGANDiagram(ctx, state, gan, time, leftW, 0, rightW, topH);

  // Panel 3: Loss curves (right bottom-left)
  drawLossCurves(ctx, gan, leftW, topH, Math.floor(rightW / 2), botH);

  // Panel 4: Histogram (right bottom-right)
  drawHistogram(ctx, gan, leftW + Math.floor(rightW / 2), topH, rightW - Math.floor(rightW / 2), botH);
}
