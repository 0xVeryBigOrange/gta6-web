/** Vice Chain Customs. Missing save fields stay at stock values. */
import * as THREE from 'three';

export const CUSTOMS = {
  x: 64,
  z: -50,
  r: 11,
  rPhone: 15,
  name: '链上改装车库',
};

export const PAINTS = [
  { id: 'stock', name: '原厂漆', blurb: '出厂什么样，街上就什么样。', price: 0, color: 0, metal: 0.28, rough: 0.38 },
  { id: 'eth', name: 'ETH 紫金', blurb: '紫得像刚解锁的空投。', price: 800, color: 0x7b6cff, metal: 0.62, rough: 0.22 },
  { id: 'btc', name: 'BTC 橙金', blurb: '夜里也像一块会跑的金条。', price: 800, color: 0xf2a900, metal: 0.7, rough: 0.2 },
  { id: 'hype', name: 'HYPE 翠绿', blurb: '绿到路人以为你刚踏空。', price: 800, color: 0x2dff9a, metal: 0.48, rough: 0.24 },
  { id: 'sol', name: 'SOL 霓虹紫青', blurb: '紫里带青，适合半夜超车。', price: 900, color: 0xb56bff, metal: 0.55, rough: 0.18 },
  { id: 'doge', name: 'DOGE 土狗黄', blurb: '黄得很诚实，狗都认得。', price: 700, color: 0xe7c15a, metal: 0.4, rough: 0.3 },
];

export const GLOWS = [
  { id: '', name: '关掉底盘灯', blurb: '省电，也省一点被盯上的机会。', price: 0, color: 0 },
  { id: 'cyan', name: '维斯青', blurb: '贴着地面的一圈青光。', price: 600, color: 0x3df0ff },
  { id: 'pink', name: '喊单粉', blurb: '粉到夜市都能看见你拐弯。', price: 600, color: 0xff4fad },
  { id: 'gold', name: '开盘金', blurb: '金光扫过斑马线。', price: 700, color: 0xffd15a },
];

export const UPGRADES = [
  { id: 'engine', name: '链上引擎', blurb: '极速和起步都会抬一截。', steps: [1500, 2800] },
  { id: 'nitro', name: '氮气罐', blurb: '按住冲刺时加速更明显。', steps: [1400, 2600] },
  { id: 'armor', name: '车身护板', blurb: '撞墙以后速度掉得少一些。', steps: [1200, 2200] },
];

const PAINT_IDS = new Set(PAINTS.map((item) => item.id));
const GLOW_IDS = new Set(GLOWS.map((item) => item.id));
const SKIP_MAT = /window|glass|black|grey|gray|light|lamp|tyre|tire|wheel|rubber/i;

function step(value) {
  const n = Math.round(Number(value) || 0);
  if (n >= 2) return 2;
  if (n >= 1) return 1;
  return 0;
}

export function emptyCustoms() {
  return {
    paint: 'stock',
    glow: '',
    engine: 0,
    nitro: 0,
    armor: 0,
    paints: ['stock'],
    glows: [''],
  };
}

export function readCustoms(raw) {
  const base = emptyCustoms();
  if (!raw || typeof raw !== 'object') return base;
  const paints = Array.isArray(raw.paints) ? raw.paints.filter((id) => PAINT_IDS.has(id)) : [];
  const glows = Array.isArray(raw.glows) ? raw.glows.filter((id) => GLOW_IDS.has(id)) : [];
  if (!paints.includes('stock')) paints.unshift('stock');
  if (!glows.includes('')) glows.unshift('');
  const paint = PAINT_IDS.has(raw.paint) ? raw.paint : 'stock';
  const glow = GLOW_IDS.has(raw.glow) ? raw.glow : '';
  return {
    paint: paints.includes(paint) ? paint : 'stock',
    glow: glows.includes(glow) ? glow : '',
    engine: step(raw.engine),
    nitro: step(raw.nitro),
    armor: step(raw.armor),
    paints,
    glows,
  };
}

export function paintById(id) {
  return PAINTS.find((item) => item.id === id) || PAINTS[0];
}

export function glowById(id) {
  return GLOWS.find((item) => item.id === id) || GLOWS[0];
}

export function tuneOf(customs) {
  const data = customs || emptyCustoms();
  return {
    max: 1 + data.engine * 0.1,
    accel: 1 + data.engine * 0.14,
    boost: 1.06 + data.nitro * 0.08,
    bump: Math.min(0.86, 0.55 + data.armor * 0.15),
  };
}

export function isolateCarMats(car) {
  if (!car?.mesh || car.matsIsolated) return;
  car.mesh.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) obj.material = obj.material.map((mat) => mat.clone());
    else obj.material = obj.material.clone();
  });
  car.matsIsolated = true;
}

function paintBody(car, paint) {
  isolateCarMats(car);
  car.mesh.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat?.color) continue;
      const tag = `${mat.name || ''} ${obj.name || ''}`;
      if (SKIP_MAT.test(tag)) continue;
      if (mat.userData.stock == null) mat.userData.stock = mat.color.getHex();
      if (!paint.color) {
        mat.color.setHex(mat.userData.stock);
        if ('metalness' in mat) mat.metalness = mat.userData.stockMetal ?? mat.metalness;
        if ('roughness' in mat) mat.roughness = mat.userData.stockRough ?? mat.roughness;
      } else {
        if (mat.userData.stockMetal == null && 'metalness' in mat) mat.userData.stockMetal = mat.metalness;
        if (mat.userData.stockRough == null && 'roughness' in mat) mat.userData.stockRough = mat.roughness;
        mat.color.setHex(paint.color);
        if ('metalness' in mat) mat.metalness = paint.metal;
        if ('roughness' in mat) mat.roughness = paint.rough;
        if (mat.emissive && paint.id !== 'stock') {
          mat.emissive.setHex(paint.color);
          mat.emissiveIntensity = 0.08;
        }
      }
      mat.needsUpdate = true;
    }
  });
}

export function applyRideLook(car, customs, night = 0) {
  if (!car?.mesh || car.kind === 'heli' || car.kind === 'plane' || car.kind === 'boat') return;
  const data = customs || emptyCustoms();
  paintBody(car, paintById(data.paint));
  const glow = glowById(data.glow);
  if (!car.underglow) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(car.kind === 'bike' ? 1.1 : 2.3, car.kind === 'bike' ? 2.2 : 4.1),
      new THREE.MeshBasicMaterial({
        color: 0x3df0ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.07;
    mesh.renderOrder = 2;
    car.mesh.add(mesh);
    car.underglow = mesh;
  }
  car.underglow.material.color.setHex(glow.color || 0x3df0ff);
  car.underglow.visible = !!glow.color;
  car.underglow.material.opacity = glow.color ? 0.28 + night * 0.5 : 0;
}
