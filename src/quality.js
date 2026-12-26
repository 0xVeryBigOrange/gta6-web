/** Graphics preference. Stored apart from the game save. */

export const QUALITY_KEY = 'vice-chain-3d-quality';

export const QUALITY_LABEL = { auto: '自动', high: '高', mid: '中', low: '低' };

export function readQualityPref() {
  try {
    const value = localStorage.getItem(QUALITY_KEY);
    if (value === 'auto' || value === 'high' || value === 'mid' || value === 'low') return value;
  } catch {
    /* private mode */
  }
  return 'auto';
}

export function writeQualityPref(value) {
  try {
    localStorage.setItem(QUALITY_KEY, value);
  } catch {
    /* private mode */
  }
}

export function readDeviceHint() {
  let mem = 0;
  let cores = 0;
  let saveData = false;
  try { mem = Number(navigator.deviceMemory) || 0; } catch { /* ignore */ }
  try { cores = Number(navigator.hardwareConcurrency) || 0; } catch { /* ignore */ }
  try { saveData = !!navigator.connection?.saveData; } catch { /* ignore */ }
  return { mem, cores, saveData };
}

/** Weak phones stay on the low tier so portrait FPS does not drop. */
export function phoneAutoTier(hint = readDeviceHint()) {
  if (hint.saveData) return 'low';
  if (hint.mem && hint.mem <= 4) return 'low';
  if (hint.cores && hint.cores <= 4) return 'low';
  if ((hint.mem && hint.mem >= 6) || hint.cores >= 8) return 'mid';
  return 'low';
}

/** Asset pack stays high or low. Mid reuses the light pack. */
export function resolveBoot(pref, phone, hint) {
  if (pref === 'high') return { tier: 'high', assets: 'high' };
  if (pref === 'mid') return { tier: 'mid', assets: 'low' };
  if (pref === 'low') return { tier: 'low', assets: 'low' };
  if (!phone) return { tier: 'high', assets: 'high' };
  return { tier: phoneAutoTier(hint), assets: 'low' };
}

export const TIER_CAPS = {
  high: { dpr: 1.35, phoneDpr: 1.1, far: 2200, shadow: 2048, shadows: true, fog: 0.00105, exposure: 1.02, span: 70, bloom: 0.34, city: 520, props: 240, detail: 340, cars: 200, neon: 1.12 },
  mid: { dpr: 1, phoneDpr: 1, far: 1400, shadow: 512, shadows: true, fog: 0.0014, exposure: 1.08, span: 52, bloom: 0, city: 360, props: 160, detail: 150, cars: 110, neon: 1 },
  low: { dpr: 1, phoneDpr: 0.9, far: 1100, shadow: 256, shadows: false, fog: 0.00185, exposure: 1.16, span: 42, bloom: 0, city: 260, props: 110, detail: 78, cars: 64, neon: 0.84 },
};
