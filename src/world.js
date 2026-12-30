import * as THREE from 'three';
import { BILLBOARDS, KIOSKS, STREET_SIGNS } from './chain.js';
import { PIERS, WORLD, inWater } from './config.js';
import { mulberry32 } from './util.js';
import { applyNight, initFacades, makeBuilding, proxyFacadeMaps, trackGlow } from './facades.js';
import { getPrices, peekHistory } from './prices.js';

function pushRibbon(positions, normals, uvs, ax, az, bx, bz, half, y, tile) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * half;
  const nz = (dx / len) * half;
  const uLen = len / tile;
  const vSpan = (half * 2) / tile;
  const corners = [
    [ax + nx, y, az + nz, 0, 0],
    [bx + nx, y, bz + nz, uLen, 0],
    [bx - nx, y, bz - nz, uLen, vSpan],
    [ax - nx, y, az - nz, 0, vSpan],
  ];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    const c = corners[i];
    positions.push(c[0], c[1], c[2]);
    normals.push(0, 1, 0);
    uvs.push(c[3], c[4]);
  }
}

function meshFrom(material, draw) {
  const positions = [];
  const normals = [];
  const uvs = [];
  draw(positions, normals, uvs);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

function lines(min, max, step) {
  const out = [];
  for (let v = min; v <= max + 0.1; v += step) out.push(Math.round(v));
  return out;
}

function distToSeg(x, z, seg) {
  const dx = seg.bx - seg.ax;
  const dz = seg.bz - seg.az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((x - seg.ax) * dx + (z - seg.az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = seg.ax + dx * t;
  const pz = seg.az + dz * t;
  return Math.hypot(x - px, z - pz);
}

function repeatMat(map, normal, repeatX, repeatY, rough, color = 0xffffff, normalScale = 0.9, roughMap = null) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: 0.04,
    envMapIntensity: 0.42,
  });
  if (map) {
    const tex = map.clone();
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    mat.map = tex;
  }
  if (normal) {
    const tex = normal.clone();
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    mat.normalMap = tex;
    mat.normalScale = new THREE.Vector2(normalScale, normalScale);
  }
  if (roughMap) {
    const tex = roughMap.clone();
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    mat.roughnessMap = tex;
  }
  return mat;
}

function money(n) {
  if (!Number.isFinite(n) || n <= 0) return '--';
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 100) return String(Math.round(n));
  if (n >= 1) return n.toFixed(2);
  return n.toFixed(4);
}

function quoteLine(step) {
  const p = getPrices();
  if (step % 2 === 0) return `BTC ${money(p.BTC)}   ETH ${money(p.ETH)}   SOL ${money(p.SOL)}`;
  return `ORNG ${money(p.ORNG)}   DOGE ${money(p.DOGE)}   VICE ${money(p.VICE)}`;
}

function paintKline(ctx, name, values, w, h) {
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, w, h);
  const first = values[0] || 1;
  const last = values[values.length - 1] || first;
  const up = last >= first;
  const tone = up ? '#3dde73' : '#ff4d5a';
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = '#fff4e4';
  ctx.font = `700 ${Math.round(h * 0.16)}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 18, h * 0.22);
  ctx.fillStyle = tone;
  ctx.font = `700 ${Math.round(h * 0.14)}px sans-serif`;
  ctx.textAlign = 'right';
  const pct = first ? ((last - first) / first) * 100 : 0;
  ctx.fillText(`${up ? '+' : ''}${pct.toFixed(2)}%`, w - 18, h * 0.22);
  if (values.length < 2) return;
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < Math.abs(max) * 0.002) {
    min *= 0.98;
    max *= 1.02;
  }
  const top = h * 0.36;
  const bot = h * 0.86;
  const span = Math.max(1, values.length - 1);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((value, i) => {
    const x = 18 + (i / span) * (w - 36);
    const y = bot - ((value - min) / (max - min || 1)) * (bot - top);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  const candleW = Math.max(4, (w - 40) / values.length - 3);
  for (let i = 1; i < values.length; i += 1) {
    const prev = values[i - 1];
    const value = values[i];
    const x = 18 + (i / span) * (w - 36);
    const y1 = bot - ((prev - min) / (max - min || 1)) * (bot - top);
    const y2 = bot - ((value - min) / (max - min || 1)) * (bot - top);
    ctx.fillStyle = value >= prev ? '#3dde73' : '#ff4d5a';
    ctx.fillRect(x - candleW / 2, Math.min(y1, y2), candleW, Math.max(3, Math.abs(y2 - y1)));
  }
}

function paintTicker(ctx, name, line, accent) {
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#090712';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#3df0ff';
  ctx.fillRect(0, 10, 8, 108);
  ctx.fillStyle = '#ffe7c2';
  ctx.font = '700 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 24, 44);
  ctx.fillStyle = '#7ef6ff';
  ctx.font = '26px sans-serif';
  ctx.fillText(line, 24, 90);
}

export function buildWorld(scene, assets, quality = 'high') {
  const rng = mulberry32(20261122);
  const roads = [];
  const colliders = [];
  const buildings = [];
  const chunks = new Map();
  const signals = [];
  const root = new THREE.Group();
  root.name = 'city';
  scene.add(root);
  let detail = quality === 'high' ? 340 : 112;
  const lite = quality !== 'high';
  let seeCity = lite ? 260 : 520;
  let seeProps = lite ? 110 : 240;
  initFacades(assets.surfaces || {}, quality === 'high' ? 8 : 4, quality);

  const chunkOf = (x, z) => {
    const cx = Math.floor(x / 140);
    const cz = Math.floor(z / 140);
    const key = `${cx}:${cz}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      const group = new THREE.Group();
      const props = new THREE.Group();
      group.add(props);
      root.add(group);
      chunk = { group, props, cx: cx * 140 + 70, cz: cz * 140 + 70 };
      chunks.set(key, chunk);
    }
    return chunk;
  };

  const addRoad = (ax, az, bx, bz, half) => {
    roads.push({ ax, az, bx, bz, half });
  };

  const downtownX = lines(-174, 174, 58);
  const downtownZ = lines(-174, 174, 58);
  const suburbX = lines(250, 520, 54);
  const suburbZ = lines(-150, 150, 54);

  for (const z of downtownZ) addRoad(downtownX[0], z, downtownX[downtownX.length - 1], z, 7);
  for (const x of downtownX) addRoad(x, downtownZ[0], x, downtownZ[downtownZ.length - 1], 7);
  for (const z of suburbZ) addRoad(suburbX[0], z, suburbX[suburbX.length - 1], z, 5.5);
  for (const x of suburbX) addRoad(x, suburbZ[0], x, suburbZ[suburbZ.length - 1], 5.5);
  addRoad(-580, -250, 560, -250, 11);
  addRoad(-174, -250, -174, -174, 7);
  addRoad(174, -174, 250, -150, 6);
  addRoad(-400, -250, -400, -470, 8);
  addRoad(-560, -390, -230, -390, 12);
  addRoad(-190, 196, 500, 196, 6);
  addRoad(-174, 174, -174, 196, 6);
  addRoad(-190, 210, -190, 400, 6);

  const surf = assets.surfaces || {};
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1300),
    repeatMat(surf.grass, null, 70, 65, 0.96, 0x8fbf6a),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  const district = (x, z, w, d, map, color, repeat, normal = null) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      repeatMat(map, normal, w / repeat, d / repeat, 0.92, color, 0.7),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.012, z);
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  district(0, 0, 420, 420, surf.concrete, 0xf4f1ea, 6.5, surf.concreteNor);
  district(380, 300, 560, 180, surf.sand, 0xfff6ea, 7);
  district(-400, -400, 400, 260, surf.concrete, 0xe7e2d8, 8, surf.concreteNor);
  district(390, 0, 320, 340, surf.grass, 0x67a85a, 8);

  const roadMat = repeatMat(
    surf.asphalt, surf.asphaltNor, 1, 1,
    surf.asphaltRough ? 1 : 0.92, lite ? 0xe4e7ec : 0xffffff, lite ? 0.92 : 1.15, surf.asphaltRough || null,
  );
  root.add(meshFrom(roadMat, (positions, normals, uvs) => {
    for (const seg of roads) pushRibbon(positions, normals, uvs, seg.ax, seg.az, seg.bx, seg.bz, seg.half, 0.03, 3.2);
  }));
  const walkMat = repeatMat(
    surf.concrete, surf.concreteNor, 1, 1,
    surf.walkRough ? 0.96 : 0.88, 0xf7f4ee, lite ? 0.72 : 0.9, surf.walkRough || null,
  );
  root.add(meshFrom(walkMat, (positions, normals, uvs) => {
    for (const seg of roads) {
      const dx = seg.bx - seg.ax;
      const dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const inner = seg.half + 0.35;
      const outer = seg.half + 3.1;
      for (const side of [1, -1]) {
        const mid = (inner + outer) * 0.5;
        pushRibbon(
          positions, normals, uvs,
          seg.ax + nx * side * mid, seg.az + nz * side * mid,
          seg.bx + nx * side * mid, seg.bz + nz * side * mid,
          (outer - inner) * 0.5, 0.07, 2.4,
        );
      }
    }
  }));

  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.8, metalness: 0.02 });
  const curbPos = [];
  const curbNor = [];
  for (const seg of roads) {
    const dx = seg.bx - seg.ax;
    const dz = seg.bz - seg.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    for (const side of [1, -1]) {
      const ox = nx * side * (seg.half + 0.22);
      const oz = nz * side * (seg.half + 0.22);
      const y0 = 0.03;
      const y1 = 0.16;
      const a = [seg.ax + ox, y0, seg.az + oz];
      const b = [seg.bx + ox, y0, seg.bz + oz];
      const c = [seg.bx + ox, y1, seg.bz + oz];
      const d = [seg.ax + ox, y1, seg.az + oz];
      const quad = side > 0 ? [a, b, c, a, c, d] : [a, d, c, a, c, b];
      for (const v of quad) {
        curbPos.push(v[0], v[1], v[2]);
        curbNor.push(nx * side, 0, nz * side);
      }
    }
  }
  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNor, 3));
  const curbs = new THREE.Mesh(curbGeo, curbMat);
  curbs.receiveShadow = true;
  root.add(curbs);

  const paintLine = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6, metalness: 0.02 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf0c14a, roughness: 0.5, metalness: 0.04 });
  root.add(meshFrom(paintLine, (positions, normals, uvs) => {
    for (const seg of roads) {
      const dx = seg.bx - seg.ax;
      const dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      for (const side of [1, -1]) {
        const off = seg.half - 0.45;
        pushRibbon(
          positions, normals, uvs,
          seg.ax + nx * side * off, seg.az + nz * side * off,
          seg.bx + nx * side * off, seg.bz + nz * side * off,
          0.08, 0.055, 4,
        );
      }
    }
  }));
  root.add(meshFrom(dashMat, (positions, normals, uvs) => {
    for (const seg of roads) {
      const dx = seg.bx - seg.ax;
      const dz = seg.bz - seg.az;
      const len = Math.hypot(dx, dz);
      if (len < 40) continue;
      const steps = Math.floor(len / 9);
      for (let i = 0; i < steps; i += 2) {
        const t0 = (i + 0.2) / steps;
        const t1 = (i + 0.75) / steps;
        pushRibbon(
          positions, normals, uvs,
          seg.ax + dx * t0, seg.az + dz * t0,
          seg.ax + dx * t1, seg.az + dz * t1,
          0.11, 0.06, 2,
        );
      }
    }
  }));

  const stripe = new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.55 });
  const stripeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), stripe, 21);
  stripeMesh.receiveShadow = true;
  const stripeDummy = new THREE.Object3D();
  let stripeCount = 0;
  const addStripes = (x, z, alongX) => {
    for (let i = -3; i <= 3; i += 1) {
      stripeDummy.position.set(x + (alongX ? 0 : i * 0.9), 0.06, z + (alongX ? i * 0.9 : 0));
      stripeDummy.rotation.set(-Math.PI / 2, 0, 0);
      stripeDummy.scale.set(alongX ? 2.4 : 0.45, alongX ? 0.45 : 2.4, 1);
      stripeDummy.updateMatrix();
      stripeMesh.setMatrixAt(stripeCount, stripeDummy.matrix);
      stripeCount += 1;
    }
  };
  addStripes(0, 0, false);
  addStripes(0, 58, true);
  addStripes(58, 0, false);
  stripeMesh.instanceMatrix.needsUpdate = true;
  root.add(stripeMesh);

  const waterLite = quality === 'high' ? 0 : quality === 'mid' ? 0.55 : 1;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uDusk: { value: 0 },
      uLite: { value: waterLite },
      uSun: { value: new THREE.Vector3(0.4, 0.8, 0.2) },
      uHorizon: { value: new THREE.Color(0xf0c39a) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uLite;
      varying vec3 vPos;
      varying vec3 vNormal;
      void main() {
        vec3 p = position;
        float amp = mix(0.12, 0.04, uLite);
        float h = sin(p.x * 0.09 + uTime * 1.15) * amp;
        float dx = cos(p.x * 0.09 + uTime * 1.15) * 0.012;
        float dy = 0.0;
        if (uLite < 0.8) {
          h += sin(p.y * 0.06 - uTime * 0.85) * amp * 0.6;
          dy = cos(p.y * 0.06 - uTime * 0.85) * 0.006;
        }
        p.z += h + amp;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vPos = w.xyz;
        vNormal = normalize(mat3(modelMatrix) * vec3(-dx, -dy, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNight;
      uniform float uDusk;
      uniform float uLite;
      uniform vec3 uSun;
      uniform vec3 uHorizon;
      varying vec3 vPos;
      varying vec3 vNormal;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vPos);
        float fres = pow(1.0 - max(dot(viewDir, n), 0.0), mix(2.4, 3.4, uLite));
        float wave = sin(vPos.x * 0.11 + uTime * 0.9) * 0.7;
        if (uLite < 0.8) wave += sin(vPos.z * 0.08 - uTime * 0.7) * 0.45;
        wave = clamp(wave, -1.0, 1.0);
        vec3 dayDeep = vec3(0.01, 0.28, 0.54);
        vec3 dayShallow = vec3(0.18, 0.82, 0.76);
        vec3 nightDeep = vec3(0.01, 0.03, 0.09);
        vec3 nightShallow = vec3(0.05, 0.14, 0.28);
        vec3 deep = mix(dayDeep, nightDeep, uNight);
        vec3 shallow = mix(dayShallow, nightShallow, uNight);
        vec3 col = mix(deep, shallow, clamp(wave * 0.35 + 0.62, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.46, 0.12), uDusk * 0.55);
        vec3 sunDir = normalize(uSun);
        float spec = pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), mix(78.0, 40.0, uLite));
        col += vec3(1.0, 0.97, 0.86) * spec * (0.62 - uNight * 0.46);
        col += vec3(1.0, 0.62, 0.18) * spec * uDusk * 1.2;
        vec3 moonDir = normalize(vec3(-0.35, 0.72, 0.28));
        float moon = pow(max(dot(reflect(-moonDir, n), viewDir), 0.0), mix(48.0, 22.0, uLite));
        col += vec3(0.62, 0.74, 1.0) * moon * uNight * 0.42;
        float east = step(-180.0, vPos.x);
        float shore = (1.0 - smoothstep(348.0, 460.0, vPos.z)) * east;
        float neon = shore * uNight * (1.0 - uDusk);
        col = mix(col, vec3(0.96, 0.14, 0.46), neon * 0.88);
        col += vec3(0.2, 0.85, 1.0) * neon * 0.28;
        float foamBand = shore * smoothstep(0.42, 0.9, wave);
        col += vec3(0.92, 0.98, 0.96) * foamBand * mix(0.2, 0.08, uLite) * (1.0 - uNight * 0.55);
        col = mix(col, uHorizon, fres * mix(0.28, 0.1, uLite));
        float edge = smoothstep(348.0, 372.0, vPos.z);
        float alpha = mix(0.92, mix(0.22, 0.92, edge), east);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const oceanSeg = quality === 'high' ? [36, 12] : quality === 'mid' ? [14, 5] : [8, 3];
  const harborSeg = quality === 'high' ? [16, 10] : quality === 'mid' ? [8, 6] : [6, 4];
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(900, 240, oceanSeg[0], oceanSeg[1]), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(140, 0.055, 470);
  ocean.receiveShadow = false;
  root.add(ocean);
  const harbor = new THREE.Mesh(new THREE.PlaneGeometry(370, 320, harborSeg[0], harborSeg[1]), waterMat);
  harbor.rotation.x = -Math.PI / 2;
  harbor.position.set(-400, 0.055, 365);
  root.add(harbor);

  const pierMat = new THREE.MeshStandardMaterial({ color: 0x8d7358, roughness: 0.82, metalness: 0.04 });
  for (const pier of PIERS) {
    const w = pier.x1 - pier.x0;
    const d = pier.z1 - pier.z0;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), pierMat);
    mesh.position.set((pier.x0 + pier.x1) / 2, 0.2, (pier.z0 + pier.z1) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = quality === 'high';
    root.add(mesh);
    colliders.push({
      minX: pier.x0, maxX: pier.x1, minZ: pier.z0, maxZ: pier.z1, tall: false,
    });
  }

  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 22),
    repeatMat(surf.asphalt, surf.asphaltNor, 18, 2, surf.asphaltRough ? 0.92 : 0.78, 0xd5d8de, lite ? 0.45 : 0.85, surf.asphaltRough || null),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-400, 0.06, -390);
  runway.receiveShadow = true;
  root.add(runway);

  const reserved = [
    [0, 22, 10], [0, 58, 8], [58, 0, 8], [-58, 58, 14], [0, -58, 8], [0, -150, 10],
    [120, 214, 8], [230, 214, 8], [-168, 230, 8], [-500, -390, 16], [-380, 239, 8],
  ];
  const blockedSpot = (x, z, pad = 10) => reserved.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r + pad);
  const nearRoad = (x, z) => roads.some((seg) => distToSeg(x, z, seg) < seg.half + 3);

  const placeBuilding = (kind, x, z) => {
    if (inWater(x, z) || blockedSpot(x, z) || nearRoad(x, z)) return;
    if (z < -360 && z > -420 && x < -220 && x > -570) return;
    if (Math.abs(z + 250) < 16 && x > -580 && x < 560) return;
    const mesh = makeBuilding(kind, rng);
    const yaw = (Math.floor(rng() * 4) * Math.PI) / 2;
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.updateMatrixWorld(true);
    const fitted = new THREE.Box3().setFromObject(mesh);
    if (fitted.max.x - fitted.min.x > 30 || fitted.max.z - fitted.min.z > 30) {
      mesh.scale.multiplyScalar(0.8);
      mesh.updateMatrixWorld(true);
    }
    const box = new THREE.Box3().setFromObject(mesh);
    colliders.push({
      minX: box.min.x + 0.4,
      maxX: box.max.x - 0.4,
      minZ: box.min.z + 0.4,
      maxZ: box.max.z - 0.4,
      tall: true,
    });
    if (quality !== 'high') {
      mesh.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = false;
      });
    }
    chunkOf(x, z).group.add(mesh);
    const height = box.max.y - box.min.y;
    buildings.push({
      mesh,
      x,
      z,
      hx: (box.max.x - box.min.x) * 0.92,
      hy: height,
      hz: (box.max.z - box.min.z) * 0.92,
      yaw,
      tint: mesh.userData.tint || '#d9c3b0',
    });
  };

  const fillGrid = (xs, zs, kind, chance, downtown = false) => {
    for (let i = 0; i < xs.length - 1; i += 1) {
      for (let j = 0; j < zs.length - 1; j += 1) {
        if (rng() > chance) continue;
        const x = (xs[i] + xs[i + 1]) / 2;
        const z = (zs[j] + zs[j + 1]) / 2;
        let use = kind;
        if (downtown && Math.hypot(x, z) < 140 && rng() > 0.42) use = 'tower';
        placeBuilding(use, x, z);
      }
    }
  };
  fillGrid(downtownX, downtownZ, 'block', 0.94, true);
  fillGrid(suburbX, suburbZ, 'house', 0.82);
  for (const x of [-150, -120]) {
    for (const z of [220, 280, 340]) placeBuilding('industry', x, z);
  }
  for (const x of [-500, -420, -340]) placeBuilding('industry', x, -470);
  for (const x of [70, 160, 260, 370]) placeBuilding('block', x, 228);

  const proxyGeo = new THREE.BoxGeometry(1, 1, 1);
  const proxyMaps = proxyFacadeMaps(lite ? 2 : 4);
  const proxySide = trackGlow(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: proxyMaps.map,
    emissive: 0xffc2e4,
    emissiveMap: proxyMaps.emissive,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: lite ? 0.28 : 0.4,
  }), 0.05, lite ? 0.95 : 1.15);
  const proxyRoof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const proxyMat = [proxySide, proxySide, proxyRoof, proxyRoof, proxySide, proxySide];
  const inst = new THREE.InstancedMesh(proxyGeo, proxyMat, Math.max(1, buildings.length));
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  inst.count = buildings.length;
  inst.frustumCulled = false;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  buildings.forEach((b, i) => {
    dummy.position.set(b.x, b.hy / 2, b.z);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, new THREE.Color(b.tint));
  });
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  root.add(inst);

  const placeProp = (template, x, z, yaw = 0, s = 1) => {
    if (!template || inWater(x, z)) return;
    const mesh = template.clone(true);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.scale.multiplyScalar(s);
    mesh.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = false;
    });
    chunkOf(x, z).props.add(mesh);
  };

  const partsOf = (template) => {
    if (!template) return [];
    template.updateMatrixWorld(true);
    const parts = [];
    template.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((material, index) => {
        if (!material) return;
        const geometry = obj.geometry.clone();
        const group = obj.geometry.groups?.[index];
        if (mats.length > 1 && group) geometry.setDrawRange(group.start, group.count);
        parts.push({ geometry, material, matrix: obj.matrixWorld.clone() });
      });
    });
    return parts;
  };

  const placeInstances = (template, spots) => {
    if (!spots.length) return;
    const parts = partsOf(template);
    if (!parts.length) {
      spots.forEach((spot) => placeProp(template, spot.x, spot.z, spot.yaw, spot.s));
      return;
    }
    const dummy = new THREE.Object3D();
    const placed = new THREE.Matrix4();
    const groups = new Map();
    for (const spot of spots) {
      const key = `${Math.floor(spot.x / 140)}:${Math.floor(spot.z / 140)}`;
      const list = groups.get(key);
      if (list) list.push(spot);
      else groups.set(key, [spot]);
    }
    for (const list of groups.values()) {
      const parent = chunkOf(list[0].x, list[0].z).props;
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        list.forEach((spot, index) => {
          dummy.position.set(spot.x, 0, spot.z);
          dummy.rotation.set(0, spot.yaw, 0);
          dummy.scale.set(spot.s, spot.s, spot.s);
          dummy.updateMatrix();
          placed.multiplyMatrices(dummy.matrix, part.matrix);
          mesh.setMatrixAt(index, placed);
        });
        mesh.instanceMatrix.needsUpdate = true;
        parent.add(mesh);
      }
    }
  };

  const gather = (spots, template, x, z, yaw = 0, s = 1) => {
    if (!template || inWater(x, z)) return;
    spots.push({ x, z, yaw, s });
  };

  const lights = [];
  const awnings = [];
  const palms = [];
  const palmsTall = [];
  const parasols = [];
  if (!lite) {
    for (let i = 0; i < downtownX.length; i += 1) {
      for (let j = 0; j < downtownZ.length; j += 1) {
        if ((i + j) % 2 === 0) gather(lights, assets.light, downtownX[i] + 9, downtownZ[j] + 9, rng() * 0.4);
      }
    }
    for (let x = -160; x <= 460; x += 34) gather(lights, assets.light, x, 188, 0);
    for (let i = 0; i < 6; i += 1) gather(awnings, assets.awning, -16 + i * 16, 72, 0, 1);
  } else {
    for (let i = 0; i < downtownX.length; i += 2) {
      for (let j = 0; j < downtownZ.length; j += 2) {
        gather(lights, assets.light, downtownX[i] + 9, downtownZ[j] + 9, 0);
      }
    }
    for (let x = -120; x <= 420; x += 84) gather(lights, assets.light, x, 188, 0);
  }
  const palmStep = lite ? 46 : 22;
  for (let x = -150; x <= 460; x += palmStep) {
    const tall = rng() > 0.45;
    gather(tall ? palmsTall : palms, tall ? assets.palmTall : assets.palm, x, 312 + (rng() - 0.5) * 16, rng() * 6, 0.9 + rng() * 0.4);
    if (!lite && rng() > 0.55) gather(parasols, assets.parasol, x + 5, 255, rng() * 3, 1);
  }
  for (let i = 0; i < (lite ? 3 : 6); i += 1) {
    gather(palms, assets.palm, -150 + i * 52, 10, rng() * 6, 0.85);
    gather(palms, assets.palm, -150 + i * 52, -10, rng() * 6, 0.8);
  }
  placeInstances(assets.light, lights);
  placeInstances(assets.awning, awnings);
  placeInstances(assets.palm, palms);
  placeInstances(assets.palmTall, palmsTall);
  placeInstances(assets.parasol, parasols);

  const beachCount = quality === 'high' ? 16 : quality === 'mid' ? 10 : 6;
  const beachMat = trackGlow(new THREE.MeshStandardMaterial({
    color: 0xffb15e,
    emissive: 0xff7a2a,
    roughness: 0.32,
  }), 0.35, 2.2);
  const beachLamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), beachMat, beachCount);
  const beachPoles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.07, 1.45, 5),
    new THREE.MeshStandardMaterial({ color: 0x6d5646, roughness: 0.84 }),
    beachCount,
  );
  beachLamps.castShadow = false;
  beachLamps.receiveShadow = false;
  beachPoles.castShadow = false;
  for (let i = 0; i < beachCount; i += 1) {
    const x = -80 + (i * 540) / Math.max(1, beachCount - 1);
    dummy.position.set(x, 0.74, 286);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beachPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.52, 286);
    dummy.updateMatrix();
    beachLamps.setMatrixAt(i, dummy.matrix);
  }
  beachPoles.instanceMatrix.needsUpdate = true;
  beachLamps.instanceMatrix.needsUpdate = true;
  root.add(beachPoles);
  root.add(beachLamps);
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(540, 0.05, 1.35),
    trackGlow(new THREE.MeshStandardMaterial({
      color: 0xff8a1e,
      emissive: 0xff5a14,
      roughness: 0.4,
    }), 0.45, 1.6),
  );
  ribbon.position.set(190, 0.04, 292);
  ribbon.castShadow = false;
  root.add(ribbon);

  const lampGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const lampMat = trackGlow(new THREE.MeshStandardMaterial({
    color: 0xfff4d2,
    emissive: 0xffc56a,
    roughness: 0.25,
  }), 0.04, 2.6);
  const lamps = [];
  for (let i = 0; i < downtownX.length; i += 1) {
    for (let j = 0; j < downtownZ.length; j += 1) {
      lamps.push([downtownX[i] + 9, downtownZ[j] + 9]);
    }
  }
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, lamps.length);
  lamps.forEach(([x, z], i) => {
    dummy.position.set(x, 6.4, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampMesh.setMatrixAt(i, dummy.matrix);
  });
  root.add(lampMesh);

  const neonHex = [0xff4fad, 0x3df0ff, 0xff8a1e, 0xc084fc];
  const neonMats = neonHex.map((hex) => trackGlow(new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    roughness: 0.28,
    metalness: 0.18,
  }), 0.42, 2.5));
  const postGeo = new THREE.BoxGeometry(0.16, 2.5, 0.16);
  const capGeo = new THREE.BoxGeometry(0.62, 0.1, 0.2);
  const neonCount = lite ? 8 : 18;
  const perColor = Math.ceil(neonCount / neonMats.length);
  neonMats.forEach((mat, colorIndex) => {
    const posts = new THREE.InstancedMesh(postGeo, mat, perColor);
    const caps = lite ? null : new THREE.InstancedMesh(capGeo, mat, perColor);
    posts.castShadow = false;
    if (caps) caps.castShadow = false;
    let written = 0;
    for (let i = colorIndex; i < neonCount; i += neonMats.length) {
      const x = (lite ? -56 : -128) + i * (lite ? 16 : 15);
      const z = i % 2 === 0 ? 31 : 13;
      dummy.position.set(x, 1.25, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(written, dummy.matrix);
      if (caps) {
        dummy.position.y = 2.48;
        dummy.updateMatrix();
        caps.setMatrixAt(written, dummy.matrix);
      }
      written += 1;
    }
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (; written < perColor; written += 1) {
      posts.setMatrixAt(written, dummy.matrix);
      if (caps) caps.setMatrixAt(written, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    root.add(posts);
    if (caps) {
      caps.instanceMatrix.needsUpdate = true;
      caps.computeBoundingSphere();
      root.add(caps);
    }
  });
  const paintMarquee = (title, line, bar) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#120814';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 116, 512, 12);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 48);
    ctx.fillStyle = bar;
    ctx.font = '28px sans-serif';
    ctx.fillText(line, 256, 96);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = trackGlow(new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      roughness: 0.38,
      metalness: 0.04,
    }), 0.5, 1.7);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.55), mat);
    const back = face.clone();
    back.rotation.y = Math.PI;
    const group = new THREE.Group();
    group.add(face, back);
    return group;
  };
  const northSign = paintMarquee('ORNG 夜光', '海滩还没打烊', '#ff8a1e');
  northSign.position.set(6, 3.1, 48);
  northSign.rotation.y = Math.PI;
  root.add(northSign);
  if (!lite) {
    const sideSign = paintMarquee('维斯链', '节点今晚加班', '#3df0ff');
    sideSign.position.set(-42, 2.8, 22);
    sideSign.rotation.y = Math.PI / 2;
    root.add(sideSign);
  }

  const makeSignal = (x, z, yaw) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.5, metalness: 0.4 }),
    );
    pole.position.y = 2.1;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.95, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.45, metalness: 0.3 }),
    );
    box.position.y = 4.15;
    const bulbs = ['#ff4d4d', '#ffd15a', '#3dde73'].map((hex, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.05, roughness: 0.3 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mat);
      bulb.position.set(0, 4.42 - i * 0.28, 0.16);
      bulb.userData.hex = hex;
      g.add(bulb);
      return bulb;
    });
    g.add(pole, box);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    root.add(g);
    signals.push(bulbs);
  };
  makeSignal(10, 10, 0.4);
  makeSignal(-10, 48, 1);
  makeSignal(48, -8, 0.2);
  makeSignal(10, -48, 2);

  const benchGeo = new THREE.BoxGeometry(1.6, 0.08, 0.45);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x8d5a32, roughness: 0.7 });
  const benches = new THREE.InstancedMesh(benchGeo, benchMat, 16);
  for (let i = 0; i < 16; i += 1) {
    dummy.position.set(-120 + (i % 8) * 30, 0.46, i < 8 ? 14 : -14);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benches.setMatrixAt(i, dummy.matrix);
  }
  benches.castShadow = quality === 'high';
  root.add(benches);

  const signCanvas = (text, sub, bg) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 120);
    ctx.fillStyle = '#ffb15e';
    ctx.font = '36px sans-serif';
    ctx.fillText(sub, 256, 186);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const putSign = (text, sub, x, z, yaw, y = 4.2, w = 5.2) => {
    const tex = signCanvas(text, sub, '#12080f');
    const mat = trackGlow(new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      roughness: 0.4,
    }), 0.55, 1.6);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), mat);
    board.position.set(x, y, z);
    board.rotation.y = yaw;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, y, 6),
      new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.5, metalness: 0.4 }),
    );
    pole.position.set(x, y / 2, z);
    root.add(board, pole);
  };
  for (const board of BILLBOARDS) putSign(board.text, board.sub, board.x, board.z, board.yaw, board.y, board.w);
  putSign('车行', 'CARS', -46, 68, Math.PI);
  putSign('医院', 'HOSPITAL', 8, -138, 0);
  putSign('喊单电台', '别全信', 18, 36, Math.PI, 8.5, 8);
  putSign('柜姐所', '充值一直开', -22, 34, 0, 7.2, 6.4);
  putSign('机场', 'AIRPORT', -360, -430, 0);
  putSign('港口', 'MARINA', -220, 220, -Math.PI / 2);
  putSign('跑路', '外海交接', -188, 160, Math.PI / 2, 6.2, 5.6);
  putSign('ORNG', '海滩', 200, 230, Math.PI, 6, 7);
  putSign('地下赛', '霓虹环线', 116, 14, 0, 5.2, 6.2);
  putSign('海滩赛', '折返', -150, 210, Math.PI, 5.2, 6.2);
  putSign('清算赛道', '西区一圈', -116, 72, Math.PI, 5.2, 6.2);
  putSign('Gas War', '北街冲刺', -174, 130, Math.PI, 5.2, 6.2);

  const bladeCanvas = (text) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a2430';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#3df0ff';
    ctx.fillRect(0, 0, 8, 64);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 132, 32);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.15, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.5, metalness: 0.35 });
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, Math.max(1, STREET_SIGNS.length));
  poleMesh.count = STREET_SIGNS.length;
  poleMesh.castShadow = false;
  for (let i = 0; i < STREET_SIGNS.length; i += 1) {
    const sign = STREET_SIGNS[i];
    const tex = bladeCanvas(sign.text);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.78),
      trackGlow(new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        roughness: 0.45,
        side: THREE.DoubleSide,
      }), 0.4, 1.1),
    );
    board.position.set(sign.x, 3.15, sign.z);
    board.rotation.y = sign.yaw;
    root.add(board);
    dummy.position.set(sign.x, 1.5, sign.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleMesh.setMatrixAt(i, dummy.matrix);
  }
  poleMesh.instanceMatrix.needsUpdate = true;
  root.add(poleMesh);

  const kioskMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.55, metalness: 0.2 });
  for (const kiosk of KIOSKS) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 11, 5.2), kioskMat);
    body.position.y = 5.5;
    body.castShadow = quality === 'high';
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14080f';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = kiosk.color;
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillStyle = '#fff6ea';
    ctx.font = '700 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(kiosk.name, 128, 62);
    ctx.fillStyle = kiosk.color;
    ctx.font = '24px sans-serif';
    ctx.fillText(kiosk.sub, 128, 100);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.1),
      trackGlow(new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        roughness: 0.4,
      }), 0.55, 1.4),
    );
    face.position.set(0, 7.2, 2.66);
    group.add(body, face);
    group.position.set(kiosk.x, 0, kiosk.z);
    root.add(group);
    colliders.push({
      minX: kiosk.x - 2.4,
      maxX: kiosk.x + 2.4,
      minZ: kiosk.z - 2.4,
      maxZ: kiosk.z + 2.4,
      tall: true,
    });
  }

  const tickers = [];
  const marqueeAt = [
    { name: '币安娜灯牌', x: 16, z: 66, yaw: Math.PI, y: 8.6, color: '#f2a900', hex: 0xf2a900 },
    { name: '欧意夜市', x: 104, z: 70, yaw: Math.PI, y: 9.4, color: '#3df0ff', hex: 0x3df0ff },
    { name: '币贝壳', x: -104, z: 16, yaw: 0.2, y: 8.8, color: '#ff4fad', hex: 0xff4fad },
    { name: '冷柜所', x: 18, z: -104, yaw: 0, y: 8.6, color: '#8aa4ff', hex: 0x8aa4ff },
  ];
  for (const spec of marqueeAt.slice(0, lite ? 2 : marqueeAt.length)) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    paintTicker(ctx, spec.name, quoteLine(0), spec.color);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = lite ? 1 : 4;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 1.85),
      trackGlow(new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        roughness: 0.28,
        metalness: 0.12,
        side: THREE.DoubleSide,
      }), 0.62, 1.55),
    );
    board.position.set(spec.x, spec.y, spec.z);
    board.rotation.y = spec.yaw;
    root.add(board);
    if (!lite) {
      const tube = new THREE.Mesh(
        new THREE.BoxGeometry(7.7, 0.08, 0.08),
        trackGlow(new THREE.MeshStandardMaterial({
          color: spec.hex,
          emissive: spec.hex,
          roughness: 0.22,
        }), 0.4, 2.3),
      );
      tube.position.set(spec.x, spec.y + 1.02, spec.z);
      tube.rotation.y = spec.yaw;
      root.add(tube);
    }
    tickers.push({ ctx, tex, name: spec.name, accent: spec.color });
  }
  let tickerAt = -10;
  const klines = [];
  const klineAt = [
    { name: 'ORNG 巨幕', coin: 'ORNG', x: 16, z: 64.2, yaw: Math.PI, y: 12.4 },
    { name: 'BTC 街角', coin: 'BTC', x: -18, z: 22, yaw: 0.4, y: 7.6 },
    { name: 'ETH 夜市', coin: 'ETH', x: 104, z: 68.2, yaw: Math.PI, y: 12.8 },
    { name: 'SOL 西岸', coin: 'SOL', x: -104, z: 14.2, yaw: 0.2, y: 12.2 },
  ];
  for (const spec of klineAt.slice(0, lite ? 2 : klineAt.length)) {
    const canvas = document.createElement('canvas');
    canvas.width = lite ? 256 : 512;
    canvas.height = lite ? 128 : 256;
    const ctx = canvas.getContext('2d');
    paintKline(ctx, spec.name, peekHistory(spec.coin), canvas.width, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = lite ? 1 : 4;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(lite ? 6.4 : 8.6, lite ? 3.2 : 4.3),
      trackGlow(new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        roughness: 0.26,
        metalness: 0.14,
        side: THREE.DoubleSide,
      }), 0.7, 1.8),
    );
    board.position.set(spec.x, spec.y, spec.z);
    board.rotation.y = spec.yaw;
    root.add(board);
    klines.push({ ctx, tex, name: spec.name, coin: spec.coin, w: canvas.width, h: canvas.height });
  }
  let klineTick = -10;

  const blocked = (x, z, radius, mode) => {
    if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return true;
    if (mode === 'fly') return false;
    if ((mode === 'walk' || mode === 'car') && inWater(x, z)) return true;
    for (const box of colliders) {
      if (!box.tall && mode === 'walk') continue;
      if (x > box.minX - radius && x < box.maxX + radius && z > box.minZ - radius && z < box.maxZ + radius) return true;
    }
    return false;
  };
  const slide = (x, z, nx, nz, radius, mode) => {
    let px = x;
    let pz = z;
    if (!blocked(nx, z, radius, mode)) px = nx;
    if (!blocked(px, nz, radius, mode)) pz = nz;
    return { x: px, z: pz };
  };

  let lodX = 1e9;
  let lodZ = 1e9;
  let lodAt = -1;

  return {
    roads,
    colliders,
    buildings,
    waterMat,
    blocked,
    slide,
    setAtmosphere({ night, sun, horizon, dusk = 0, neon = 1 }) {
      applyNight(night, neon);
      waterMat.uniforms.uNight.value = night;
      waterMat.uniforms.uDusk.value = dusk;
      waterMat.uniforms.uSun.value.copy(sun);
      waterMat.uniforms.uHorizon.value.copy(horizon);
    },
    setSight(spec) {
      if (!spec) return;
      if (spec.detail) detail = spec.detail;
      if (spec.city) seeCity = spec.city;
      if (spec.props) seeProps = spec.props;
      lodAt = -1;
    },
    update(px, pz, time) {
      waterMat.uniforms.uTime.value = time;
      const phase = Math.floor(time * 0.35) % 3;
      for (const bulbs of signals) {
        bulbs.forEach((bulb, i) => {
          const on = i === phase;
          bulb.material.emissiveIntensity = on ? 2.4 : 0.03;
        });
      }
      const quoteEvery = lite ? 2.8 : 0.9;
      if (tickers.length && time - tickerAt > quoteEvery) {
        tickerAt = time;
        const line = quoteLine(Math.floor(time / quoteEvery));
        for (const board of tickers) {
          paintTicker(board.ctx, board.name, line, board.accent);
          board.tex.needsUpdate = true;
        }
      }
      const klineEvery = lite ? 3.2 : 1.15;
      if (klines.length && time - klineTick > klineEvery) {
        klineTick = time;
        for (const board of klines) {
          paintKline(board.ctx, board.name, peekHistory(board.coin), board.w, board.h);
          board.tex.needsUpdate = true;
        }
      }
      const moved = Math.hypot(px - lodX, pz - lodZ);
      if (lodAt >= 0 && moved < (lite ? 10 : 5) && time - lodAt < 0.45) return;
      lodX = px;
      lodZ = pz;
      lodAt = time;
      for (const chunk of chunks.values()) {
        const d = Math.hypot(chunk.cx - px, chunk.cz - pz);
        chunk.group.visible = d < seeCity;
        chunk.props.visible = d < seeProps;
      }
      for (let i = 0; i < buildings.length; i += 1) {
        const b = buildings[i];
        const d = Math.hypot(b.x - px, b.z - pz);
        const near = d < detail;
        b.mesh.visible = near;
        dummy.position.set(b.x, b.hy / 2, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.set(near || d > 620 ? 0 : b.hx, near || d > 620 ? 0 : b.hy, near || d > 620 ? 0 : b.hz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}
