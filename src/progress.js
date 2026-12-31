/** Daily quests and achievements. New save fields only; the legacy `daily` object stays untouched. */

export const QUEST_POOL = [
  { id: 'coins', name: '捡 3 枚路边硬币', need: 3, reward: 500, track: 'coins' },
  { id: 'atm', name: '用一次加密 ATM', need: 1, reward: 450, track: 'atm' },
  { id: 'race', name: '跑完一场街头竞速', need: 1, reward: 900, track: 'race' },
  { id: 'racewin', name: '赢下一场地下赛', need: 1, reward: 1100, track: 'raceWin' },
  { id: 'drive', name: '开车或骑行 500 米', need: 500, reward: 650, track: 'drive' },
  { id: 'talk', name: '和故事人物说一次话', need: 1, reward: 400, track: 'talk' },
  { id: 'trade', name: '在交易所成交一次', need: 1, reward: 600, track: 'trade' },
  { id: 'job', name: '做完一件路边差事', need: 1, reward: 550, track: 'job' },
  { id: 'clear', name: '甩掉一次通缉', need: 1, reward: 800, track: 'clear' },
  { id: 'turf', name: '打下一块地盘', need: 1, reward: 1000, track: 'turf' },
  { id: 'occupy', name: '占领一块地盘', need: 1, reward: 1000, track: 'occupy' },
  { id: 'defend', name: '守住一次地盘反攻', need: 1, reward: 900, track: 'defend' },
  { id: 'iron', name: '打退一次踢馆', need: 1, reward: 950, track: 'defend' },
  { id: 'drop', name: '抢走一次空投', need: 1, reward: 700, track: 'drop' },
  { id: 'taxi', name: '送完一单夜班招手', need: 1, reward: 700, track: 'taxi' },
  { id: 'photo', name: '拍一张海滩街景', need: 1, reward: 400, track: 'photo' },
  { id: 'liq', name: '截下一辆爆仓车', need: 1, reward: 900, track: 'liq' },
  { id: 'seed', name: '把种子短语送回安全屋', need: 1, reward: 1100, track: 'seed' },
  { id: 'rug', name: '把跑路账本交到外海', need: 1, reward: 1200, track: 'rug' },
  { id: 'chain', name: '跑完一圈链上竞速', need: 1, reward: 900, track: 'chain' },
  { id: 'heist', name: '完成一次抢劫', need: 1, reward: 1100, track: 'heist' },
  { id: 'gift', name: '给附近的人发一个红包', need: 1, reward: 600, track: 'gift' },
  { id: 'moto', name: '骑摩托送完一次空投', need: 1, reward: 900, track: 'moto' },
  { id: 'zero', name: '跑完一趟归零高速', need: 1, reward: 1000, track: 'zero' },
  { id: 'meme', name: '做完一次午夜喊单', need: 1, reward: 900, track: 'meme' },
  { id: 'whale', name: '截下一次巨鲸清算', need: 1, reward: 1000, track: 'whale' },
  { id: 'tune', name: '在改装车库改一次车', need: 1, reward: 700, track: 'tune' },
  { id: 'glow', name: '点亮一次霓虹底盘灯', need: 1, reward: 650, track: 'glow' },
  { id: 'salvage', name: '完成一次公海空投打捞', need: 1, reward: 1000, track: 'salvage' },
  { id: 'arb', name: '做成一次跨所闪贷搬砖', need: 1, reward: 1000, track: 'arb' },
  { id: 'liqrace', name: '跑完一圈清算赛道', need: 1, reward: 1000, track: 'liqRace' },
  { id: 'gas', name: '跑完一趟 Gas War 冲刺', need: 1, reward: 950, track: 'gasRace' },
  { id: 'nye', name: '做完一次跨年行情', need: 1, reward: 1100, track: 'nye' },
];

export const ACHIEVEMENTS = [
  { id: 'first_coin', name: '第一枚零钱', desc: '捡到路边的币', stat: 'coins', need: 1, reward: 200 },
  { id: 'coin_purse', name: '路边金库', desc: '累计捡到 12 枚硬币', stat: 'coins', need: 12, reward: 800 },
  { id: 'atm_run', name: 'ATM 常客', desc: '使用加密 ATM 3 次', stat: 'atms', need: 3, reward: 400 },
  { id: 'wheel', name: '黄环车手', desc: '跑完一场街头竞速', stat: 'races', need: 1, reward: 500 },
  { id: 'champ', name: '夜赛冠军', desc: '赢下一场地下赛', stat: 'raceWins', need: 1, reward: 900 },
  { id: 'hotlap', name: '标杆圈速', desc: '把一条赛道跑进标杆时间', stat: 'hotlaps', need: 1, reward: 1200 },
  { id: 'chain', name: '链上一圈', desc: '从币安娜北侧跑完链上竞速', stat: 'chains', need: 1, reward: 700 },
  { id: 'cab', name: '夜班司机', desc: '送完一单出租', stat: 'taxis', need: 1, reward: 400 },
  { id: 'shift', name: '夜班满员', desc: '累计送完 5 单招手出租', stat: 'taxis', need: 5, reward: 1200 },
  { id: 'snap', name: '街拍一张', desc: '在海滩观景点按互动拍一张', stat: 'photos', need: 1, reward: 300 },
  { id: 'liq', name: '爆仓一笔', desc: '在爆仓车进交易所之前把它截下', stat: 'liqs', need: 1, reward: 800 },
  { id: 'seed', name: '种子到手', desc: '截下种子押运，并把短语送回安全屋', stat: 'seeds', need: 1, reward: 1000 },
  { id: 'rug', name: '船开走之前', desc: '截下跑路项目方，并开快艇把账本交到外海', stat: 'rugs', need: 1, reward: 1100 },
  { id: 'desk', name: '柜台上的人', desc: '在交易所成交 3 次', stat: 'trades', need: 3, reward: 700 },
  { id: 'miles', name: '城里的路', desc: '累计开车或骑行 2000 米', stat: 'drives', need: 2000, reward: 800 },
  { id: 'clean', name: '甩掉星星', desc: '累计摆脱通缉 3 次', stat: 'clears', need: 3, reward: 600 },
  { id: 'heard', name: '故事听到一半', desc: '完成 4 章主线', stat: 'chapters', need: 4, reward: 1000 },
  { id: 'vault', name: '金库空了', desc: '完成交易所金库抢劫', stat: 'vaults', need: 1, reward: 1500 },
  { id: 'finale', name: '九章之后', desc: '完成全部九章主线', stat: 'chapters', need: 9, reward: 2000 },
  { id: 'bell', name: '敲过钟', desc: '在欧意夜市门口敲完开盘钟，并把截图送回汪言', stat: 'bells', need: 1, reward: 800 },
  { id: 'streak', name: '今日三单', desc: '同一天做完 3 个每日任务', stat: 'fullDays', need: 1, reward: 600 },
  { id: 'rep', name: '声望起来了', desc: '升到 5 级', stat: 'level', need: 5, reward: 900 },
  { id: 'flag', name: '插上旗', desc: '从别的帮派手里打下一块地盘', stat: 'turfs', need: 1, reward: 700 },
  { id: 'block', name: '三条街', desc: '同时占住 3 块地盘', stat: 'turfHeld', need: 3, reward: 1200 },
  { id: 'hold', name: '守住了', desc: '打退一次地盘反攻', stat: 'defends', need: 1, reward: 800 },
  { id: 'iron', name: '铁血护盘', desc: '赶到被踢的地盘并守住一次保卫战', stat: 'defends', need: 1, reward: 900 },
  { id: 'leek', name: '割了一茬', desc: '占领割韭菜帮的韭菜田', stat: 'occupies', need: 1, reward: 800 },
  { id: 'multisig', name: '多签开了', desc: '完成一次冷柜所金库抢劫', stat: 'heists', need: 1, reward: 900 },
  { id: 'hongbao', name: '红包出手', desc: '给附近的玩家发过一个红包', stat: 'gifts', need: 1, reward: 400 },
  { id: 'courier', name: '空投骑手', desc: '骑链轮摩托把空投送到三个点', stat: 'motos', need: 1, reward: 700 },
  { id: 'zero', name: '高速归零', desc: '在南边高速跑完归零高速并拿到名次', stat: 'zeros', need: 1, reward: 800 },
  { id: 'launch', name: '午夜发射', desc: '点亮三处喊单，护住盘，再把发射密钥送回安全屋', stat: 'memeStories', need: 1, reward: 1200 },
  { id: 'shill', name: '街上再喊一轮', desc: '做完一次午夜喊单', stat: 'memes', need: 1, reward: 500 },
  { id: 'drop_bag', name: '先到先得', desc: '抢走一次空投', stat: 'airdrops', need: 1, reward: 600 },
  { id: 'dip', name: '闪崩抄底', desc: '在闪崩时于交易所抄底', stat: 'crashes', need: 1, reward: 700 },
  { id: 'shout', name: '喊单一声', desc: '参加一次街头拉盘', stat: 'pumps', need: 1, reward: 650 },
  { id: 'raid', name: '机房空了', desc: '完成冷钱包机房抢劫', stat: 'raids', need: 1, reward: 1600 },
  { id: 'getaway', name: '车还在', desc: '开着逃跑车把赃款送回安全屋', stat: 'getaways', need: 1, reward: 900 },
  { id: 'whale', name: '清算到手', desc: '截下一辆街上刷出的巨鲸清算车', stat: 'whales', need: 1, reward: 800 },
  { id: 'pin', name: '插针卖掉', desc: '在插针窗口里把大橙子币卖给交易所', stat: 'pins', need: 1, reward: 600 },
  { id: 'tune', name: '进过车间', desc: '在链上改装车库完成一次改装', stat: 'tunes', need: 1, reward: 500 },
  { id: 'glow', name: '底盘会发光', desc: '给车点亮一圈霓虹底盘灯', stat: 'glows', need: 1, reward: 450 },
  { id: 'whale_sea', name: '公海鲸鱼', desc: '开离岸快艇打捞完一轮公海空投', stat: 'salvages', need: 1, reward: 900 },
  { id: 'spread', name: '跨所平仓', desc: '完成跨所套利暗战，或做成一次闪贷搬砖', stat: 'arbs', need: 1, reward: 1000 },
  { id: 'thirteen', name: '十三章走完', desc: '完成全部十三章主线', stat: 'chapters', need: 13, reward: 2200 },
  { id: 'heist_three', name: '金库常客', desc: '做成三次冷柜所金库抢劫', stat: 'heists', need: 3, reward: 1400 },
  { id: 'liqrace', name: '清算冲线', desc: '跑完西区清算赛道并拿到名次', stat: 'liqRaces', need: 1, reward: 800 },
  { id: 'gaswar', name: 'Gas 开战', desc: '跑完北街 Gas War 冲刺并拿到名次', stat: 'gasRaces', need: 1, reward: 800 },
  { id: 'nye', name: '跨年没归零', desc: '做完一次跨年行情，或在跨年拉盘窗口卖掉大橙子币', stat: 'nyes', need: 1, reward: 900 },
  { id: 'fourteen', name: '十四章走完', desc: '完成全部十四章主线', stat: 'chapters', need: 14, reward: 2400 },
];

const TRACK_STAT = {
  coins: 'coins',
  atm: 'atms',
  race: 'races',
  raceWin: 'raceWins',
  hotlap: 'hotlaps',
  drive: 'drives',
  talk: 'talks',
  trade: 'trades',
  job: 'jobs',
  clear: 'clears',
  taxi: 'taxis',
  photo: 'photos',
  liq: 'liqs',
  seed: 'seeds',
  rug: 'rugs',
  chain: 'chains',
  vault: 'vaults',
  turf: 'turfs',
  occupy: 'occupies',
  defend: 'defends',
  drop: 'airdrops',
  crash: 'crashes',
  pump: 'pumps',
  raid: 'raids',
  getaway: 'getaways',
  bell: 'bells',
  heist: 'heists',
  chat: 'chats',
  gift: 'gifts',
  moto: 'motos',
  zero: 'zeros',
  meme: 'memes',
  launch: 'memeStories',
  whale: 'whales',
  bull: 'bulls',
  pin: 'pins',
  tune: 'tunes',
  glow: 'glows',
  salvage: 'salvages',
  arb: 'arbs',
  arbStory: 'arbStories',
  liqRace: 'liqRaces',
  gasRace: 'gasRaces',
  nye: 'nyes',
};

const FULL_DAY_BONUS = 800;

export function emptyStats() {
  return {
    coins: 0,
    atms: 0,
    races: 0,
    raceWins: 0,
    hotlaps: 0,
    drives: 0,
    talks: 0,
    trades: 0,
    jobs: 0,
    clears: 0,
    taxis: 0,
    photos: 0,
    liqs: 0,
    seeds: 0,
    rugs: 0,
    chains: 0,
    vaults: 0,
    chapters: 0,
    fullDays: 0,
    turfs: 0,
    occupies: 0,
    defends: 0,
    turfHeld: 0,
    airdrops: 0,
    crashes: 0,
    pumps: 0,
    raids: 0,
    getaways: 0,
    bells: 0,
    heists: 0,
    chats: 0,
    gifts: 0,
    motos: 0,
    zeros: 0,
    memes: 0,
    memeStories: 0,
    whales: 0,
    bulls: 0,
    pins: 0,
    tunes: 0,
    glows: 0,
    salvages: 0,
    arbs: 0,
    arbStories: 0,
    liqRaces: 0,
    gasRaces: 0,
    nyes: 0,
  };
}

export function gameDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function questById(id) {
  return QUEST_POOL.find((item) => item.id === id) || null;
}

export function pickQuestIds(day) {
  let hash = 2166136261;
  for (let i = 0; i < day.length; i += 1) hash = Math.imul(hash ^ day.charCodeAt(i), 16777619) >>> 0;
  const ids = [];
  let cursor = hash % QUEST_POOL.length;
  let guard = 0;
  while (ids.length < 3 && guard < 24) {
    const id = QUEST_POOL[cursor % QUEST_POOL.length].id;
    if (!ids.includes(id)) ids.push(id);
    cursor += 1 + (hash % 3);
    guard += 1;
  }
  return ids;
}

export function freshQuests(day = gameDay()) {
  return {
    day,
    fullPaid: false,
    items: pickQuestIds(day).map((id) => ({ id, have: 0, paid: false })),
  };
}

function saneQuests(raw, day) {
  if (!raw || raw.day !== day || !Array.isArray(raw.items) || raw.items.length !== 3) return null;
  const items = [];
  for (const item of raw.items) {
    const def = questById(item?.id);
    if (!def || items.some((have) => have.id === def.id)) return null;
    items.push({
      id: def.id,
      have: Math.max(0, Math.min(def.need, Number(item.have) || 0)),
      paid: !!item.paid,
    });
  }
  return { day, fullPaid: !!raw.fullPaid, items };
}

export function restoreProgress(data) {
  const stats = { ...emptyStats(), ...(data?.stats && typeof data.stats === 'object' ? data.stats : {}) };
  for (const key of Object.keys(emptyStats())) {
    const n = Number(stats[key]);
    stats[key] = Number.isFinite(n) && n > 0 ? n : 0;
  }
  stats.chapters = Math.max(stats.chapters, Number(data?.storyChapter) || 0);
  const known = new Set(ACHIEVEMENTS.map((item) => item.id));
  const achievements = Array.isArray(data?.achievements)
    ? data.achievements.filter((id) => known.has(id))
    : [];
  const quests = saneQuests(data?.quests, gameDay()) || freshQuests();
  return { stats, achievements, quests };
}

export function grantProgress(progress, track, amount = 0, ctx = {}) {
  const gained = [];
  let usd = 0;
  let changed = false;
  if (ctx.chapters != null) {
    const next = Math.max(progress.stats.chapters || 0, ctx.chapters || 0);
    if (next !== progress.stats.chapters) {
      progress.stats.chapters = next;
      changed = true;
    }
  }
  if (ctx.turfHeld != null) {
    const next = Math.max(0, Math.round(Number(ctx.turfHeld) || 0));
    if (next !== progress.stats.turfHeld) {
      progress.stats.turfHeld = next;
      changed = true;
    }
  }
  const statKey = track ? TRACK_STAT[track] : null;
  if (statKey && amount > 0) {
    progress.stats[statKey] = (progress.stats[statKey] || 0) + amount;
    changed = true;
    for (const item of progress.quests.items) {
      const def = questById(item.id);
      if (!def || def.track !== track || item.paid) continue;
      const before = item.have;
      item.have = Math.min(def.need, item.have + amount);
      if (item.have !== before) changed = true;
      if (item.have >= def.need && !item.paid) {
        item.paid = true;
        usd += def.reward;
        gained.push({ kind: 'quest', name: def.name, reward: def.reward });
      }
    }
    if (!progress.quests.fullPaid && progress.quests.items.every((item) => item.paid)) {
      progress.quests.fullPaid = true;
      progress.stats.fullDays = (progress.stats.fullDays || 0) + 1;
      usd += FULL_DAY_BONUS;
      gained.push({ kind: 'quest', name: '今日三单齐了', reward: FULL_DAY_BONUS });
    }
  }
  const level = ctx.level || 1;
  for (const ach of ACHIEVEMENTS) {
    if (progress.achievements.includes(ach.id)) continue;
    const value = ach.stat === 'level' ? level : (progress.stats[ach.stat] || 0);
    if (value < ach.need) continue;
    progress.achievements.push(ach.id);
    usd += ach.reward;
    gained.push({ kind: 'ach', name: ach.name, reward: ach.reward });
    changed = true;
  }
  return { usd, gained, changed };
}
