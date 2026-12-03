/** Repeatable seed-phrase convoy. The live run is not saved; stats.seeds counts deliveries. */

import { SPOTS } from './config.js';

export const SEED_DROP = { x: SPOTS.safehouse.x, z: SPOTS.safehouse.z, r: 11, name: '安全屋' };
export const SEED_RUN = { x: SPOTS.airport.x, z: SPOTS.airport.z, r: 22 };

export const SEED_STARTS = [
  { x: 80, z: -40 },
  { x: 40, z: -120 },
  { x: -40, z: -80 },
  { x: 120, z: -160 },
  { x: -80, z: -40 },
  { x: 200, z: -80 },
  { x: -20, z: -160 },
  { x: 160, z: -40 },
];

export function pickSeedStart(rng, here) {
  const scored = SEED_STARTS.map((spot) => ({
    spot,
    d: Math.hypot(spot.x - here.x, spot.z - here.z),
  })).filter((item) => item.d > 40);
  const band = scored.filter((item) => item.d > 55 && item.d < 190);
  const pool = band.length ? band : scored;
  if (!pool.length) return SEED_STARTS[Math.floor(rng() * SEED_STARTS.length)];
  return pool[Math.floor(rng() * pool.length)].spot;
}
