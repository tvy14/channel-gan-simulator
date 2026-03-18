// Rayleigh fading channel model
// h = h_r + j*h_i where h_r, h_i ~ N(0, 0.5)
// |h| follows Rayleigh distribution with sigma = 1/sqrt(2)

export function gaussianRandom(mu = 0, sigma = 1): number {
  const u1 = Math.random() || 1e-10;
  const u2 = Math.random();
  return mu + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Sample a Rayleigh-faded complex channel coefficient */
export function rayleighChannel(): { real: number; imag: number; mag: number } {
  const hr = gaussianRandom(0, Math.SQRT1_2); // sigma = 1/sqrt(2)
  const hi = gaussianRandom(0, Math.SQRT1_2);
  return { real: hr, imag: hi, mag: Math.sqrt(hr * hr + hi * hi) };
}

/**
 * Path loss (linear) using log-distance model.
 * @param dist  distance in pixels
 * @param refDist reference distance in pixels
 * @param gamma path-loss exponent (2=free-space, 3-4=urban)
 */
export function pathLoss(dist: number, refDist: number, gamma: number): number {
  const d = Math.max(dist, refDist);
  return Math.pow(refDist / d, gamma);
}

/**
 * Effective channel magnitude: path-loss × Rayleigh fading.
 * Returns |h_eff| in linear scale.
 */
export function effectiveChannelMag(
  dist: number,
  refDist: number,
  gamma: number
): number {
  const { mag } = rayleighChannel();
  return pathLoss(dist, refDist, gamma) * mag;
}

/** Convert linear channel magnitude to received SNR in dB */
export function magToSnrDb(mag: number, txSnrDb: number): number {
  return txSnrDb + 20 * Math.log10(Math.max(mag, 1e-9));
}

/** Quality label for coloring */
export function snrQuality(snrDb: number): 'good' | 'ok' | 'poor' {
  if (snrDb > 15) return 'good';
  if (snrDb > 5) return 'ok';
  return 'poor';
}

export const QUALITY_COLOR: Record<string, string> = {
  good: '#3fb950',
  ok:   '#d29922',
  poor: '#f85149',
};
