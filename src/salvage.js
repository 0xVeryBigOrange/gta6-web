/** Beach dock speedboat and the repeatable open-sea salvage run. */

export const BEACH_DOCK = { x: 280, z: 338, r: 9, rPhone: 13, name: '海滨码头' };

export const BEACH_BOAT = { x: 280, z: 408, yaw: 0 };

export const SALVAGE = {
  life: 90,
  lifePhone: 125,
  reach: 10,
  reachPhone: 16,
  usd: 1200,
  orng: 420,
  spots: [
    { x: 150, z: 432, name: '冷钱包浮标' },
    { x: 36, z: 486, name: '链上空投' },
    { x: 214, z: 512, name: '冷钱包浮标' },
    { x: 348, z: 448, name: '链上空投' },
  ],
};

export function readSalvageBest(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 && n < 600 ? n : 0;
}
