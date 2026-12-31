/** Tutorial steps, side jobs, and a road GPS. */

export const GUIDE = [
  { id: 'sprint', text: '教程 1/4 · 移动过去。Shift 冲刺，空格或双击摇杆跳。', x: 0, z: 58, r: 8 },
  { id: 'car', text: '教程 2/4 · 靠近路边的车，按 F 上车。', x: 4, z: 40, r: 9, until: 'vehicle' },
  { id: 'drive', text: '教程 3/4 · 跟着黄线，把车开到任务终端。', x: 58, z: 0, r: 9 },
  { id: 'job', text: '教程 4/4 · 按 E。然后按 M 接任务，或去 ATM、竞速、出租。', x: 58, z: 0, r: 7, until: 'interact' },
];

export const MOTO = {
  time: 78,
  timePhone: 108,
  prize: 1600,
  orng: 180,
  r: 9,
  rPhone: 13,
  stops: [
    { x: 358, z: 196 },
    { x: 412, z: 12 },
    { x: -58, z: -174 },
  ],
};

export const MEME = {
  x: 116,
  z: 48,
  r: 7,
  rPhone: 11,
  stops: [
    { x: 6, z: 31 },
    { x: -42, z: 22 },
  ],
  rStop: 8,
  rStopPhone: 12,
  time: 70,
  timePhone: 95,
  prize: 1400,
  orng: 160,
  cool: 32,
};

export const HEIST = {
  x: 28,
  z: -112,
  r: 6,
  rPhone: 9,
  crack: 8,
  crackPhone: 6,
  escape: 70,
  escapePhone: 95,
  drop: { x: 0, z: -58, r: 8, rPhone: 12 },
  car: { x: 42, z: -116, yaw: Math.PI / 2 },
  prize: 2200,
  orng: 240,
  stars: 3,
  missMax: 3,
  scout: [
    { id: 'cam', name: '侧门摄像头', x: 24, z: -104 },
    { id: 'alley', name: '后门巷', x: 36, z: -124 },
    { id: 'dock', name: '黄车停靠', x: 42, z: -116 },
  ],
};

export const ACTIVITIES = [
  { id: 'atm-west', kind: 'atm', name: '西区加密 ATM', x: -96, z: 36, r: 3.4 },
  { id: 'atm-beach', kind: 'atm', name: '海滩 ATM', x: 148, z: 206, r: 3.4 },
  { id: 'race', kind: 'race', track: 'neon', name: '地下赛 · 霓虹环线', x: 116, z: 0, r: 9 },
  { id: 'race-beach', kind: 'race', track: 'beach', name: '地下赛 · 海滩折返', x: -150, z: 196, r: 9 },
  { id: 'race-chain', kind: 'race', track: 'chain', name: '链上竞速', x: 0, z: 74, r: 7 },
  { id: 'race-zero', kind: 'race', track: 'zero', name: '归零高速', x: -400, z: -250, r: 11, rPhone: 16 },
  { id: 'race-liq', kind: 'race', track: 'liqrace', name: '清算赛道', x: -116, z: 58, r: 9, rPhone: 13 },
  { id: 'race-gas', kind: 'race', track: 'gas', name: 'Gas War 冲刺', x: -174, z: 116, r: 9, rPhone: 13 },
  { id: 'taxi', kind: 'taxi', name: '夜班出租', x: -28, z: 34, r: 4.5, drop: { x: 120, z: 214 } },
  { id: 'stunt', kind: 'stunt', name: '高速特技门', x: 240, z: -250, r: 10 },
  { id: 'guns', kind: 'guns', name: '武器店', x: 112, z: 52, r: 4.2 },
  { id: 'clothes', kind: 'clothes', name: '服装店', x: -42, z: 86, r: 4.2 },
  { id: 'gallery', kind: 'gallery', name: 'NFT 画廊', x: 64, z: -96, r: 4.4 },
  { id: 'photo-beach', kind: 'photo', name: '海滩街拍', x: 320, z: 280, r: 7 },
  { id: 'liq-desk', kind: 'liq', name: '爆仓追缴', x: -108, z: 18, r: 6 },
  { id: 'seed-desk', kind: 'seed', name: '种子押运', x: 168, z: -88, r: 7 },
  { id: 'rug-desk', kind: 'rug', name: '跑路出海', x: -174, z: 150, r: 8 },
  { id: 'heist-cold', kind: 'heist', name: '冷柜金库', x: 28, z: -112, r: 6, rPhone: 9 },
  { id: 'moto-drop', kind: 'moto', name: '空投快递', x: 58, z: 58, r: 7, rPhone: 11 },
  { id: 'meme-shout', kind: 'meme', name: '午夜喊单', x: 116, z: 48, r: 7, rPhone: 11 },
  { id: 'salvage-dock', kind: 'salvage', name: '公海空投打捞', x: 280, z: 338, r: 9, rPhone: 13 },
  { id: 'arb-desk', kind: 'arb', name: '跨所闪贷搬砖', x: 10, z: 46, r: 7, rPhone: 11 },
  { id: 'nye-desk', kind: 'nye', name: '跨年行情', x: -16, z: 48, r: 7, rPhone: 11 },
];

const DAILY = [
  { id: 'coins', name: '捡 3 枚路边硬币', need: 3 },
  { id: 'atm', name: '用一次加密 ATM', need: 1 },
  { id: 'race', name: '跑完一场街头竞速', need: 1 },
];

export function dailyFor(day) {
  let hash = 0;
  for (let i = 0; i < day.length; i += 1) hash = (hash * 33 + day.charCodeAt(i)) >>> 0;
  return { ...DAILY[hash % DAILY.length], day, have: 0 };
}

export function levelFromRep(rep) {
  return 1 + Math.floor(Math.max(0, rep) / 80);
}

function buildGraph(roads) {
  const pos = new Map();
  const next = new Map();
  const keyOf = (x, z) => `${Math.round(x)}:${Math.round(z)}`;
  const join = (a, b) => {
    if (!a || !b || a === b) return;
    const pa = pos.get(a);
    const pb = pos.get(b);
    const w = Math.hypot(pb.x - pa.x, pb.z - pa.z) || 1;
    if (!next.has(a)) next.set(a, []);
    if (!next.has(b)) next.set(b, []);
    next.get(a).push({ to: b, w });
    next.get(b).push({ to: a, w });
  };
  const cuts = roads.map((seg) => {
    const list = [
      { t: 0, x: seg.ax, z: seg.az },
      { t: 1, x: seg.bx, z: seg.bz },
    ];
    return list;
  });
  for (let i = 0; i < roads.length; i += 1) {
    const a = roads[i];
    const dax = a.bx - a.ax;
    const daz = a.bz - a.az;
    for (let j = i + 1; j < roads.length; j += 1) {
      const b = roads[j];
      const dbx = b.bx - b.ax;
      const dbz = b.bz - b.az;
      const den = dax * dbz - daz * dbx;
      if (Math.abs(den) < 1e-4) continue;
      const dx = b.ax - a.ax;
      const dz = b.az - a.az;
      const ta = (dx * dbz - dz * dbx) / den;
      const tb = (dx * daz - dz * dax) / den;
      if (ta < -0.02 || ta > 1.02 || tb < -0.02 || tb > 1.02) continue;
      const x = a.ax + dax * ta;
      const z = a.az + daz * ta;
      cuts[i].push({ t: Math.min(1, Math.max(0, ta)), x, z });
      cuts[j].push({ t: Math.min(1, Math.max(0, tb)), x, z });
    }
  }
  cuts.forEach((list) => {
    list.sort((p, q) => p.t - q.t);
    const keys = [];
    for (const point of list) {
      const key = keyOf(point.x, point.z);
      if (!pos.has(key)) pos.set(key, { x: point.x, z: point.z });
      if (keys[keys.length - 1] !== key) keys.push(key);
    }
    for (let i = 1; i < keys.length; i += 1) join(keys[i - 1], keys[i]);
  });
  return { pos, next };
}

function nearest(graph, x, z) {
  let best = null;
  let bestD = Infinity;
  for (const [key, p] of graph.pos) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = key;
    }
  }
  return best;
}

export function routeOnRoads(roads, ax, az, bx, bz) {
  if (!roads?.length) return [];
  if (!roads.gpsGraph) roads.gpsGraph = buildGraph(roads);
  const graph = roads.gpsGraph;
  const start = nearest(graph, ax, az);
  const goal = nearest(graph, bx, bz);
  if (!start || !goal) return [];
  const points = [];
  if (start === goal) {
    points.push(graph.pos.get(goal));
  } else {
    const goalPos = graph.pos.get(goal);
    const open = [start];
    const came = new Map();
    const score = new Map([[start, 0]]);
    const guess = new Map([[start, Math.hypot(graph.pos.get(start).x - goalPos.x, graph.pos.get(start).z - goalPos.z)]]);
    const seen = new Set();
    let guard = 0;
    while (open.length && guard < 800) {
      guard += 1;
      open.sort((a, b) => (guess.get(a) || 0) - (guess.get(b) || 0));
      const cur = open.shift();
      if (cur === goal) break;
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const edge of graph.next.get(cur) || []) {
        const nextScore = (score.get(cur) || 0) + edge.w;
        if (nextScore >= (score.get(edge.to) ?? Infinity)) continue;
        came.set(edge.to, cur);
        score.set(edge.to, nextScore);
        const p = graph.pos.get(edge.to);
        guess.set(edge.to, nextScore + Math.hypot(p.x - goalPos.x, p.z - goalPos.z));
        open.push(edge.to);
      }
    }
    if (!came.has(goal)) return [];
    const keys = [goal];
    let walk = goal;
    while (came.has(walk) && keys.length < 80) {
      walk = came.get(walk);
      keys.push(walk);
      if (walk === start) break;
    }
    keys.reverse();
    for (const key of keys) points.push(graph.pos.get(key));
  }
  if (!points.length) return [];
  const first = points[0];
  const last = points[points.length - 1];
  if (Math.hypot(ax - first.x, az - first.z) < 48) points.unshift({ x: ax, z: az });
  if (Math.hypot(bx - last.x, bz - last.z) < 48) points.push({ x: bx, z: bz });
  return points;
}

export function sampleRoute(points, step = 12) {
  const out = [];
  if (!points || points.length < 2) return out;
  let acc = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.05) continue;
    let walked = 0;
    while (walked < len) {
      const need = step - acc;
      if (walked + need <= len) {
        walked += need;
        acc = 0;
        const u = walked / len;
        out.push({
          x: a.x + (b.x - a.x) * u,
          z: a.z + (b.z - a.z) * u,
          yaw: Math.atan2(b.x - a.x, b.z - a.z),
        });
      } else {
        acc += len - walked;
        break;
      }
    }
  }
  return out;
}
