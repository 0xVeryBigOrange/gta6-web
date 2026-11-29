import { COINS, inWater } from './config.js';

/** Repeatable street hails. The beach taxi stand stays a one-shot. */
export const PASSENGERS = [
  {
    id: 'shout',
    name: '喊单客',
    line: '去币安娜，K 线要绿',
    pack: 'suit',
    dest: { x: 0, z: 58, name: '币安娜' },
    pay: 380,
    tip: { coin: 'ORNG', amount: 80 },
    heat: 0,
  },
  {
    id: 'miner',
    name: '矿工',
    line: '哈希矿场，机器还开着',
    pack: 'worker',
    dest: { x: 280, z: 40, name: '哈希矿场' },
    pay: 520,
    tip: { coin: 'HASH', amount: 80 },
    heat: 0,
  },
  {
    id: 'rug',
    name: '跑路项目方',
    line: '机场，越快越好',
    pack: 'casual2',
    dest: { x: -500, z: -390, name: '机场' },
    pay: 900,
    tip: { coin: 'JPEG', amount: 6 },
    heat: 1,
  },
  {
    id: 'cold',
    name: '冷钱包客户',
    line: '冷柜所，别问箱子里是什么',
    pack: 'classy',
    dest: { x: 8, z: -100, name: '冷柜所' },
    pay: 460,
    tip: { coin: 'VICE', amount: 4 },
    heat: 0,
  },
  {
    id: 'kol',
    name: '海滩 KOL',
    line: '海滩公寓，要赶直播',
    pack: 'suitf',
    dest: { x: 120, z: 214, name: '海滩公寓' },
    pay: 640,
    tip: { coin: 'PEEL', amount: 8000 },
    heat: 0,
  },
];

export function passengerById(id) {
  return PASSENGERS.find((item) => item.id === id) || null;
}

export function pickPassenger(rng, lastId) {
  const pool = PASSENGERS.filter((item) => item.id !== lastId);
  const list = pool.length ? pool : PASSENGERS;
  return list[Math.floor(rng() * list.length)];
}

/** Cash fare. Missing pickup point pays the base only. */
export function farePay(passenger, fromX, fromZ) {
  const hop = Math.hypot(passenger.dest.x - (Number(fromX) || 0), passenger.dest.z - (Number(fromZ) || 0));
  return passenger.pay + Math.min(480, Math.round(hop * 0.45));
}

export function tipLabel(tip) {
  const coin = COINS.find((item) => item.id === tip?.coin);
  return { coin, name: coin?.name || tip?.coin || '', amount: tip?.amount || 0 };
}

/**
 * Only an in-progress drop is stored. A missing field, a hail, or an unknown id
 * means there is no fare.
 */
export function readFare(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const passenger = passengerById(raw.id);
  if (!passenger) return null;
  const fromX = Number(raw.fromX);
  const fromZ = Number(raw.fromZ);
  return {
    id: passenger.id,
    name: passenger.name,
    line: passenger.line,
    dest: passenger.dest,
    pay: passenger.pay,
    tip: passenger.tip,
    heat: passenger.heat || 0,
    phase: 'drop',
    fromX: Number.isFinite(fromX) ? fromX : passenger.dest.x,
    fromZ: Number.isFinite(fromZ) ? fromZ : passenger.dest.z,
  };
}

export function ridingFare(vehicle) {
  return !!vehicle && (vehicle.kind === 'car' || vehicle.kind === 'bike') && vehicle.y < 3;
}

/** Sidewalk ahead of the car. Returns null when the street has nowhere to stand. */
export function hailSpot(game) {
  const here = game.focus();
  const yaw = game.vehicle?.yaw || 0;
  const aimX = here.x + Math.sin(yaw) * 58;
  const aimZ = here.z + Math.cos(yaw) * 58;
  const roads = game.world?.roads || [];
  let best = null;
  let bestScore = Infinity;
  for (const seg of roads) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 36) continue;
    const t = ((aimX - seg.ax) * dx + (aimZ - seg.az) * dz) / len2;
    if (t < 0.12 || t > 0.88) continue;
    const px = seg.ax + dx * t;
    const pz = seg.az + dz * t;
    const len = Math.sqrt(len2);
    const nx = -dz / len;
    const nz = dx / len;
    for (const side of [1, -1]) {
      const x = px + nx * side * ((seg.half || 4) + 2.6);
      const z = pz + nz * side * ((seg.half || 4) + 2.6);
      if (x < -560 || x > 540 || z < -500 || z > 520) continue;
      if (inWater(x, z)) continue;
      if (game.world.blocked(x, z, 0.5, 'walk')) continue;
      const from = Math.hypot(x - here.x, z - here.z);
      if (from < 26 || from > 96) continue;
      const score = Math.hypot(x - aimX, z - aimZ);
      if (score < bestScore) {
        bestScore = score;
        best = { x, z, yaw: Math.atan2(here.x - x, here.z - z) };
      }
    }
  }
  return best;
}
