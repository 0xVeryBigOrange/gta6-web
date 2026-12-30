import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STYLES = [
  { wall: '#f6d7c4', trim: '#c4564a', glass: '#173044', shop: '#4a2430' },
  { wall: '#f4efe2', trim: '#c9844a', glass: '#1d3c46', shop: '#3d3428' },
  { wall: '#d5ebe6', trim: '#d36b58', glass: '#12383c', shop: '#1d3c40' },
  { wall: '#f3e4ee', trim: '#8a3d5c', glass: '#2a1830', shop: '#3a2030' },
  { wall: '#efe4cc', trim: '#1f6f6a', glass: '#102830', shop: '#243430' },
  { wall: '#e7eef6', trim: '#2c4f86', glass: '#101e33', shop: '#1a2740' },
];

const ADS = [
  ['币安娜', '现货合约都开'],
  ['欧意夜市', '滑点自理'],
  ['币贝壳', '杠杆还在'],
  ['冷柜所', '冷的安全'],
  ['剥了', '即将发射'],
  ['维斯链', '节点招聘'],
  ['橙汁', '桥还开着'],
  ['JPEG', '地板价'],
  ['ORNG', '海滩夜光'],
  ['喊单电台', '别全信'],
];

const glowMats = [];

export function trackGlow(mat, base, gain) {
  mat.userData.glowBase = base;
  mat.userData.glowGain = gain;
  mat.emissiveIntensity = base;
  glowMats.push(mat);
  return mat;
}

export function applyNight(night, gain = 1) {
  const t = Math.max(0, Math.min(1, night));
  const scale = Math.max(0.6, Math.min(1.25, gain));
  for (const mat of glowMats) {
    mat.emissiveIntensity = mat.userData.glowBase + t * mat.userData.glowGain * scale;
  }
}

function canvasTex(canvas, anisotropy) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function paintFacade(style, plaster, anisotropy, w = 256, h = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const sx = w / 256;
  const sy = h / 512;
  ctx.fillStyle = style.wall;
  ctx.fillRect(0, 0, w, h);
  if (plaster) {
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.globalCompositeOperation = 'overlay';
    const tw = Math.max(64, 150 * sx);
    for (let y = 0; y < h; y += tw) {
      for (let x = 0; x < w; x += tw) ctx.drawImage(plaster, x, y, tw + 1, tw + 1);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = style.trim;
  ctx.fillRect(0, 0, 14 * sx, h);
  ctx.fillRect(w - 14 * sx, 0, 14 * sx, h);
  ctx.globalAlpha = 1;
  const emit = document.createElement('canvas');
  emit.width = w;
  emit.height = h;
  const eg = emit.getContext('2d');
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, w, h);
  const neons = ['#ffb25a', '#ff4fad', '#ffe08a', '#3df0ff'];
  const floors = 8;
  const fh = h / floors;
  for (let f = 0; f < floors; f += 1) {
    const y = f * fh;
    ctx.fillStyle = style.trim;
    ctx.fillRect(0, y, w, 5 * sy);
    for (let k = 0; k < 4; k += 1) {
      const x = (16 + k * 60) * sx;
      const wy = y + 14 * sy;
      const ww = 42 * sx;
      const wh = fh - 26 * sy;
      ctx.fillStyle = style.glass;
      ctx.fillRect(x, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 3 * sx, wy + 3 * sy, 7 * sx, wh - 8 * sy);
      ctx.strokeStyle = style.trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(x + ww / 2, wy);
      ctx.lineTo(x + ww / 2, wy + wh);
      ctx.moveTo(x, wy + wh * 0.42);
      ctx.lineTo(x + ww, wy + wh * 0.42);
      ctx.stroke();
      if ((f + k) % 3 === 0) {
        ctx.fillStyle = 'rgba(255, 214, 170, 0.38)';
        ctx.fillRect(x + 4 * sx, wy + 4 * sy, ww * 0.34, wh - 8 * sy);
      }
      if (k % 2 === 0 && f % 2 === 1) {
        ctx.fillStyle = '#c9c3b4';
        ctx.fillRect(x + ww + 3 * sx, wy + wh * 0.55, 8 * sx, 9 * sy);
        ctx.fillStyle = '#8d887c';
        ctx.fillRect(x + ww + 3 * sx, wy + wh * 0.55, 8 * sx, 2 * sy);
      }
      if (f % 2 === 0) {
        ctx.fillStyle = style.trim;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x - 6 * sx, wy + wh + 1 * sy, ww + 12 * sx, 3 * sy);
        ctx.globalAlpha = 1;
      }
      if ((f * 5 + k * 3) % 4 !== 0) {
        eg.fillStyle = neons[(f + k) % neons.length];
        eg.fillRect(x + 4 * sx, wy + 4 * sy, ww - 8 * sx, wh - 8 * sy);
      }
    }
  }
  return {
    map: canvasTex(canvas, anisotropy),
    emissive: canvasTex(emit, anisotropy),
  };
}

function paintShop(style, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = style.shop;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = style.trim;
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillStyle = style.glass;
  ctx.fillRect(18, 22, 96, 86);
  ctx.fillRect(142, 22, 96, 86);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(24, 28, 14, 74);
  ctx.fillRect(148, 28, 14, 74);
  const emit = document.createElement('canvas');
  emit.width = 256;
  emit.height = 128;
  const eg = emit.getContext('2d');
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, 256, 128);
  eg.fillStyle = '#ffd2a0';
  eg.fillRect(22, 26, 88, 78);
  eg.fillRect(146, 26, 88, 78);
  return { map: canvasTex(canvas, anisotropy), emissive: canvasTex(emit, anisotropy) };
}

function paintRoof(anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b85a45';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#8d3d32';
  for (let y = 0; y < 128; y += 10) ctx.fillRect(0, y, 128, 3);
  const tex = canvasTex(canvas, anisotropy);
  return tex;
}

/** Cheap window grid for distant building boxes. Light walls take the district tint. */
export function proxyFacadeMaps(aniso = 2) {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3eee6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(90, 72, 64, 0.28)';
  ctx.fillRect(0, 0, 8, h);
  ctx.fillRect(w - 8, 0, 8, h);
  const emit = document.createElement('canvas');
  emit.width = w;
  emit.height = h;
  const eg = emit.getContext('2d');
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, w, h);
  const floors = 8;
  const fh = h / floors;
  for (let f = 0; f < floors; f += 1) {
    const y = f * fh;
    ctx.fillStyle = 'rgba(120, 96, 84, 0.35)';
    ctx.fillRect(0, y, w, 3);
    for (let k = 0; k < 4; k += 1) {
      const x = 12 + k * 28;
      const wy = y + 8;
      const ww = 20;
      const wh = fh - 14;
      ctx.fillStyle = '#2a3c4c';
      ctx.fillRect(x, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 2, wy + 2, 4, wh - 5);
      if ((f * 3 + k) % 4 !== 0) {
        eg.fillStyle = (f + k) % 2 ? '#ffd2a0' : '#9be7ff';
        eg.fillRect(x + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }
  return {
    map: canvasTex(canvas, aniso),
    emissive: canvasTex(emit, aniso),
  };
}

let styles = null;
let roofTex = null;
let anisotropy = 4;
let plasterNor = null;
let brickMap = null;
let brickNor = null;
let rich = true;
let glassEmitTex = null;
let glassNorTex = null;
let glassRoughTex = null;
let curtainMat = null;

export function initFacades(surfaces, aniso = 4, quality = 'high') {
  const plasterImage = surfaces?.plaster?.image || null;
  plasterNor = surfaces?.plasterNor || null;
  brickMap = surfaces?.brick || null;
  brickNor = surfaces?.brickNor || null;
  glassEmitTex = surfaces?.glassEmit || null;
  glassNorTex = surfaces?.glassNor || null;
  glassRoughTex = surfaces?.glassRough || null;
  curtainMat = null;
  rich = quality !== 'low';
  anisotropy = aniso;
  const w = quality === 'low' ? 256 : 320;
  const h = w * 2;
  roofTex = paintRoof(aniso);
  styles = STYLES.map((style) => ({
    ...style,
    hex: style.wall,
    trimHex: style.trim,
    wall: paintFacade(style, plasterImage, aniso, w, h),
    shop: paintShop(style, aniso),
    trim: new THREE.MeshStandardMaterial({
      color: style.trim,
      roughness: 0.55,
      metalness: 0.08,
      envMapIntensity: 0.4,
    }),
    roof: new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.8,
      metalness: 0.02,
      color: 0xffffff,
    }),
  }));
}

function wallMaterial(style, w, h) {
  const map = style.wall.map.clone();
  const emissive = style.wall.emissive.clone();
  map.repeat.set(Math.max(1, w / 7.5), Math.max(1, h / 6.5));
  emissive.repeat.copy(map.repeat);
  map.needsUpdate = true;
  emissive.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: emissive,
    emissive: 0xffc2e4,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.4,
  });
  if (plasterNor) {
    const nor = plasterNor.clone();
    nor.wrapS = THREE.RepeatWrapping;
    nor.wrapT = THREE.RepeatWrapping;
    nor.repeat.set(Math.max(2, w / 3.1), Math.max(2, h / 3.1));
    nor.colorSpace = THREE.NoColorSpace;
    nor.needsUpdate = true;
    mat.normalMap = nor;
    mat.normalScale = new THREE.Vector2(rich ? 0.72 : 0.35, rich ? 0.72 : 0.35);
  }
  return trackGlow(mat, 0.06, 1.25);
}

function curtainMaterial() {
  if (!rich || !glassEmitTex) return null;
  if (curtainMat) return curtainMat;
  curtainMat = trackGlow(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: glassEmitTex,
    emissive: 0xffffff,
    emissiveMap: glassEmitTex,
    roughness: glassRoughTex ? 0.85 : 0.18,
    metalness: 0.42,
    envMapIntensity: 1.05,
  }), 0.28, 1.15);
  if (glassRoughTex) curtainMat.roughnessMap = glassRoughTex;
  if (glassNorTex) {
    curtainMat.normalMap = glassNorTex;
    curtainMat.normalScale = new THREE.Vector2(0.38, 0.38);
  }
  return curtainMat;
}

function addCurtain(group, w, h, d, yCenter) {
  const mat = curtainMaterial();
  if (!mat) return;
  const span = Math.min(w * 0.8, h * 0.64);
  if (span < 4.5) return;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(span, span), mat);
  pane.position.set(0, yCenter, d / 2 + 0.04);
  pane.castShadow = false;
  pane.receiveShadow = false;
  group.add(pane);
}

function brickMaterial(w, h) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.22,
  });
  if (brickMap) {
    const map = brickMap.clone();
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.repeat.set(Math.max(1, w / 4.2), Math.max(1, h / 2.4));
    map.needsUpdate = true;
    mat.map = map;
  } else mat.color.set(0xc5c8ce);
  if (brickNor) {
    const nor = brickNor.clone();
    nor.wrapS = THREE.RepeatWrapping;
    nor.wrapT = THREE.RepeatWrapping;
    nor.colorSpace = THREE.NoColorSpace;
    nor.repeat.copy(mat.map?.repeat || new THREE.Vector2(Math.max(1, w / 4.2), Math.max(1, h / 2.4)));
    nor.needsUpdate = true;
    mat.normalMap = nor;
    mat.normalScale = new THREE.Vector2(rich ? 0.85 : 0.45, rich ? 0.85 : 0.45);
  }
  return mat;
}

let shedGlass = null;
function shedWindow() {
  if (!shedGlass) {
    shedGlass = trackGlow(new THREE.MeshStandardMaterial({
      color: 0xb7d7ea,
      emissive: 0xffb15a,
      roughness: 0.18,
      metalness: 0.45,
      envMapIntensity: 0.7,
    }), 0.25, 0.9);
  }
  return shedGlass;
}

function shopMaterial(style, w) {
  const map = style.shop.map.clone();
  const emissive = style.shop.emissive.clone();
  map.repeat.set(Math.max(1, w / 8), 1);
  emissive.repeat.copy(map.repeat);
  const mat = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: emissive,
    emissive: 0xfff0d8,
    roughness: 0.45,
    metalness: 0.08,
    envMapIntensity: 0.55,
  });
  return trackGlow(mat, 0.18, 1.65);
}

function addBox(group, w, h, d, y, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.y = y;
  mesh.castShadow = rich;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addSign(group, style, w, y, z, rng) {
  const ad = ADS[Math.floor(rng() * ADS.length)];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14080f';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = style.trimHex;
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 152, 512, 8);
  ctx.strokeStyle = '#ff4fd8';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 18, 484, 124);
  ctx.fillStyle = '#ffe7c2';
  ctx.font = '700 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ad[0], 256, 78);
  ctx.fillStyle = '#7ef6ff';
  ctx.font = '32px sans-serif';
  ctx.fillText(ad[1], 256, 124);
  const tex = canvasTex(canvas, anisotropy);
  const mat = trackGlow(new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    roughness: 0.35,
    metalness: 0.05,
  }), 0.7, 1.8);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.8, 7.5), 2.1), mat);
  board.position.set(0, y, z);
  group.add(board);
}

export function makeBuilding(kind, rng) {
  const style = styles[Math.floor(rng() * styles.length)];
  const group = new THREE.Group();
  group.userData.tint = style.hex;
  if (kind === 'tower') {
    const w = 14 + rng() * 4;
    const d = 12 + rng() * 4;
    const h = 32 + rng() * 22;
    addBox(group, w, h, d, h / 2, wallMaterial(style, w, h));
    addCurtain(group, w, h, d, h * 0.56);
    if (rich) {
      const floors = Math.max(4, Math.floor(h / 4.2));
      for (let i = 1; i < floors; i += 2) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.12, 0.72), style.trim);
        slab.position.set(0, (i + 0.15) * (h / floors), d / 2 + 0.28);
        slab.castShadow = rich;
        group.add(slab);
      }
    }
    addBox(group, w * 0.68, h * 0.22, d * 0.68, h + h * 0.11, wallMaterial(style, w * 0.7, h * 0.22));
    addBox(group, w * 0.38, 2.4, d * 0.38, h + h * 0.22 + 1.3, style.trim);
    addBox(group, w + 0.5, 0.45, d + 0.5, h + 0.2, style.trim);
    if (rng() > 0.35) addSign(group, style, w, h * 0.72, d / 2 + 0.18, rng);
  } else if (kind === 'house') {
    const w = 11 + rng() * 3;
    const d = 9 + rng() * 2;
    const h = 6.5 + rng() * 2.2;
    addBox(group, w, h, d, h / 2, wallMaterial(style, w, h));
    addBox(group, w + 0.7, 0.4, d + 0.7, h + 0.15, style.trim);
    addBox(group, w * 0.92, 0.35, d * 0.92, h + 0.45, style.roof);
    addBox(group, 0.7, 1.6, 0.7, h + 1.3, style.trim);
    const front = addBox(group, w * 0.72, 2.2, 0.12, 1.4, shopMaterial(style, w));
    front.position.z = d / 2 + 0.04;
  } else if (kind === 'industry') {
    const w = 18 + rng() * 8;
    const d = 14 + rng() * 4;
    const h = 8 + rng() * 4;
    addBox(group, w, h, d, h / 2, brickMaterial(w, h));
    if (rich) {
      for (let i = 0; i < 3; i += 1) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.95), shedWindow());
        win.position.set(-w * 0.22 + i * (w * 0.22), h * 0.62, d / 2 + 0.06);
        group.add(win);
      }
    }
    addBox(group, 1.4, h + 4, 1.4, (h + 4) / 2, style.trim);
    addBox(group, w, 0.35, d + 0.4, h + 0.1, style.roof);
  } else {
    const w = 16 + rng() * 6;
    const d = 13 + rng() * 4;
    const h = 11 + rng() * 8;
    addBox(group, w + 0.4, 3.3, d + 0.4, 1.65, shopMaterial(style, w));
    addBox(group, w, h, d, 3.3 + h / 2, wallMaterial(style, w, h));
    if (rng() > 0.5) addCurtain(group, w, h, d, 3.3 + h * 0.52);
    addBox(group, w + 0.8, 0.55, d + 0.8, 3.3 + h + 0.25, style.trim);
    addBox(group, w * 0.55, 1.4, d * 0.55, 3.3 + h + 1.15, style.trim);
    const floors = Math.floor(h / 3.2);
    for (let i = 1; i < floors; i += 2) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.1, 0.65), style.trim);
      slab.position.set(0, 3.5 + i * 3.1, d / 2 + 0.2);
      slab.castShadow = rich;
      group.add(slab);
    }
    if (rng() > 0.4) addSign(group, style, w, 3.3 + h * 0.62, d / 2 + 0.28, rng);
  }
  collapseBuilding(group);
  return group;
}

function collapseBuilding(group) {
  const buckets = new Map();
  const meshes = [];
  group.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj);
  });
  for (const mesh of meshes) {
    const list = buckets.get(mesh.material) || [];
    list.push(mesh);
    buckets.set(mesh.material, list);
  }
  for (const [material, list] of buckets) {
    if (list.length < 2) continue;
    const geos = [];
    for (const mesh of list) {
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrix);
      geos.push(geo);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = rich;
    mesh.receiveShadow = true;
    for (const old of list) old.removeFromParent();
    group.add(mesh);
    for (const geo of geos) geo.dispose();
  }
}
