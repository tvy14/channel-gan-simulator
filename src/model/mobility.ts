// Random Waypoint (RWP) mobility model
// Each user moves toward a random target at random speed.
// On arrival, a new random target is chosen (pause time = 0).

import { Vec2, User, BaseStation } from '../types';

const TRAIL_LEN = 12;

export function makeUser(
  id: number,
  bsId: number,
  bounds: { w: number; h: number }
): User {
  const pos: Vec2 = { x: Math.random() * bounds.w, y: Math.random() * bounds.h };
  return {
    id,
    pos: { ...pos },
    target: randomPoint(bounds),
    speed: 20 + Math.random() * 40,   // base pixels/s (scaled by config.mobilitySpeed)
    bsId,
    channelMag: 1,
    snr: 0,
    trail: [{ ...pos }],
  };
}

export function randomPoint(bounds: { w: number; h: number }): Vec2 {
  return { x: Math.random() * bounds.w, y: Math.random() * bounds.h };
}

/** Advance user position by dt seconds. Returns distance moved. */
export function stepUser(
  u: User,
  dt: number,
  speedMul: number,
  bounds: { w: number; h: number }
): number {
  const dx = u.target.x - u.pos.x;
  const dy = u.target.y - u.pos.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const v = u.speed * speedMul;
  const step = v * dt;

  if (dist <= step || dist < 2) {
    // arrived — pick new waypoint
    u.pos = { ...u.target };
    u.target = randomPoint(bounds);
  } else {
    u.pos.x += (dx / dist) * step;
    u.pos.y += (dy / dist) * step;
  }

  // update trail
  u.trail.push({ ...u.pos });
  if (u.trail.length > TRAIL_LEN) u.trail.shift();

  return Math.min(step, dist);
}

/** Re-assign each user to the nearest base station */
export function assignToNearestBS(
  users: User[],
  baseStations: BaseStation[]
): void {
  for (const u of users) {
    let best = 0;
    let bestDist = Infinity;
    for (const bs of baseStations) {
      const d = Math.hypot(u.pos.x - bs.pos.x, u.pos.y - bs.pos.y);
      if (d < bestDist) { bestDist = d; best = bs.id; }
    }
    u.bsId = best;
  }
}
