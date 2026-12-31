/** New Year market run. Missing save fields stay at zero. */

export const NYE = {
  desk: { id: 'nye-desk', kind: 'nye', name: '跨年行情', x: -16, z: 48, r: 7, rPhone: 11 },
  bell: { x: 0, z: 58, r: 8, rPhone: 12 },
  drop: { x: 58, z: 22, r: 8, rPhone: 12, name: '跨年空投' },
  back: { x: 168, z: 214, r: 9, rPhone: 13 },
  hold: 5.2,
  holdPhone: 4,
  window: 68,
  windowPhone: 92,
  prize: 1600,
  orng: 220,
  cool: 18,
};

export function readNyeRuns(raw) {
  const n = Math.round(Number(raw) || 0);
  return n > 0 ? n : 0;
}
