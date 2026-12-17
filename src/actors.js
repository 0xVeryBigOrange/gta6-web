import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export function createActor(pack) {
  const model = SkeletonUtils.clone(pack.template);
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = true;
    }
  });
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of pack.clips) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  let hand = null;
  let arm = null;
  model.traverse((obj) => {
    if (!obj.isBone) return;
    if (/fist\.r|hand\.r|right.?hand/i.test(obj.name)) hand = obj;
    else if (/lowerarm\.r|lowerarmr/i.test(obj.name)) arm = obj;
  });
  hand = hand || arm;
  return {
    model,
    mixer,
    actions,
    hand,
    current: '',
    play(name, opts = {}) {
      const next = actions[name] || actions.Idle || actions.Walk;
      if (!next) return;
      const once = !!opts.once;
      if (this.current === name && !once) return;
      const prev = actions[this.current];
      if (prev && prev !== next) prev.fadeOut(opts.fade ?? 0.16);
      next.reset();
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = !!opts.hold;
      next.fadeIn(opts.fade ?? 0.16).play();
      this.current = name;
    },
  };
}

function findBone(model, pattern) {
  let found = null;
  model.traverse((obj) => {
    if (obj.isBone && pattern.test(obj.name)) found = obj;
  });
  return found;
}

const CAPS = [0x243044, 0xff6a14, 0xf4f1ea, 0x1f6f86, 0xc23b4e, 0x2f6b3a];

function clothMat(color) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04 });
  return mat;
}

/** Dark lenses on the player. Geometry only, parented to the head bone. */
export function dressShades(actor) {
  const head = findBone(actor.model, /^Head$/);
  const parent = head || actor.model;
  const frame = new THREE.MeshStandardMaterial({ color: 0x16120e, metalness: 0.62, roughness: 0.28, envMapIntensity: 0.8 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x1a2838, metalness: 0.9, roughness: 0.06, envMapIntensity: 1.25 });
  const glasses = new THREE.Group();
  for (const x of [-0.042, 0.042]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.04, 0.01), lens);
    eye.castShadow = false;
    eye.position.set(x, 0, 0.07);
    glasses.add(eye);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.01), frame);
  bridge.castShadow = false;
  bridge.position.set(0, 0.004, 0.068);
  glasses.add(bridge);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.012, 0.012), frame);
  brow.castShadow = false;
  brow.position.set(0, 0.026, 0.064);
  glasses.add(brow);
  glasses.position.set(head ? 0 : 0, head ? 0.05 : 1.62, head ? 0.07 : 0.12);
  parent.add(glasses);
}

/** Hats and bags on pedestrians. No extra downloads; the mesh follows the head bone. */
export function dressPed(actor, index) {
  const kind = index % 5;
  const color = CAPS[index % CAPS.length];
  if (kind === 0 || kind === 1) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      clothMat(color),
    );
    cap.castShadow = false;
    cap.scale.set(1.2, 0.62, 1.2);
    const head = findBone(actor.model, /^Head$/);
    if (head) {
      cap.position.set(0, 0.1, 0.02);
      head.add(cap);
    } else {
      cap.position.set(0, 1.66, 0.02);
      actor.model.add(cap);
    }
    return;
  }
  if (kind === 2) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.1), clothMat(color));
    bag.castShadow = false;
    bag.position.set(0.02, 1.16, -0.18);
    actor.model.add(bag);
    return;
  }
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.016, 5, 10),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.32,
      metalness: 0.2,
    }),
  );
  band.rotation.x = Math.PI / 2;
  band.castShadow = false;
  band.position.set(0, 1.36, 0.05);
  actor.model.add(band);
}

/** Colored vest and cap so a turf crew reads at a glance. Material is returned for recolor. */
export function dressGang(actor, color) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.06,
    emissive: color,
    emissiveIntensity: 0.45,
  });
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.38), mat);
  vest.castShadow = false;
  vest.position.set(0, 1.16, 0.1);
  actor.model.add(vest);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    mat,
  );
  cap.castShadow = false;
  cap.scale.set(1.35, 0.72, 1.35);
  const head = findBone(actor.model, /^Head$/);
  if (head) {
    cap.position.set(0, 0.11, 0.02);
    head.add(cap);
  } else {
    cap.position.set(0, 1.7, 0.02);
    actor.model.add(cap);
  }
  return mat;
}

export function locomotion(actor, speed, lock) {
  if (lock > 0) return;
  if (speed > 6.5) {
    actor.play('Run');
    actor.actions.Run?.setEffectiveTimeScale(1.08);
  } else if (speed > 0.7) {
    actor.play('Walk');
    const scale = Math.min(1.55, Math.max(0.85, speed / 3.3));
    actor.actions.Walk?.setEffectiveTimeScale(scale);
  } else actor.play('Idle');
}
