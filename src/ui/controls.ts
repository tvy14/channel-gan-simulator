import { SimState } from '../types';
import { GANSimulator } from '../model/gan';
import { rebuildUsers } from '../state/simState';

interface Callbacks {
  onReset: () => void;
  onToggleTraining: () => void;
  onResetGAN: () => void;
}

export function buildControls(
  container: HTMLElement,
  state: SimState,
  gan: GANSimulator,
  cb: Callbacks
): void {
  container.innerHTML = '';

  function section(title: string): HTMLElement {
    const div = document.createElement('div');
    div.className = 'ctrl-section';
    const h = document.createElement('h3');
    h.textContent = title;
    div.appendChild(h);
    container.appendChild(div);
    return div;
  }

  function slider(
    parent: HTMLElement,
    labelText: string,
    min: number, max: number, step: number, value: number,
    fmt: (v: number) => string,
    onChange: (v: number) => void
  ): void {
    const row = document.createElement('div');
    row.className = 'ctrl-row';
    const lbl = document.createElement('label');
    const valSpan = document.createElement('span');
    valSpan.textContent = fmt(value);
    lbl.appendChild(document.createTextNode(labelText));
    lbl.appendChild(valSpan);
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', () => {
      const v = parseFloat(inp.value);
      valSpan.textContent = fmt(v);
      onChange(v);
    });
    row.appendChild(lbl);
    row.appendChild(inp);
    parent.appendChild(row);
  }

  function btn(parent: HTMLElement, text: string, cls: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = text;
    b.addEventListener('click', onClick);
    parent.appendChild(b);
    return b;
  }

  // ── Network section
  const net = section('Network');

  slider(net, 'Users', 5, 60, 1, state.config.numUsers, v => `${v}`, v => {
    state.config.numUsers = v;
    rebuildUsers(state);
  });
  slider(net, 'Tx SNR', 0, 40, 1, state.config.snrDb, v => `${v} dB`, v => {
    state.config.snrDb = v;
  });
  slider(net, 'Path-loss γ', 2.0, 5.0, 0.1, state.config.pathLossExp, v => v.toFixed(1), v => {
    state.config.pathLossExp = v;
  });

  // Legend
  const legDiv = document.createElement('div');
  legDiv.style.display = 'flex';
  legDiv.style.flexDirection = 'column';
  legDiv.style.gap = '4px';
  legDiv.style.marginTop = '4px';
  [
    ['#3fb950', 'Good  (> 15 dB)'],
    ['#d29922', 'OK    (5–15 dB)'],
    ['#f85149', 'Poor  (< 5 dB)'],
  ].forEach(([col, lbl]) => {
    const r = document.createElement('div');
    r.className = 'legend-row';
    const dot = document.createElement('div');
    dot.className = 'legend-dot';
    dot.style.background = col;
    r.appendChild(dot);
    r.appendChild(document.createTextNode(lbl));
    legDiv.appendChild(r);
  });
  net.appendChild(legDiv);

  // ── Mobility section
  const mob = section('User Mobility (RWP)');
  slider(mob, 'Speed', 0.1, 5.0, 0.1, state.config.mobilitySpeed, v => `${v.toFixed(1)}×`, v => {
    state.config.mobilitySpeed = v;
  });

  const mobInfo = document.createElement('div');
  mobInfo.style.fontSize = '0.68rem';
  mobInfo.style.color = '#8b949e';
  mobInfo.style.lineHeight = '1.4';
  mobInfo.textContent = 'Random Waypoint: users pick random targets and move at constant speed. Channel quality updates as distance changes.';
  mob.appendChild(mobInfo);

  // ── GAN section
  const ganSec = section('GAN Training');

  slider(ganSec, 'Training speed', 1, 20, 1, state.config.ganSpeed, v => `${v} ep/f`, v => {
    state.config.ganSpeed = v;
    gan; // accessed via closure in main.ts tick
    state.gan.speed = v;
  });

  const ganInfo = document.createElement('div');
  ganInfo.style.fontSize = '0.68rem';
  ganInfo.style.color = '#8b949e';
  ganInfo.style.lineHeight = '1.4';
  ganInfo.innerHTML = '<b style="color:#f0883e">G</b> tries to fool <b style="color:#f85149">D</b>. At Nash equilibrium both losses → log(2)≈0.693. Histogram shows generated |h| converging to real Rayleigh distribution.';
  ganSec.appendChild(ganInfo);

  const btnRow1 = document.createElement('div');
  btnRow1.className = 'btn-row';
  let trainBtn: HTMLButtonElement;
  trainBtn = btn(btnRow1, '⏸ Pause Training', 'primary', () => {
    state.gan.isTraining = !state.gan.isTraining;
    trainBtn.textContent = state.gan.isTraining ? '⏸ Pause Training' : '▶ Resume Training';
  });
  btn(btnRow1, '↺ Reset GAN', '', cb.onResetGAN);
  ganSec.appendChild(btnRow1);

  // ── About section
  const about = section('About');
  const aboutText = document.createElement('div');
  aboutText.style.fontSize = '0.68rem';
  aboutText.style.color = '#8b949e';
  aboutText.style.lineHeight = '1.5';
  aboutText.innerHTML =
    'Conditional GAN for wireless channel modeling.<br>' +
    'Channel h follows <b style="color:#58a6ff">Rayleigh</b> fading.<br>' +
    'Generator is conditioned on transmitted symbol x and channel state.<br>' +
    'Based on: <i>Wireless Comms. &amp; Machine Learning</i>, Ch.2.';
  about.appendChild(aboutText);

  const btnRow2 = document.createElement('div');
  btnRow2.className = 'btn-row';
  btn(btnRow2, '↺ Reset Sim', 'danger', cb.onReset);
  about.appendChild(btnRow2);
}

export function updateTopMetrics(
  el: HTMLElement,
  state: SimState,
  gan: GANSimulator
): void {
  const avgSnr = state.users.reduce((s, u) => s + u.snr, 0) / (state.users.length || 1);
  const lastG = gan.gLoss.at(-1)?.toFixed(3) ?? '–';
  const lastD = gan.dLoss.at(-1)?.toFixed(3) ?? '–';
  el.innerHTML =
    `Epoch: <span>${gan.epoch}</span>` +
    `&nbsp;&nbsp;G loss: <span style="color:#f0883e">${lastG}</span>` +
    `&nbsp;&nbsp;D loss: <span style="color:#58a6ff">${lastD}</span>` +
    `&nbsp;&nbsp;Avg SNR: <span style="color:#3fb950">${avgSnr.toFixed(1)} dB</span>` +
    `&nbsp;&nbsp;Progress: <span>${(gan.progress * 100).toFixed(0)}%</span>`;
}
