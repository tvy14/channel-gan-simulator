import './index.css';
import { render } from './render/renderer';
import { makeInitialState } from './state/simState';
import { stepUser, assignToNearestBS } from './model/mobility';
import { effectiveChannelMag, magToSnrDb } from './model/channel';
import { buildControls, updateTopMetrics } from './ui/controls';
import { SimState } from './types';
import { GANSimulator } from './model/gan';

// ── Canvas setup ──────────────────────────────────────────────────────────────
const canvas = document.getElementById('sim-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function resizeCanvas(): void {
  const wrap = canvas.parentElement!;
  canvas.width  = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
  if (appState) {
    appState.canvasW = canvas.width;
    appState.canvasH = canvas.height;
  }
}

// ── State ─────────────────────────────────────────────────────────────────────
let appState: SimState;
let ganSim: GANSimulator;
let lastTime = 0;

function init(): void {
  resizeCanvas();
  const { state, gan } = makeInitialState(canvas.width, canvas.height);
  appState = state;
  ganSim = gan;

  buildControls(
    document.getElementById('controls-panel')!,
    appState,
    ganSim,
    {
      onReset: init,
      onToggleTraining: () => { appState.gan.isTraining = !appState.gan.isTraining; },
      onResetGAN: () => {
        ganSim.reset();
        appState.gan.epoch = 0;
        appState.gan.gLoss = [];
        appState.gan.dLoss = [];
        appState.gan.realMags = [];
        appState.gan.fakeMags = [];
      },
    }
  );
}

// ── Main simulation tick ──────────────────────────────────────────────────────
const REF_DIST_RATIO = 0.04; // reference distance as fraction of map width

function tick(timestamp: number): void {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05); // cap at 50ms
  lastTime = timestamp;
  appState.time += dt;

  const { config, users, baseStations } = appState;
  const mapW = appState.canvasW * 0.48;
  const mapH = appState.canvasH;
  const refDist = mapW * REF_DIST_RATIO;

  // 1. Move users (Random Waypoint)
  for (const u of users) {
    stepUser(u, dt, config.mobilitySpeed, { w: mapW, h: mapH });
  }

  // 2. Reassign to nearest BS
  assignToNearestBS(users, baseStations);

  // 3. Update channel quality per user
  for (const u of users) {
    const bs = baseStations[u.bsId];
    const dist = Math.hypot(u.pos.x - bs.pos.x, u.pos.y - bs.pos.y);
    u.channelMag = effectiveChannelMag(dist, refDist, config.pathLossExp);
    u.snr = magToSnrDb(u.channelMag, config.snrDb);
  }

  // 4. GAN training step
  if (appState.gan.isTraining) {
    const steps = appState.gan.speed;
    ganSim.step(steps);
    // sync state for rendering
    appState.gan.epoch    = ganSim.epoch;
    appState.gan.gLoss    = [...ganSim.gLoss];
    appState.gan.dLoss    = [...ganSim.dLoss];
    appState.gan.realMags = [...ganSim.realMags];
    appState.gan.fakeMags = [...ganSim.fakeMags];
  }

  // 5. Render all panels
  render(ctx, appState, ganSim, appState.time);

  // 6. Update top-bar metrics (every ~10 frames to save DOM ops)
  if (Math.round(appState.time * 60) % 10 === 0) {
    updateTopMetrics(
      document.getElementById('top-metrics')!,
      appState,
      ganSim
    );
  }

  requestAnimationFrame(tick);
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  resizeCanvas();
});

init();
requestAnimationFrame((t) => {
  lastTime = t;
  requestAnimationFrame(tick);
});
