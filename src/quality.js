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

/** Asset pack stays high or low. Mid reuses the light pack. */
export function resolveBoot(pref, phone) {
  if (pref === 'high') return { tier: 'high', assets: 'high' };
  if (pref === 'mid') return { tier: 'mid', assets: 'low' };
  if (pref === 'low') return { tier: 'low', assets: 'low' };
  return phone ? { tier: 'low', assets: 'low' } : { tier: 'high', assets: 'high' };
}

export const TIER_CAPS = {
  high: { dpr: 1.35, phoneDpr: 1.1, far: 2200, shadow: 2048, shadows: true, fog: 0.00105, exposure: 1.02, span: 70, bloom: 0.34, city: 520, props: 240, detail: 340, cars: 200 },
  mid: { dpr: 1, phoneDpr: 1, far: 1400, shadow: 512, shadows: true, fog: 0.0014, exposure: 1.08, span: 52, bloom: 0, city: 360, props: 160, detail: 150, cars: 110 },
  low: { dpr: 1, phoneDpr: 0.9, far: 1100, shadow: 256, shadows: false, fog: 0.00185, exposure: 1.16, span: 42, bloom: 0, city: 260, props: 110, detail: 78, cars: 64 },
};
