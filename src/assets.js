import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = import.meta.env.BASE_URL;

const OUTFITS = {
  male: { skin: 0xd7a06a, hair: 0x1b120d, cloth: 0xff6a14, pants: 0x1e2433 },
  female: { skin: 0xe8b898, hair: 0x4a2a1c, cloth: 0xff4f92, pants: 0x2a1830 },
  worker: { skin: 0xc68642, hair: 0x24160f, cloth: 0xe0a020, pants: 0x314028 },
  suit: { skin: 0xc49a74, hair: 0x141414, cloth: 0x1c3148, pants: 0x141820 },
  classy: { skin: 0xc9a07a, hair: 0x9a9a9a, cloth: 0xf2f2f4, pants: 0x1a1c22 },
  suitf: { skin: 0xe0b090, hair: 0x111111, cloth: 0xf4f0ea, pants: 0xc6a15a },
  casual2: { skin: 0xf0c2a0, hair: 0x6a3418, cloth: 0xffe14a, pants: 0xff4fad },
};

const CLIP_ALIAS = {
  Gun_Shoot: 'Shoot_OneHanded',
  HitRecieve: 'RecieveHit',
  Punch_Right: 'Punch',
};

function addTriplanarUv(geometry) {
  if (!geometry || geometry.getAttribute('uv')) return;
  const pos = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  if (!pos) return;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = normal ? Math.abs(normal.getX(i)) : 0;
    const ny = normal ? Math.abs(normal.getY(i)) : 1;
    const nz = normal ? Math.abs(normal.getZ(i)) : 0;
    let u = x;
    let v = y;
    if (nx >= ny && nx >= nz) {
      u = z;
      v = y;
    } else if (nz >= ny) {
      u = x;
      v = y;
    } else {
      u = x;
      v = z;
    }
    uv[i * 2] = u * 3.1;
    uv[i * 2 + 1] = v * 3.1;
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

function paintMaterial(mat, outfit, meshName = '', maps = {}) {
  const next = mat.clone();
  const name = next.name || '';
  const mesh = meshName || '';
  if (/skin_darker/i.test(name)) {
    next.color.setHex(outfit.skin);
    next.color.multiplyScalar(0.72);
    next.roughness = 0.58;
    next.metalness = 0;
  } else if (/skin|face/i.test(name)) {
    next.color.setHex(outfit.skin);
    if (/face/i.test(name)) {
      next.color.offsetHSL(0, 0.04, 0.06);
      next.roughness = 0.42;
    } else next.roughness = 0.62;
    next.metalness = 0;
  } else if (/^eye$/i.test(name) || name === 'Eye') {
    next.color.setHex(0x16324a);
    next.emissive?.setHex(0x16324a);
    if ('emissiveIntensity' in next) next.emissiveIntensity = 0.45;
    next.roughness = 0.18;
  } else if (/hair|eyebrow|moustache/i.test(name)) {
    next.color.setHex(outfit.hair);
    next.roughness = 0.32;
    next.metalness = 0.14;
  } else if (/belt|shoe|feet/i.test(name) || /feet|shoe/i.test(mesh)) {
    next.color.setHex(0x1a1a1a);
    next.roughness = 0.48;
    next.metalness = 0.18;
  } else if (/pant/i.test(name) || /leg/i.test(mesh)) {
    next.color.setHex(outfit.pants ?? 0x1e2433);
    next.map = maps.denim || null;
    next.roughness = 0.88;
    next.metalness = 0.02;
  } else if (/shirt|vest|jacket/i.test(name)) {
    next.color.setHex(outfit.cloth);
    next.map = maps.linen || maps.cloth || null;
    if (maps.clothNor) {
      next.normalMap = maps.clothNor;
      next.normalScale = new THREE.Vector2(0.62, 0.62);
    }
    if (/vest/i.test(name)) next.color.multiplyScalar(0.82);
    next.roughness = /jacket/i.test(name) ? 0.52 : 0.76;
    next.metalness = /jacket/i.test(name) ? 0.1 : 0.03;
  } else if (/black/i.test(name)) {
    next.color.setHex(outfit.cloth);
    next.color.multiplyScalar(0.45);
    next.map = maps.cloth || null;
    if (maps.clothNor) {
      next.normalMap = maps.clothNor;
      next.normalScale = new THREE.Vector2(0.35, 0.35);
    }
    next.roughness = 0.62;
    next.metalness = 0.04;
  }
  if ('envMapIntensity' in next) next.envMapIntensity = next.map ? 0.38 : 0.46;
  return next;
}

function aliasClips(clips) {
  const seen = new Set();
  const out = [];
  for (const clip of clips) {
    const raw = clip.name.includes('|') ? clip.name.split('|').pop() : clip.name;
    const name = CLIP_ALIAS[raw] || raw;
    if (seen.has(name)) continue;
    seen.add(name);
    const copy = clip.clone();
    copy.name = name;
    copy.tracks = copy.tracks.filter((track) => !track.name.endsWith('.scale'));
    for (const track of copy.tracks) {
      if (!/hips|root/i.test(track.name) || !track.name.endsWith('.position')) continue;
      const values = track.values;
      for (let i = 0; i < values.length; i += 3) {
        values[i] = 0;
        values[i + 2] = 0;
      }
    }
    out.push(copy);
  }
  return out;
}

function cheapLambert(mat) {
  const next = new THREE.MeshLambertMaterial({
    color: mat.color ? mat.color.clone() : 0xffffff,
    map: mat.map || null,
    emissive: mat.emissive ? mat.emissive.clone() : 0x000000,
    emissiveIntensity: mat.emissiveIntensity ?? 1,
    transparent: !!mat.transparent,
    opacity: mat.opacity ?? 1,
  });
  next.name = mat.name || '';
  return next;
}

function paintRoot(root, shirt, maps = {}, lite = false) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = !lite;
    obj.receiveShadow = !lite;
    obj.frustumCulled = true;
    addTriplanarUv(obj.geometry);
    if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => paintMaterial(m, shirt, obj.name, maps));
    else if (obj.material) obj.material = paintMaterial(obj.material, shirt, obj.name, maps);
    if (lite) {
      if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => cheapLambert(m));
      else if (obj.material) obj.material = cheapLambert(obj.material);
    }
  });
}

const carMaps = new WeakMap();

/** Kenney cars share one palette. Split it into paint, glass, and rubber so the sky reflects. */
function carResponseMaps(source) {
  const image = source?.image;
  if (!image?.width || !image.height) return null;
  if (carMaps.has(image)) return carMaps.get(image);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const roughC = document.createElement('canvas');
  const metalC = document.createElement('canvas');
  roughC.width = metalC.width = canvas.width;
  roughC.height = metalC.height = canvas.height;
  const rough = roughC.getContext('2d').createImageData(canvas.width, canvas.height);
  const metal = metalC.getContext('2d').createImageData(canvas.width, canvas.height);
  for (let i = 0; i < src.data.length; i += 4) {
    const r = src.data[i];
    const g = src.data[i + 1];
    const b = src.data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = (r + g + b) / 3;
    const sat = max - min;
    let roughness = 0.34;
    let metalness = 0.62;
    if (lum < 28) {
      roughness = 0.94;
      metalness = 0.02;
    } else if (b > r + 18 && b > g + 8 && lum > 140 && sat < 90) {
      roughness = 0.05;
      metalness = 0.92;
    } else if (sat < 22 && lum > 210) {
      roughness = 0.16;
      metalness = 0.88;
    } else if (sat < 28 && lum < 110) {
      roughness = 0.48;
      metalness = 0.42;
    }
    const rv = Math.round(roughness * 255);
    const mv = Math.round(metalness * 255);
    rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = rv;
    metal.data[i] = metal.data[i + 1] = metal.data[i + 2] = mv;
    rough.data[i + 3] = metal.data[i + 3] = 255;
  }
  roughC.getContext('2d').putImageData(rough, 0, 0);
  metalC.getContext('2d').putImageData(metal, 0, 0);
  const pack = {
    rough: new THREE.CanvasTexture(roughC),
    metal: new THREE.CanvasTexture(metalC),
  };
  for (const tex of [pack.rough, pack.metal]) {
    tex.flipY = source.flipY;
    tex.wrapS = source.wrapS;
    tex.wrapT = source.wrapT;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
  }
  carMaps.set(image, pack);
  return pack;
}

const carLamps = [];

const LAMP_KIND = {
  Headlights: 'head',
  WhiteLights: 'head',
  TailLights: 'tail',
  BlueLights: 'blue',
};

function finishCar(root, paint = 0, lite = false) {
  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const name = mat.name || '';
      const lamp = LAMP_KIND[name];
      if (mat.map) {
        if (paint) mat.color.set(paint);
        if (lite) {
          mat.roughness = 0.46;
          mat.metalness = 0.18;
          mat.roughnessMap = null;
          mat.metalnessMap = null;
          if ('envMapIntensity' in mat) mat.envMapIntensity = 0.35;
        } else {
          const maps = carResponseMaps(mat.map);
          if (maps) {
            mat.roughnessMap = maps.rough;
            mat.metalnessMap = maps.metal;
            mat.roughness = 1;
            mat.metalness = 1;
            if ('envMapIntensity' in mat) mat.envMapIntensity = 1.05;
          }
        }
      } else if (lamp && mat.emissive) {
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity = 0.2;
        mat.toneMapped = true;
        carLamps.push({ mat, kind: lamp });
      } else if (name === 'Windows') {
        mat.color.set(0x243246);
        mat.roughness = 0.08;
        mat.metalness = 0.72;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 1.15;
      } else if (name === 'Black' || name === 'Grey') {
        mat.roughness = 0.92;
        mat.metalness = 0.04;
      } else if (mat.color) {
        if (paint && (name === 'LightBlue' || name === 'Blue' || name === 'White' || name === 'Orange')) mat.color.set(paint);
        mat.roughness = 0.38;
        mat.metalness = 0.28;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.85;
      }
      mat.needsUpdate = true;
    }
  });
}

export function setCarLamps(night) {
  const glow = Math.max(0, Math.min(1, night));
  const pulse = Math.sin(performance.now() * 0.012) > 0 ? 1 : 0.08;
  for (const lamp of carLamps) {
    if (lamp.kind === 'head') lamp.mat.emissiveIntensity = 0.04 + glow * glow * 3.1;
    else if (lamp.kind === 'tail') lamp.mat.emissiveIntensity = 0.22 + glow * 2.1;
    else lamp.mat.emissiveIntensity = (0.35 + glow * 2.4) * pulse;
  }
}

function tuneStatic(root, veg = false) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      if (veg) {
        mat.roughness = 0.92;
        mat.metalness = 0;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.22;
      } else {
        mat.roughness = Math.min(mat.roughness ?? 0.6, 0.62);
        mat.metalness = Math.max(mat.metalness ?? 0, 0.06);
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.85;
      }
      mat.needsUpdate = true;
    }
  });
}

function groundCenter(root, scale, yaw = 0) {
  root.rotation.set(0, yaw, 0);
  root.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.z);
  const s = scale.axis === 'y' ? scale.value / Math.max(0.001, size.y) : scale.value / Math.max(0.001, longest);
  root.scale.setScalar(s);
  if (scale.axis !== 'y' && size.x > size.z) root.rotation.y += Math.PI / 2;
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  const center = fitted.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= fitted.min.y;
  root.updateMatrixWorld(true);
  const done = new THREE.Box3().setFromObject(root);
  const foot = Math.max(done.max.x - done.min.x, done.max.z - done.min.z);
  if (scale.maxFoot && foot > scale.maxFoot) {
    const shrink = scale.maxFoot / foot;
    root.scale.multiplyScalar(shrink);
    root.position.multiplyScalar(shrink);
    root.updateMatrixWorld(true);
  }
  return root;
}

async function loadGltf(loader, url) {
  return loader.loadAsync(url);
}

const EXTRA_PEOPLE = ['female', 'worker', 'suit', 'classy', 'suitf', 'casual2'];

export async function loadExtraPeople(assets) {
  const loader = new GLTFLoader();
  await Promise.all(EXTRA_PEOPLE.map(async (name) => {
    if (assets.people[name]) return;
    const gltf = await loadGltf(loader, `${BASE}models/people/${name}.glb`);
    const template = SkeletonUtils.clone(gltf.scene);
    paintRoot(template, OUTFITS[name], assets.clothMaps || {}, assets.rideQuality === 'low');
    groundCenter(template, { axis: 'y', value: 1.84 });
    assets.people[name] = { template, clips: aliasClips(gltf.animations) };
  }));
}

const CAR_FILES = ['sedan', 'suv', 'hatchback-sports', 'police', 'taxi', 'race', 'sedan-sports'];
const CRITICAL_CARS = ['sedan'];

const TEXTURED_RIDES = new Set(['sedan', 'sedan-sports']);

function swapCarMap(root, map) {
  if (!map) return;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat?.map) mat.map = map;
    }
  });
}

function addRideLamps(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const alongZ = size.z >= size.x;
  const head = new THREE.MeshStandardMaterial({
    color: 0xfff4d2,
    emissive: 0xfff1c8,
    emissiveIntensity: 0.2,
    roughness: 0.28,
    metalness: 0.1,
  });
  const tail = new THREE.MeshStandardMaterial({
    color: 0xff3030,
    emissive: 0xff2020,
    emissiveIntensity: 0.28,
    roughness: 0.34,
    metalness: 0.08,
  });
  carLamps.push({ mat: head, kind: 'head' }, { mat: tail, kind: 'tail' });
  const lampW = Math.max(0.16, (alongZ ? size.x : size.z) * 0.12);
  const lampH = Math.max(0.08, size.y * 0.08);
  const y = box.min.y + size.y * 0.46;
  const side = (alongZ ? size.x : size.z) * 0.28;
  const front = alongZ ? box.max.z - 0.03 : box.max.x - 0.03;
  const back = alongZ ? box.min.z + 0.03 : box.min.x + 0.03;
  for (const sign of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? lampW : 0.04, lampH, alongZ ? 0.04 : lampW), head);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? lampW * 0.9 : 0.04, lampH * 0.8, alongZ ? 0.04 : lampW * 0.9), tail);
    lamp.userData.keep = true;
    rear.userData.keep = true;
    lamp.castShadow = false;
    rear.castShadow = false;
    if (alongZ) {
      lamp.position.set(sign * side, y, front);
      rear.position.set(sign * side, y, back);
    } else {
      lamp.position.set(front, y, sign * side);
      rear.position.set(back, y, sign * side);
    }
    root.attach(lamp);
    root.attach(rear);
  }
}

function meshParts(mesh, rel) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (mats.length === 1 || !mesh.geometry.groups?.length) {
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(rel);
    if (geo.index) geo.clearGroups();
    return [{ geo, mat: mats[0], cast: mesh.castShadow }];
  }
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const parts = [];
  for (const group of source.groups) {
    const geo = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      const attr = source.getAttribute(key);
      if (!attr) continue;
      const slice = attr.array.slice(group.start * attr.itemSize, (group.start + group.count) * attr.itemSize);
      geo.setAttribute(key, new THREE.BufferAttribute(slice.slice(), attr.itemSize));
    }
    geo.applyMatrix4(rel);
    parts.push({ geo, mat: mats[group.materialIndex] || mats[0], cast: mesh.castShadow });
  }
  return parts;
}

/** Bake a car into one mesh per material so traffic costs fewer draw calls. */
function mergeCarDraws(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const doomed = [];
  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.keep) return;
    const rel = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld);
    for (const part of meshParts(obj, rel)) {
      const key = part.mat?.uuid || 'mat';
      if (!buckets.has(key)) buckets.set(key, { mat: part.mat, geos: [], cast: part.cast });
      buckets.get(key).geos.push(part.geo);
    }
    doomed.push(obj);
  });
  if (!doomed.length) return;
  const merged = [];
  for (const bucket of buckets.values()) {
    const indexed = bucket.geos.every((geo) => !!geo.index);
    const flat = indexed ? bucket.geos : bucket.geos.map((geo) => (geo.index ? geo.toNonIndexed() : geo));
    const geo = flat.length === 1 ? flat[0] : mergeGeometries(flat, false);
    if (!geo) return;
    const mesh = new THREE.Mesh(geo, bucket.mat);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    merged.push(mesh);
  }
  for (const obj of doomed) obj.parent?.remove(obj);
  for (const mesh of merged) root.add(mesh);
}

function prepCar(scene, name, assets = {}) {
  const root = scene.clone(true);
  const lite = assets.rideQuality === 'low';
  tuneStatic(root);
  if (lite) swapCarMap(root, assets.carLite);
  finishCar(root, name === 'sedan-sports' ? 0xff6a14 : 0, lite);
  const length = name === 'suv' ? 4.9 : name === 'sedan-sports' ? 4.7 : 4.5;
  groundCenter(root, { axis: 'z', value: length });
  if (TEXTURED_RIDES.has(name) && !lite) addRideLamps(root);
  mergeCarDraws(root);
  if (lite) {
    const remap = new Map();
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material || Array.isArray(obj.material)) return;
      const next = cheapLambert(obj.material);
      remap.set(obj.material, next);
      obj.material = next;
      obj.castShadow = false;
    });
    for (const lamp of carLamps) {
      if (remap.has(lamp.mat)) lamp.mat = remap.get(lamp.mat);
    }
  }
  return root;
}

export async function loadExtraCars(assets, onProgress) {
  const loader = new GLTFLoader();
  const jobs = [];
  for (const name of CAR_FILES) {
    if (!assets.cars?.[name]) jobs.push({ key: name, url: `${BASE}models/car/${name}.glb` });
  }
  if (!assets.boat) jobs.push({ key: 'boat', url: `${BASE}models/watercraft/boat-speed-a.glb` });
  if (!jobs.length) return assets;
  let done = 0;
  await Promise.all(jobs.map(async (job) => {
    const gltf = await loadGltf(loader, job.url);
    if (job.key === 'boat') {
      const boat = gltf.scene.clone(true);
      tuneStatic(boat);
      groundCenter(boat, { axis: 'z', value: 6.2 });
      assets.boat = boat;
    } else {
      assets.cars[job.key] = prepCar(gltf.scene, job.key, assets);
    }
    done += 1;
    onProgress?.(`车队 ${done}/${jobs.length}`);
  }));
  return assets;
}

export async function loadGameAssets(renderer, onProgress, quality = 'high') {
  const loader = new GLTFLoader();
  const jobs = [];
  const peopleFiles = ['male'];
  const carFiles = CRITICAL_CARS;
  const push = (key, url) => jobs.push({ key, url });
  for (const name of peopleFiles) push(`people:${name}`, `${BASE}models/people/${name}.glb`);
  for (const name of carFiles) push(`car:${name}`, `${BASE}models/car/${name}.glb`);
  push('palm', `${BASE}models/nature/tree_palmDetailedTall.glb`);
  push('palmTall', `${BASE}models/nature/tree_palmTall.glb`);
  push('pistol', `${BASE}models/weapon/pistol.glb`);
  push('light', `${BASE}models/roads/light-curved.glb`);
  push('sign', `${BASE}models/roads/sign-highway.glb`);
  push('awning', `${BASE}models/commercial/detail-awning.glb`);
  push('parasol', `${BASE}models/commercial/detail-parasol-a.glb`);

  const loaded = {};
  let done = 0;
  await Promise.all(jobs.map(async (job) => {
    const gltf = await loadGltf(loader, job.url);
    loaded[job.key] = gltf;
    done += 1;
    onProgress?.(`模型 ${done}/${jobs.length}`);
  }));

  const aniso = quality === 'low' ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4);
  const texLoader = new THREE.TextureLoader();
  const loadSurface = async (url, colorSpace) => {
    try {
      const tex = await texLoader.loadAsync(url);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = colorSpace;
      tex.anisotropy = aniso;
      return tex;
    } catch {
      return null;
    }
  };
  onProgress?.('地面');
  const low = quality === 'low';
  const folder = `${BASE}textures/${low ? 'lite/' : ''}`;
  const named = (file, colorSpace) => loadSurface(`${folder}${file}`, colorSpace);
  const full = (file, colorSpace) => loadSurface(`${BASE}textures/${file}`, colorSpace);
  const [road, roadNor, roadRough, walk, walkNor, walkRough, stucco, stuccoNor, sand, grass, brick, brickNor, cloth, clothNor, denim, linen, glassEmit, glassNor, glassRough, carLite] = await Promise.all([
    named('road.jpg', THREE.SRGBColorSpace),
    low ? null : named('road_nor.jpg', THREE.NoColorSpace),
    low ? null : named('road_rough.jpg', THREE.NoColorSpace),
    named('walk.jpg', THREE.SRGBColorSpace),
    low ? null : named('walk_nor.jpg', THREE.NoColorSpace),
    low ? null : named('walk_rough.jpg', THREE.NoColorSpace),
    named('stucco.jpg', THREE.SRGBColorSpace),
    low ? null : named('stucco_nor.jpg', THREE.NoColorSpace),
    named('sand.jpg', THREE.SRGBColorSpace).then((tex) => tex || full('sand.jpg', THREE.SRGBColorSpace)),
    named('grass.jpg', THREE.SRGBColorSpace).then((tex) => tex || full('grass.jpg', THREE.SRGBColorSpace)),
    named('brick.jpg', THREE.SRGBColorSpace).then((tex) => tex || full('brick.jpg', THREE.SRGBColorSpace)),
    low ? null : full('brick_nor.jpg', THREE.NoColorSpace),
    full('cloth.jpg', THREE.SRGBColorSpace),
    low ? null : full('cloth_nor.jpg', THREE.NoColorSpace),
    full('denim.jpg', THREE.SRGBColorSpace),
    named('linen.jpg', THREE.SRGBColorSpace),
    low ? null : full('glass_emit.jpg', THREE.SRGBColorSpace),
    low ? null : full('glass_nor.jpg', THREE.NoColorSpace),
    low ? null : full('glass_rough.jpg', THREE.NoColorSpace),
    low ? loadSurface(`${BASE}models/car/Textures/colormap-lite.png`, THREE.SRGBColorSpace).then((tex) => {
      if (!tex) return null;
      tex.flipY = false;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      return tex;
    }) : null,
  ]);
  let asphalt = road;
  let asphaltNor = roadNor;
  let asphaltRough = roadRough;
  let concrete = walk;
  let concreteNor = walkNor;
  let plaster = stucco;
  let plasterNor = stuccoNor;
  if (!asphalt) asphalt = await full('asphalt.jpg', THREE.SRGBColorSpace);
  if (!low && !asphaltNor) asphaltNor = await full('asphalt_nor.jpg', THREE.NoColorSpace);
  if (!concrete) concrete = await full('concrete.jpg', THREE.SRGBColorSpace);
  if (!low && !concreteNor) concreteNor = await full('concrete_nor.jpg', THREE.NoColorSpace);
  if (!plaster) plaster = await full('plaster.jpg', THREE.SRGBColorSpace);
  if (!low && !plasterNor) plasterNor = await full('plaster_nor.jpg', THREE.NoColorSpace);
  for (const tex of [glassEmit, glassNor, glassRough]) {
    if (!tex) continue;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  if (cloth) cloth.repeat.set(1, 1);
  if (denim) denim.repeat.set(1, 1);
  if (linen) linen.repeat.set(1, 1);
  if (clothNor) {
    clothNor.wrapS = THREE.RepeatWrapping;
    clothNor.wrapT = THREE.RepeatWrapping;
  }
  const clothMaps = { cloth, clothNor, denim, linen };

  const people = {};
  for (const name of peopleFiles) {
    const gltf = loaded[`people:${name}`];
    const template = SkeletonUtils.clone(gltf.scene);
    paintRoot(template, OUTFITS[name], clothMaps, low);
    groundCenter(template, { axis: 'y', value: 1.84 });
    people[name] = { template, clips: aliasClips(gltf.animations) };
  }

  const cars = {};
  const ridePack = { rideQuality: quality, carLite };
  for (const name of carFiles) cars[name] = prepCar(loaded[`car:${name}`].scene, name, ridePack);

  const palm = loaded.palm.scene.clone(true);
  tuneStatic(palm, true);
  groundCenter(palm, { axis: 'y', value: 12 });
  const palmTall = loaded.palmTall.scene.clone(true);
  tuneStatic(palmTall, true);
  groundCenter(palmTall, { axis: 'y', value: 14 });

  const pistol = loaded.pistol.scene.clone(true);
  tuneStatic(pistol);
  groundCenter(pistol, { axis: 'z', value: 0.32 });

  const light = loaded.light.scene.clone(true);
  tuneStatic(light);
  groundCenter(light, { axis: 'y', value: 7.5 });
  const sign = loaded.sign.scene.clone(true);
  tuneStatic(sign);
  groundCenter(sign, { axis: 'y', value: 4.2 });
  const awning = loaded.awning.scene.clone(true);
  tuneStatic(awning);
  groundCenter(awning, { axis: 'z', value: 3.2 });
  const parasol = loaded.parasol.scene.clone(true);
  tuneStatic(parasol);
  groundCenter(parasol, { axis: 'y', value: 2.6 });

  let environment = null;
  try {
    onProgress?.('天空');
    if (quality === 'low') {
      environment = null;
    } else {
      const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
      const loader = new RGBELoader();
      const pmrem = new THREE.PMREMGenerator(renderer);
      let hdr;
      try {
        hdr = await loader.loadAsync(`${BASE}models/sky/miami_day_1k.hdr`);
      } catch {
        hdr = await loader.loadAsync(`${BASE}models/sky/venice_sunset_1k.hdr`);
      }
      environment = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
    }
  } catch {
    environment = null;
  }

  return {
    people,
    cars,
    boat: null,
    surfaces: {
      asphalt, asphaltNor, asphaltRough, sand, concrete, concreteNor, grass, plaster, plasterNor, brick, brickNor,
      walkRough, glassEmit, glassNor, glassRough,
    },
    clothMaps,
    rideQuality: quality,
    carLite,
    palm,
    palmTall,
    pistol,
    light,
    sign,
    awning,
    parasol,
    environment,
  };
}
