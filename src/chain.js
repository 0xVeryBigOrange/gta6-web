/** Fictional crypto city: venues, projects, and the optional save slice. */

import { COINS } from './config.js';
import { getPrices, nudgeCoin, setShockMult } from './prices.js';

export const VENUES = [
  {
    id: 'biana',
    name: '币安娜',
    blurb: '市中心主所。现货、合约、冷热钱包都能办，手续费最薄。',
    x: 0,
    z: 58,
    r: 5.2,
    fee: 0.001,
    lev: [2, 5, 10],
    desk: 'full',
  },
  {
    id: 'ouyi',
    name: '欧意夜市',
    blurb: '夜市价。只做现货，滑点大一点。',
    x: 100,
    z: 68,
    r: 5,
    fee: 0.004,
    lev: [],
    desk: 'spot',
  },
  {
    id: 'beike',
    name: '币贝壳',
    blurb: '合约摊子。杠杆给得高，爆仓也干脆。',
    x: -100,
    z: 8,
    r: 5,
    fee: 0.002,
    lev: [5, 10, 20],
    desk: 'perp',
  },
  {
    id: 'lengui',
    name: '冷柜所',
    blurb: '把热钱包倒进冷柜。冷的不会在街上被顺走。',
    x: 8,
    z: -100,
    r: 5,
    fee: 0.001,
    lev: [],
    desk: 'cold',
  },
];

export const PROJECTS = [
  {
    id: 'peel',
    name: '剥了发射台',
    kind: 'snipe',
    coin: 'PEEL',
    x: 160,
    z: 48,
    r: 6,
    blurb: 'meme 十二秒后开盘。站在圈里才抢得到底价。',
  },
  {
    id: 'juice',
    name: '橙汁桥',
    kind: 'bridge',
    coin: 'JUICE',
    x: 58,
    z: 100,
    r: 5.5,
    blurb: '按交互黑进跨链桥。监管会追过来。',
  },
  {
    id: 'jpeg',
    name: 'JPEG 馆',
    kind: 'rug',
    coin: 'JPEG',
    x: 100,
    z: -40,
    r: 5.5,
    blurb: '先在馆里听内幕，再去广告牌揭穿跑路。',
  },
  {
    id: 'mine',
    name: '哈希矿场',
    kind: 'rig',
    coin: 'HASH',
    x: 280,
    z: 40,
    r: 6,
    cost: 800,
    blurb: '买一台矿机，哈希币慢慢进热钱包。',
  },
  {
    id: 'kol',
    name: '喊单电台',
    kind: 'kol',
    x: 40,
    z: 20,
    r: 5,
    blurb: '点一个币，全城跟着冲二十五秒。',
  },
  {
    id: 'vice',
    name: '维斯链总部',
    kind: 'pump',
    coin: 'VICE',
    x: -100,
    z: -108,
    r: 5.5,
    blurb: '帮公链去路口拉盘，再回总部交差。',
  },
];

export const EXPOSE = { x: 168, z: -48, r: 5.5, name: 'JPEG 广告牌' };
export const VICE_PUMP = { x: -40, z: -40, r: 6, name: '维斯链路口' };

export const BARKS = [
  '别看 K 线，看群。',
  '热钱包别装满，街上有人专门顺这个。',
  '剥了要发射了，你站圈里没有？',
  '币安娜今天手续费像不要钱。',
  '冷柜所那排柜子，监管撬不开。',
  '维斯链又在招节点，工资发币。',
  '这车顶的字是广告，不是车牌。',
  '空投先到先得，跑慢了就归别人。',
];

export const STREET_SIGNS = [
  { text: '合约大道', x: 22, z: 14, yaw: 0.4 },
  { text: '归零路', x: -24, z: 74, yaw: 1.2 },
  { text: '燃气巷', x: 72, z: 14, yaw: 0.2 },
  { text: '冷钱包码头', x: -210, z: 214, yaw: -1.2 },
  { text: '矿工路', x: 268, z: 18, yaw: 0.6 },
];

export const BILLBOARDS = [
  { text: '币安娜', sub: '现货 · 合约', x: 8, z: 64, yaw: Math.PI, y: 4.2, w: 5.6 },
  { text: '欧意夜市', sub: '只做现货', x: 108, z: 78, yaw: Math.PI, y: 6.2, w: 6.4 },
  { text: '币贝壳', sub: '杠杆开着', x: -112, z: 20, yaw: 0.4, y: 6.4, w: 6.2 },
  { text: '冷柜所', sub: '冷的安全', x: 26, z: -112, yaw: 0, y: 5.4, w: 6 },
  { text: '剥了', sub: '即将发射', x: 168, z: 36, yaw: Math.PI, y: 5.6, w: 6.4 },
  { text: '维斯链', sub: '公链招聘', x: -112, z: -96, yaw: 0.8, y: 7.2, w: 6.6 },
  { text: '橙汁', sub: '桥还开着', x: 74, z: 112, yaw: Math.PI, y: 5.2, w: 5.8 },
  { text: 'JPEG', sub: '地板价', x: 168, z: -48, yaw: -0.4, y: 5.4, w: 6.2 },
  { text: '哈希矿场', sub: '被动收入', x: 292, z: 28, yaw: 0.5, y: 5.2, w: 6.4 },
  { text: '喊单电台', sub: '别全信', x: 48, z: 30, yaw: 0.3, y: 4.6, w: 5.4 },
];

export const KIOSKS = [
  { name: '币安娜', sub: '主所', x: 14, z: 74, color: '#f2a900' },
  { name: '欧意夜市', sub: '现货', x: 112, z: 84, color: '#3df0ff' },
  { name: '币贝壳', sub: '合约', x: -114, z: 24, color: '#ff4fad' },
  { name: '冷柜所', sub: '冷钱包', x: 26, z: -92, color: '#8aa4ff' },
  { name: '剥了', sub: '发射', x: 172, z: 36, color: '#ff4fad' },
  { name: '橙汁桥', sub: '跨链', x: 74, z: 108, color: '#7dffb3' },
  { name: 'JPEG 馆', sub: '揭穿', x: 114, z: -28, color: '#c084fc' },
  { name: '哈希矿场', sub: '矿机', x: 294, z: 28, color: '#ffe14a' },
  { name: '喊单电台', sub: 'KOL', x: 50, z: 32, color: '#ff8a1e' },
  { name: '维斯链', sub: '总部', x: -114, z: -96, color: '#3df0ff' },
];

export const LIVERIES = ['ORNG 冲', '剥了', '币安娜', '维斯链'];

export function emptyChain() {
  return {
    cold: {},
    perp: null,
    rig: 0,
    rugStep: 0,
    vice: 0,
    jobs: 0,
    snipe: 0,
    snipeCd: 0,
    channel: 0,
    kolLeft: 0,
    kolCd: 0,
    kolCoin: '',
    mug: 20,
    bark: 8,
    hash: 0,
  };
}

export function fillBal(raw) {
  const next = { ...(raw || {}) };
  for (const coin of COINS) {
    const n = Number(next[coin.id]);
    next[coin.id] = Number.isFinite(n) ? n : 0;
  }
  return next;
}

function validPerp(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!COINS.some((coin) => coin.id === raw.coin)) return null;
  if (raw.side !== 'long' && raw.side !== 'short') return null;
  const lev = Number(raw.lev);
  const margin = Number(raw.margin);
  const entry = Number(raw.entry);
  if (![2, 5, 10, 20].includes(lev)) return null;
  if (!(margin >= 50 && margin <= 50000)) return null;
  if (!(entry > 0)) return null;
  return {
    coin: raw.coin,
    side: raw.side,
    lev,
    margin,
    entry,
    venue: String(raw.venue || 'biana'),
  };
}

export function readChain(raw) {
  const chain = emptyChain();
  if (!raw || typeof raw !== 'object') return chain;
  chain.cold = fillBal(raw.cold);
  chain.perp = validPerp(raw.perp);
  chain.rig = raw.rig ? 1 : 0;
  chain.rugStep = raw.rugStep ? 1 : 0;
  chain.vice = raw.vice === 1 || raw.vice === 2 ? raw.vice : 0;
  const jobs = Number(raw.jobs);
  chain.jobs = Number.isFinite(jobs) && jobs > 0 ? Math.min(999, Math.round(jobs)) : 0;
  return chain;
}

export function chainSave(chain) {
  return {
    cold: fillBal(chain?.cold),
    perp: chain?.perp || null,
    rig: chain?.rig ? 1 : 0,
    rugStep: chain?.rugStep ? 1 : 0,
    vice: chain?.vice || 0,
    jobs: chain?.jobs || 0,
  };
}

export function venueById(id) {
  return VENUES.find((venue) => venue.id === id) || VENUES[0];
}

export function perpPnl(perp, price) {
  if (!perp || !(price > 0)) return 0;
  const move = perp.side === 'long' ? price / perp.entry - 1 : 1 - price / perp.entry;
  return perp.margin * perp.lev * move;
}

export function chainWorth(chain, prices) {
  if (!chain) return 0;
  let sum = chain.perp?.margin || 0;
  for (const coin of COINS) sum += (chain.cold?.[coin.id] || 0) * (prices[coin.id] || 0);
  return sum;
}

function near(game, spot) {
  const here = game.focus();
  const dx = here.x - spot.x;
  const dz = here.z - spot.z;
  return dx * dx + dz * dz <= spot.r * spot.r;
}

export function chainPrompt(game) {
  const chain = game.chain;
  if (!chain) return '';
  if (chain.channel > 0) return `黑桥中，留在橙汁桥上 · ${Math.ceil(chain.channel)}s`;
  if (chain.snipe > 0) return `剥了倒计时 ${Math.ceil(chain.snipe)} 秒，别走出圈`;
  for (const venue of VENUES) {
    if (near(game, venue)) return `按 E 进入${venue.name}`;
  }
  if (chain.vice === 1 && near(game, VICE_PUMP)) return '按 E 给维斯链拉盘';
  if (chain.rugStep === 1 && near(game, EXPOSE)) return '按 E 揭穿 JPEG 跑路';
  for (const project of PROJECTS) {
    if (near(game, project)) return `按 E · ${project.name}`;
  }
  return '';
}

export function chainMarker(game) {
  const chain = game.chain;
  if (!chain) return null;
  if (chain.snipe > 0) {
    const spot = PROJECTS.find((item) => item.id === 'peel');
    return { ...spot, text: `剥了发射 · 留在圈里 · ${Math.ceil(chain.snipe)}s` };
  }
  if (chain.channel > 0) {
    const spot = PROJECTS.find((item) => item.id === 'juice');
    return { ...spot, text: `橙汁桥 · 别走开 · ${Math.ceil(chain.channel)}s` };
  }
  if (chain.vice === 1) return { ...VICE_PUMP, text: '维斯链 · 去路口拉盘' };
  if (chain.vice === 2) {
    const spot = PROJECTS.find((item) => item.id === 'vice');
    return { ...spot, text: '维斯链 · 回总部交差' };
  }
  if (chain.rugStep === 1) return { ...EXPOSE, text: 'JPEG · 去广告牌揭穿跑路' };
  return null;
}

function credit(game, text) {
  game.chain.jobs += 1;
  game.rep += 12;
  game.walletSig = '';
  game.audio?.success?.();
  game.ui.toast(text);
  game.pushPrices();
  game.save();
}

function finishSnipe(game) {
  const chain = game.chain;
  chain.snipe = 0;
  chain.snipeCd = 45;
  const spot = PROJECTS.find((item) => item.id === 'peel');
  if (!near(game, spot)) {
    game.ui.toast('开盘了，你不在圈里，底价被别人抢走');
    nudgeCoin('PEEL', 1.8);
    game.pushPrices();
    return;
  }
  const price = Math.max(0.00001, getPrices().PEEL * 0.45);
  const spend = Math.min(game.usd, 500);
  if (spend < 20) {
    game.bal.PEEL += 8000;
    game.ui.toast('现金不够，项目方仍塞了你 8000 枚剥了');
  } else {
    game.usd -= spend;
    game.bal.PEEL += spend / price;
    game.ui.toast(`抢到开盘价，花 ${Math.round(spend)} 买进剥了`);
  }
  nudgeCoin('PEEL', 2.3);
  credit(game, '剥了开盘。手快的已经在盈利里');
}

function finishBridge(game) {
  game.chain.channel = 0;
  game.bal.JUICE += 400;
  nudgeCoin('JUICE', 0.58);
  game.addWanted(2, '桥被黑了');
  credit(game, '桥上的橙汁进了热钱包。价格马上会塌，监管已经出发');
}

export function tickChain(game, dt) {
  const chain = game.chain;
  if (!chain || game.mode !== 'play') return;
  if (chain.snipeCd > 0) chain.snipeCd -= dt;
  if (chain.kolCd > 0) chain.kolCd -= dt;
  if (chain.mug > 0) chain.mug -= dt;
  if (chain.bark > 0) chain.bark -= dt;
  if (chain.snipe > 0) {
    chain.snipe -= dt;
    if (chain.snipe <= 0) finishSnipe(game);
  }
  if (chain.channel > 0) {
    const spot = PROJECTS.find((item) => item.id === 'juice');
    if (!near(game, spot)) {
      chain.channel = 0;
      game.ui.toast('人离开了桥，黑客攻击断了');
    } else {
      chain.channel -= dt;
      if (chain.channel <= 0) finishBridge(game);
    }
  }
  if (chain.kolLeft > 0) {
    chain.kolLeft -= dt;
    if (chain.kolLeft <= 0 && chain.kolCoin) {
      setShockMult(chain.kolCoin, 1);
      const coin = chain.kolCoin;
      chain.kolCoin = '';
      game.ui.toast(`${coin} 的喊单凉了`);
      game.pushPrices();
    }
  }
  if (chain.perp) {
    const price = getPrices()[chain.perp.coin];
    const pnl = perpPnl(chain.perp, price);
    if (pnl <= -chain.perp.margin * 0.85) {
      const coin = chain.perp.coin;
      chain.perp = null;
      game.walletSig = '';
      game.audio?.fail?.();
      game.ui.toast(`${coin} 合约爆仓，保证金没了`);
      game.pushPrices();
      game.save();
    }
  }
  if (chain.rig) {
    chain.hash += dt;
    if (chain.hash >= 22) {
      chain.hash = 0;
      game.bal.HASH += 6;
      game.walletSig = '';
    }
  }
  if (chain.mug <= 0 && game.wanted >= 2 && !game.vehicle) {
    chain.mug = 55;
    let stolen = false;
    for (const coin of COINS) {
      const qty = game.bal[coin.id] || 0;
      if (qty <= 0) continue;
      game.bal[coin.id] = qty * 0.92;
      stolen = true;
    }
    if (stolen) {
      game.walletSig = '';
      game.ui.toast('热钱包被顺走一截。冷柜里的还在');
      game.save();
    }
  }
  if (chain.bark <= 0 && game.wanted === 0 && !game.mission) {
    chain.bark = 24;
    const here = game.focus();
    const close = (game.npcs || []).some((npc) => npc.alive && npc.team === 'civ' && Math.hypot(npc.x - here.x, npc.z - here.z) < 8);
    if (close) game.ui.toast(BARKS[Math.floor(game.rng() * BARKS.length)]);
  }
}

export function chainInteract(game) {
  const chain = game.chain;
  if (!chain) return false;
  const venue = VENUES.find((item) => near(game, item));
  if (venue) {
    game.venueId = venue.id;
    if (venue.desk === 'perp') game.exTab = 'perp';
    else if (venue.desk === 'cold') game.exTab = 'cold';
    else if (venue.desk === 'spot') game.exTab = 'spot';
    game.openModal('exchange');
    return true;
  }
  if (chain.vice === 1 && near(game, VICE_PUMP)) {
    chain.vice = 2;
    nudgeCoin('VICE', 1.65);
    game.ui.toast('路口的喊单把维斯链抬起来了。回总部领钱');
    game.pushPrices();
    game.save();
    return true;
  }
  if (chain.rugStep === 1 && near(game, EXPOSE)) {
    chain.rugStep = 0;
    nudgeCoin('JPEG', 0.42);
    game.usd += 1600;
    game.addWanted(1, '揭穿跑路');
    credit(game, '广告牌改口了。JPEG 跳水，你先把报酬拿走');
    return true;
  }
  const project = PROJECTS.find((item) => near(game, item));
  if (!project) return false;
  if (project.kind === 'snipe') {
    if (chain.snipe > 0) {
      game.ui.toast('已经在倒计时');
      return true;
    }
    if (chain.snipeCd > 0) {
      game.ui.toast(`发射台冷却 ${Math.ceil(chain.snipeCd)} 秒`);
      return true;
    }
    chain.snipe = 12;
    game.ui.toast('剥了 12 秒后开盘。站在圈里');
    return true;
  }
  if (project.kind === 'bridge') {
    if (chain.channel > 0) return true;
    chain.channel = 6;
    game.ui.toast('开始黑桥。六秒内别走开');
    return true;
  }
  if (project.kind === 'rug') {
    chain.rugStep = 1;
    game.ui.toast('内幕：JPEG 要跑。去南边广告牌揭穿');
    game.save();
    return true;
  }
  if (project.kind === 'rig') {
    if (chain.rig) {
      game.ui.toast('矿机已经在挖，哈希币会自己进热钱包');
      return true;
    }
    if (game.usd < project.cost) {
      game.ui.toast(`矿机要 $${project.cost}`);
      game.audio?.fail?.();
      return true;
    }
    game.usd -= project.cost;
    chain.rig = 1;
    game.walletSig = '';
    game.ui.toast('矿机通电。每隔一会儿进一点哈希币');
    game.audio?.success?.();
    game.save();
    return true;
  }
  if (project.kind === 'kol') {
    if (game.shock) {
      game.ui.toast('城里已经有行情，等这场结束再喊');
      return true;
    }
    if (chain.kolCd > 0) {
      game.ui.toast(`电台冷却 ${Math.ceil(chain.kolCd)} 秒`);
      return true;
    }
    game.venueId = 'kol';
    game.openModal('kol');
    return true;
  }
  if (project.kind === 'pump') {
    if (chain.vice === 2) {
      chain.vice = 0;
      game.usd += 1200;
      game.bal.VICE += 80;
      credit(game, '维斯链把拉盘费结了：现金和一点 VICE');
      return true;
    }
    if (chain.vice === 1) {
      game.ui.toast('路口还没拉。跟着光柱走');
      return true;
    }
    chain.vice = 1;
    game.ui.toast('去西边路口把维斯链喊起来，再回来');
    game.save();
    return true;
  }
  return false;
}

export function shoutCoin(game, id) {
  const coin = COINS.find((item) => item.id === id);
  if (!coin) return;
  if (game.shock) {
    game.ui.toast('这场行情还没完');
    return;
  }
  const chain = game.chain;
  chain.kolCoin = id;
  chain.kolLeft = 25;
  chain.kolCd = 90;
  setShockMult(id, 1.75);
  game.addWanted(1, '电台喊单');
  game.walletSig = '';
  game.ui.toast(`${coin.name} 被电台喊了一轮。二十五秒后回落`);
  game.pushPrices();
  game.closeModal();
  game.save();
}

export function openPerp(game, side, lev) {
  const venue = venueById(game.venueId);
  const chain = game.chain;
  if (!venue.lev.length) return '这家所不做合约';
  if (!venue.lev.includes(lev)) return '这个杠杆这里不接';
  if (chain.perp) return '先平掉现在的仓';
  const coin = COINS.find((item) => item.id === game.exCoin) || COINS[0];
  const margin = Math.round(Number(game.exMargin) || 0);
  if (!(margin >= 100)) return '保证金至少 $100';
  if (game.usd + 1e-6 < margin) return '现金不够当保证金';
  const entry = getPrices()[coin.id];
  if (!(entry > 0)) return '这会儿没有报价';
  game.usd -= margin;
  chain.perp = { coin: coin.id, side, lev, margin, entry, venue: venue.id };
  game.walletSig = '';
  game.audio?.buy?.();
  game.noteTrack?.('trade', 1);
  game.save();
  return `开了 ${side === 'long' ? '多' : '空'} ${coin.tick} ${lev}x，保证金 $${margin}`;
}

export function closePerp(game) {
  const perp = game.chain?.perp;
  if (!perp) return '没有合约仓';
  const pnl = perpPnl(perp, getPrices()[perp.coin]);
  const back = Math.max(0, perp.margin + pnl);
  game.usd += back;
  game.chain.perp = null;
  game.walletSig = '';
  game.audio?.buy?.();
  game.noteTrack?.('trade', 1);
  game.save();
  return `平仓到账 $${Math.round(back)}`;
}

export function moveCold(game, id, dir) {
  const coin = COINS.find((item) => item.id === id);
  if (!coin) return '没有这个币';
  const chain = game.chain;
  chain.cold = fillBal(chain.cold);
  const amount = Number(game.exAmount);
  const qty = Number.isFinite(amount) && amount > 0 ? amount : 0;
  if (dir === 'cold') {
    const have = game.bal[id] || 0;
    const move = Math.min(have, qty || have);
    if (move <= 0) return '热钱包是空的';
    game.bal[id] = have - move;
    chain.cold[id] += move;
    game.walletSig = '';
    game.save();
    return `${coin.tick} 进了冷柜`;
  }
  const have = chain.cold[id] || 0;
  const move = Math.min(have, qty || have);
  if (move <= 0) return '冷柜里没有';
  chain.cold[id] = have - move;
  game.bal[id] = (game.bal[id] || 0) + move;
  game.walletSig = '';
  game.save();
  return `${coin.tick} 回到热钱包，可以卖了`;
}

export function tradeImpact(notional) {
  return Math.min(0.02, Math.max(0, notional) / 180000);
}
