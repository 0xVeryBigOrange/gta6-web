/** Repeatable rug-pull getaway. The live run is not saved; stats.rugs counts handoffs. */

export const RUG_EDGE = { x: -174, z: 174, r: 16, name: '码头路口' };
export const RUG_DOCK = { x: -300, z: 250.5, name: '港口快艇' };
export const RUG_BUOY = { x: -480, z: 420, name: '外海交接' };

export const RUG_STARTS = [
  { x: 0, z: 58 },
  { x: 58, z: 116 },
  { x: -58, z: 0 },
  { x: 116, z: 58 },
  { x: 0, z: -58 },
  { x: -116, z: 58 },
  { x: 174, z: 116 },
  { x: 58, z: 0 },
];

export function pickRugStart(rng, here) {
  const scored = RUG_STARTS.map((spot) => ({
    spot,
    d: Math.hypot(spot.x - here.x, spot.z - here.z),
  })).filter((item) => item.d > 36);
  const band = scored.filter((item) => item.d > 50 && item.d < 210);
  const pool = band.length ? band : scored;
  if (!pool.length) return RUG_STARTS[Math.floor(rng() * RUG_STARTS.length)];
  return pool[Math.floor(rng() * pool.length)].spot;
}
