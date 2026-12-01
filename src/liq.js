/** Repeatable liquidation chase. The live run is not stored; stats.liqs remembers how many you caught. */

export const LIQ_HOME = { x: 0, z: 58, r: 13 };

export const LIQ_STARTS = [
  { x: 174, z: -48 },
  { x: -168, z: 96 },
  { x: 150, z: 140 },
  { x: 48, z: -150 },
  { x: 240, z: 28 },
  { x: -48, z: 168 },
  { x: 96, z: 96 },
  { x: -120, z: -40 },
];

export function pickLiqStart(rng, here) {
  const scored = LIQ_STARTS.map((spot) => ({
    spot,
    d: Math.hypot(spot.x - here.x, spot.z - here.z),
  })).filter((item) => item.d > 36);
  const band = scored.filter((item) => item.d > 55 && item.d < 170);
  const pool = band.length ? band : scored;
  if (!pool.length) return LIQ_STARTS[Math.floor(rng() * LIQ_STARTS.length)];
  return pool[Math.floor(rng() * pool.length)].spot;
}
