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

function clothMat(color, roughness = 0.78, map = null) {
  return new THREE.MeshStandardMaterial({ color, map, roughness, metalness: 0.03 });
}

function markGear(actor, mesh) {
  mesh.userData.pedGear = true;
  mesh.castShadow = false;
  actor.gear = actor.gear || [];
  actor.gear.push(mesh);
  return mesh;
}

function leatherMat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12 });
}

/** Street jacket, orange badge and shades on the player. Geometry only. */
export function dressHeroLook(actor) {
  const jacket = clothMat(0xe24e0c, 0.74);
  const lining = clothMat(0x2a1810, 0.7);
  const badge = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff6a14,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.18,
  });
  for (const x of [-0.16, 0.16]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.05), jacket);
    panel.castShadow = false;
    panel.position.set(x, 1.38, 0.28);
    actor.model.add(panel);
  }
  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.22), jacket);
  hem.castShadow = false;
  hem.position.set(0, 1.16, 0.24);
  actor.model.add(hem);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.02), lining);
  zip.castShadow = false;
  zip.position.set(0, 1.38, 0.29);
  actor.model.add(zip);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.16), lining);
  collar.castShadow = false;
  collar.position.set(0, 1.56, 0.18);
  actor.model.add(collar);
  const patch = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), badge);
  patch.castShadow = false;
  patch.position.set(0.16, 1.44, 0.3);
  actor.model.add(patch);
  for (const [name, side] of [['UpperArmL', -1], ['UpperArmR', 1]]) {
    const arm = findBone(actor.model, new RegExp(`^${name}$`));
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), jacket);
    sleeve.castShadow = false;
    if (arm) {
      sleeve.position.set(0, -0.12, 0);
      arm.add(sleeve);
    } else {
      sleeve.position.set(side * 0.32, 1.16, 0.02);
      actor.model.add(sleeve);
    }
  }
  dressShades(actor);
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
export function dressPed(actor, index, maps = {}, lite = false) {
  const kind = index % 5;
  const color = CAPS[index % CAPS.length];
  const weave = maps.linen || maps.cloth || null;
  const seg = lite ? 6 : 8;
  if (kind === 0 || kind === 1) {
    const cap = markGear(actor, new THREE.Mesh(
      new THREE.SphereGeometry(0.12, seg, lite ? 4 : 6, 0, Math.PI * 2, 0, Math.PI / 2),
      clothMat(color, 0.78, weave),
    ));
    cap.scale.set(1.2, 0.62, 1.2);
    if (!lite) {
      const brim = markGear(actor, new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.16, 0.018, seg),
        clothMat(color, 0.7, weave),
      ));
      brim.position.set(0, -0.01, 0.04);
      cap.add(brim);
    }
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
    const bag = markGear(actor, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.12), clothMat(color, 0.78, weave)));
    bag.position.set(0.02, 1.16, -0.18);
    actor.model.add(bag);
    if (!lite) {
      const strap = markGear(actor, new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.03), clothMat(color, 0.7, weave)));
      strap.position.set(0.16, 1.28, -0.02);
      strap.rotation.z = 0.35;
      actor.model.add(strap);
    }
    const cuff = markGear(actor, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 5, lite ? 6 : 8), leatherMat(color)));
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0.28, 0.92, 0.04);
    actor.model.add(cuff);
    return;
  }
  if (kind === 3) {
    const scarf = markGear(actor, new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.18), clothMat(color, 0.86, weave)));
    scarf.position.set(0, 1.4, 0.06);
    actor.model.add(scarf);
    if (!lite) {
      const tail = markGear(actor, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.04), clothMat(color, 0.86, weave)));
      tail.position.set(0.08, 1.26, 0.1);
      actor.model.add(tail);
    }
  }
  const band = markGear(actor, new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.016, 5, lite ? 8 : 10),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.32,
      metalness: 0.2,
    }),
  ));
  band.rotation.x = Math.PI / 2;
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
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.06, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x140c12, roughness: 0.55, metalness: 0.08 }),
  );
  stripe.castShadow = false;
  stripe.position.set(0, 1.28, 0.1);
  actor.model.add(stripe);
  for (const x of [-0.3, 0.3]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 5, 8), mat);
    band.rotation.x = Math.PI / 2;
    band.castShadow = false;
    band.position.set(x, 1.02, 0.04);
    actor.model.add(band);
  }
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

function cacheBones(actor) {
  if (actor.bones) return actor.bones;
  actor.bones = {
    spine: findBone(actor.model, /spine|chest|torso/i),
    armL: findBone(actor.model, /upperarm\.l|upperarm_l|upperarml|left.?arm/i),
    armR: findBone(actor.model, /upperarm\.r|upperarm_r|upperarmr|right.?arm/i),
  };
  return actor.bones;
}

/** Extra breath and arm swing on top of the clip. Mixer overwrites bones each frame. */
export function poseLife(actor, speed, time) {
  if (!actor?.model) return;
  const bones = cacheBones(actor);
  const idle = speed < 0.7;
  if (bones.spine) {
    bones.spine.rotation.x += Math.sin(time * 1.65) * (idle ? 0.038 : 0.014);
  }
  if (!idle && bones.armL && bones.armR) {
    const run = speed > 6.5;
    const swing = Math.sin(time * (run ? 11.2 : 7.1)) * (run ? 0.2 : 0.11);
    bones.armL.rotation.x += swing;
    bones.armR.rotation.x -= swing;
  }
}
