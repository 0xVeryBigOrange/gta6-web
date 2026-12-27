/** Repeatable cold-vault job. Old saves ignore missing fields. */

export const HEIST_PADS = ['甲', '乙', '丙', '丁'];

export function readHeistRuns(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(9999, Math.floor(n));
}

export function scoutNeed(phone) {
  return phone ? 11 : 8;
}

export function lockRounds(phone) {
  return phone ? [2, 3] : [2, 3, 4];
}

export function makeLockSeq(len, rng = Math.random) {
  const seq = [];
  for (let i = 0; i < len; i += 1) seq.push(Math.floor(rng() * 4) % 4);
  return seq;
}

export function emptyLock(phone, rng = Math.random) {
  const rounds = lockRounds(phone);
  return {
    rounds,
    round: 0,
    seq: makeLockSeq(rounds[0], rng),
    step: 0,
    show: 0,
    wait: 0.45,
    accepting: false,
    misses: 0,
    flash: -1,
  };
}
