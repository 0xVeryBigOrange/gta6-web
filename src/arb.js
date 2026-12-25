/** Cross-exchange flash-loan runs. Missing save fields stay at zero. */

export const ARB_NODES = [
  { id: 'cex', name: '橙子交易所', x: 0, z: 58 },
  { id: 'okx', name: '欧意夜市', x: 116, z: 68 },
  { id: 'shell', name: '币贝壳', x: -104, z: 16 },
  { id: 'cold', name: '冷柜所', x: 18, z: -104 },
  { id: 'dex', name: '地下黑池', x: 72, z: -88 },
  { id: 'beach', name: '海滩流动性', x: 168, z: 214 },
];

export const ARB = {
  desk: { id: 'arb-desk', kind: 'arb', name: '跨所闪贷搬砖', x: 10, z: 46, r: 7, rPhone: 11 },
  hold: 2.4,
  holdPhone: 1.8,
  window: 58,
  windowPhone: 78,
  startSpread: 8.6,
  gas: 40,
  cool: 16,
  minSpan: 70,
};

export function readArbRuns(raw) {
  const n = Math.round(Number(raw) || 0);
  return n > 0 ? n : 0;
}

export function nodeById(id) {
  return ARB_NODES.find((item) => item.id === id) || ARB_NODES[0];
}

export function pickRoute(rng = Math.random) {
  const nodes = ARB_NODES;
  for (let i = 0; i < 16; i += 1) {
    const a = nodes[Math.floor(rng() * nodes.length)];
    const b = nodes[Math.floor(rng() * nodes.length)];
    if (!a || !b || a.id === b.id) continue;
    if (Math.hypot(a.x - b.x, a.z - b.z) < ARB.minSpan) continue;
    return { from: a, to: b };
  }
  return { from: ARB_NODES[0], to: ARB_NODES[4] };
}

export function spreadNow(left, total, start = ARB.startSpread) {
  const span = Math.max(0.001, total || 1);
  const t = Math.max(0, Math.min(1, (left || 0) / span));
  return Math.max(0, start * t);
}

export function arbPayout({ spread, start = ARB.startSpread, left, total, bike = false, tuned = 0 }) {
  const live = Math.max(0, spread || 0);
  const base = Math.max(0.001, start || ARB.startSpread);
  const speed = 0.55 + 0.45 * Math.max(0, Math.min(1, (left || 0) / Math.max(0.001, total || 1)));
  const ride = bike ? 1.18 : 1;
  const tune = 1 + Math.max(0, Math.min(4, tuned || 0)) * 0.08;
  return Math.max(120, Math.round(980 * (live / base) * speed * ride * tune));
}

export function rideReady(vehicle) {
  return !!(vehicle && (vehicle.kind === 'car' || vehicle.kind === 'bike'));
}

export function tuneLevel(customs) {
  return (Number(customs?.engine) || 0) + (Number(customs?.nitro) || 0);
}
