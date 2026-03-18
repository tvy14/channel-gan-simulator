// Simulated GAN training dynamics for educational visualization.
//
// The real channel |h| follows a Rayleigh distribution with sigma=1/sqrt(2).
// At epoch 0: Generator outputs ~|Gaussian| (wrong distribution).
// At epoch→∞: Generator converges to Rayleigh (correct distribution).
//
// Loss dynamics (standard GAN cross-entropy):
//   Nash equilibrium → D_loss = G_loss = log(2) ≈ 0.693
//   D_loss: starts low (easy to discriminate), rises to 0.693
//   G_loss: starts high (generator is terrible), drops to 0.693

import { gaussianRandom } from './channel';

const MAX_HISTORY = 200;
const EQUIL = Math.log(2); // ≈ 0.693

export class GANSimulator {
  epoch = 0;
  gLoss: number[] = [];
  dLoss: number[] = [];
  realMags: number[] = [];
  fakeMags: number[] = [];

  private push<T>(arr: T[], val: T, max: number): void {
    arr.push(val);
    if (arr.length > max) arr.shift();
  }

  /** Run `steps` training epochs */
  step(steps: number): void {
    for (let i = 0; i < steps; i++) {
      this.epoch++;
      const t = Math.min(this.epoch / 600, 1); // progress 0→1

      // D loss: starts at 0.35 (easy to fool), rises to log(2)
      const dL = EQUIL - (EQUIL - 0.35) * Math.exp(-t * 5)
        + gaussianRandom(0, 0.018);
      // G loss: starts at 2.5, drops toward log(2)
      const gL = EQUIL + (2.5 - EQUIL) * Math.exp(-t * 3)
        + gaussianRandom(0, 0.04);

      this.push(this.dLoss, Math.max(0.05, dL), MAX_HISTORY);
      this.push(this.gLoss, Math.max(0.05, gL), MAX_HISTORY);

      // Collect samples every 5 steps
      if (this.epoch % 5 === 0) {
        this.push(this.realMags, rayleighMag(), 80);
        this.push(this.fakeMags, this.fakeMag(t), 80);
      }
    }
  }

  /** Generator output: blends |Gaussian| → Rayleigh as training progresses */
  fakeMag(t = this.progress): number {
    const rayleigh = rayleighMag();
    const gaussian = Math.abs(gaussianRandom(0, 0.6));
    // Add extra noise early in training (generator not yet collapsed)
    const noise = gaussianRandom(0, 0.15 * (1 - t));
    return Math.max(0, (1 - t) * gaussian + t * rayleigh + noise);
  }

  get progress(): number { return Math.min(this.epoch / 600, 1); }

  get phaseLabel(): string {
    const t = this.progress;
    if (t < 0.15) return 'Early Training — Generator outputs noise';
    if (t < 0.40) return 'Mid Training — Learning channel statistics';
    if (t < 0.75) return 'Late Training — Distributions converging';
    return 'Converged — Generator ≈ Real Rayleigh Channel';
  }

  get phaseColor(): string {
    const t = this.progress;
    if (t < 0.15) return '#f85149';
    if (t < 0.40) return '#d29922';
    if (t < 0.75) return '#58a6ff';
    return '#3fb950';
  }

  reset(): void {
    this.epoch = 0;
    this.gLoss = [];
    this.dLoss = [];
    this.realMags = [];
    this.fakeMags = [];
  }
}

/** True Rayleigh sample: |h| where h_r,h_i ~ N(0,1/sqrt(2)) */
function rayleighMag(): number {
  const hr = gaussianRandom(0, Math.SQRT1_2);
  const hi = gaussianRandom(0, Math.SQRT1_2);
  return Math.sqrt(hr * hr + hi * hi);
}
