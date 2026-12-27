import * as THREE from 'three';
import { NPC_PALETTES, VEHICLE_SPECS } from './constants';
import { createLightConeMaterial } from './shaders';
import type { NpcArchetype, VehicleKind } from './types';

export interface HumanoidRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  head: THREE.Group;
  archetype: NpcArchetype;
  weight: number;
}

export interface VehicleRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  headlightConeMats?: THREE.ShaderMaterial[];
  exhaustGlow?: THREE.Mesh[];
  policeRed?: THREE.Mesh;
  policeBlue?: THREE.Mesh;
  rider?: THREE.Group;
}

function addContactShadow(
  parent: THREE.Object3D,
  map: THREE.CanvasTexture,
  w: number,
  l: number,
  opacity = 0.5,
): void {
  const geo = new THREE.PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.03;
  parent.add(m);
}

/**
 * Articulated composite humanoid rig with hip, knee, shoulder, elbow, torso & head pivots.
 * Supports diverse civilian archetypes (office, elder, kid, leather, cowboy, saree, kurta, turban)
 * and the metallic Cyber-Armor Hero Suit. Bottom-center pivot at y = 0.
 */
export function createHumanoidRig(
  opts: {
    shirt: number;
    pants: number;
    skin: number;
    style: NpcArchetype;
    isPlayer?: boolean;
    weight?: number;
  },
  shadowMap: THREE.CanvasTexture,
): HumanoidRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const isCyber = opts.style === 'cyber';
  const isKid = opts.style === 'kid';
  const isElder = opts.style === 'elder';
  const weight = opts.weight ?? (isKid ? 0.72 : isElder ? 1.1 : 1.0);

  if (isKid) {
    body.scale.setScalar(0.72);
  }

  addContactShadow(root, shadowMap, isKid ? 0.8 : 1.08, isKid ? 0.8 : 1.08, 0.44);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skin, roughness: 0.68, metalness: 0.04 });
  const shirtMat = isCyber
    ? new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.82, roughness: 0.22, clearcoat: 1.0 })
    : new THREE.MeshStandardMaterial({
        color: opts.shirt,
        roughness: opts.style === 'leather' ? 0.38 : 0.82,
        metalness: opts.style === 'leather' ? 0.2 : 0.02,
      });
  const pantsMat = isCyber
    ? new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.28 })
    : new THREE.MeshStandardMaterial({ color: opts.pants, roughness: 0.88, metalness: 0.02 });
  const shoeMat = isCyber
    ? new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, metalness: 0.65, roughness: 0.25 })
    : new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.55, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isElder ? 0x9ca3af : opts.style === 'office' ? 0x5c3a21 : 0x151210,
    roughness: 0.65,
    metalness: 0.05,
  });

  // Anime-3D inverted-hull ink outline (applied strictly to player hero for crisp silhouette pop)
  const inkOutlineMat = opts.isPlayer
    ? new THREE.MeshBasicMaterial({ color: 0x120d0a, side: THREE.BackSide })
    : null;
  const addInkOutline = (mesh: THREE.Mesh, thickness = 1.07) => {
    if (!inkOutlineMat) return;
    const outline = new THREE.Mesh(mesh.geometry, inkOutlineMat);
    outline.scale.setScalar(thickness);
    mesh.add(outline);
  };

  // Articulated legs with knee pivot
  const makeLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.86, 0);
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.42, 0.2),
      opts.style === 'saree' ? shirtMat : pantsMat,
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    addInkOutline(thigh, 1.075);
    hip.add(thigh);

    if (isCyber) {
      const kneeGuard = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.14, 0.24),
        new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, metalness: 0.8, roughness: 0.2 }),
      );
      kneeGuard.position.set(0, -0.4, 0.04);
      hip.add(kneeGuard);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.17), isCyber ? shirtMat : pantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    addInkOutline(calf, 1.08);
    knee.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.29), shoeMat);
    shoe.position.set(0, -0.39, 0.045);
    shoe.castShadow = true;
    addInkOutline(shoe, 1.08);
    knee.add(shoe);

    return { hip, knee };
  };

  const lLeg = makeLeg(-0.12);
  const rLeg = makeLeg(0.12);
  body.add(lLeg.hip, rLeg.hip);

  // Upper body torso pivot (allows independent hip/shoulder counter-rotation & lean)
  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  body.add(torso);

  const torsoH = opts.style === 'kurta' ? 0.66 : 0.56;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(isCyber ? 0.52 : 0.46, torsoH, isCyber ? 0.3 : 0.26), shirtMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  addInkOutline(chest, 1.055);
  torso.add(chest);

  if (isCyber) {
    // Cyber-Armor dark blue chestplate, red trim & glowing arc core
    const chestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.34, 0.32),
      new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, metalness: 0.85, roughness: 0.2, clearcoat: 1 }),
    );
    chestPlate.position.set(0, 0.38, 0.01);
    torso.add(chestPlate);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.5 }),
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.38, 0.16);
    torso.add(core);
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.09, 0.31),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, metalness: 0.7, roughness: 0.28 }),
    );
    belt.position.set(0, 0.04, 0);
    torso.add(belt);
  } else if (opts.isPlayer) {
    const tee = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.48, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.8 }),
    );
    tee.position.set(0, 0.26, 0.01);
    torso.add(tee);
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.08, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 }),
    );
    collar.position.set(0, 0.54, 0);
    torso.add(collar);
  } else if (opts.style === 'saree') {
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.3), pantsMat);
    drape.position.set(-0.1, 0.24, 0);
    drape.rotation.z = -0.35;
    torso.add(drape);
  } else if (opts.style === 'office') {
    // White shirt front + dark tie
    const shirtFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.5, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }),
    );
    shirtFront.position.set(0, 0.28, 0.01);
    torso.add(shirtFront);
    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.34, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
    );
    tie.position.set(0, 0.31, 0.015);
    torso.add(tie);
  } else if (opts.style === 'leather') {
    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.49, 0.14, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.45, metalness: 0.2 }),
    );
    lapel.position.set(0, 0.48, 0);
    torso.add(lapel);
  } else if (opts.style === 'cowboy') {
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.49, 0.44, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 }),
    );
    vest.position.set(0, 0.28, 0);
    torso.add(vest);
  }

  // Articulated arms with elbow pivot
  const makeArm = (xOff: number, isRight: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 0.5, 0);
    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(isCyber ? 0.17 : 0.14, 0.28, isCyber ? 0.18 : 0.15),
      shirtMat,
    );
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    addInkOutline(sleeve, 1.08);
    shoulder.add(sleeve);

    if (isCyber) {
      const pauldron = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.16, 0.22),
        new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, metalness: 0.85, roughness: 0.2 }),
      );
      pauldron.position.set(isRight ? 0.03 : -0.03, -0.02, 0);
      shoulder.add(pauldron);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.26, 0.12),
      isCyber ? pantsMat : skinMat,
    );
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    addInkOutline(forearm, 1.09);
    elbow.add(forearm);

    // Office worker carries a briefcase in right hand
    if (opts.style === 'office' && isRight) {
      const caseMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.26, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 }),
      );
      caseMesh.position.set(0.04, -0.34, 0.04);
      caseMesh.castShadow = true;
      elbow.add(caseMesh);
    }

    return { shoulder, elbow };
  };
  const lArm = makeArm(isCyber ? -0.34 : -0.3, false);
  const rArm = makeArm(isCyber ? 0.34 : 0.3, true);
  torso.add(lArm.shoulder, rArm.shoulder);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.1, 8), isCyber ? pantsMat : skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const skull = new THREE.Mesh(
    new THREE.BoxGeometry(isCyber ? 0.27 : 0.24, isCyber ? 0.28 : 0.26, isCyber ? 0.27 : 0.24),
    isCyber ? shirtMat : skinMat,
  );
  skull.position.y = 0.19;
  skull.castShadow = true;
  addInkOutline(skull, 1.07);
  head.add(skull);

  if (isCyber) {
    // Glowing cyan visor helmet + twin antennae + crimson crest
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 3.0 }),
    );
    visor.position.set(0, 0.21, 0.13);
    head.add(visor);
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.1, 0.28),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, metalness: 0.75, roughness: 0.2 }),
    );
    crest.position.set(0, 0.35, -0.01);
    head.add(crest);
    [-0.145, 0.145].forEach((ax) => {
      const ant = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5 }),
      );
      ant.position.set(ax, 0.34, -0.04);
      head.add(ant);
    });
  } else if (opts.style === 'turban') {
    const turbanMat = new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.75 });
    const turban = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), turbanMat);
    turban.scale.set(1.05, 0.85, 1.05);
    turban.position.set(0, 0.31, -0.01);
    turban.castShadow = true;
    head.add(turban);
  } else if (opts.style === 'cowboy') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12), hatMat);
    brim.position.set(0, 0.31, 0);
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 10), hatMat);
    crown.position.set(0, 0.39, 0);
    head.add(crown);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), hairMat);
    hair.position.set(0, 0.31, -0.01);
    head.add(hair);
  }

  if (opts.isPlayer && !isCyber) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.06, 0.05),
      new THREE.MeshPhysicalMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.12 }),
    );
    shades.position.set(0, 0.21, 0.12);
    head.add(shades);
  }

  torso.add(head);

  return {
    root,
    body,
    torso,
    leftArm: lArm.shoulder,
    rightArm: rArm.shoulder,
    leftElbow: lArm.elbow,
    rightElbow: rArm.elbow,
    leftLeg: lLeg.hip,
    rightLeg: rLeg.hip,
    leftKnee: lLeg.knee,
    rightKnee: rLeg.knee,
    head,
    archetype: opts.style,
    weight,
  };
}

export function createRandomNpc(shadowMap: THREE.CanvasTexture, seed: number): HumanoidRig {
  const palette = NPC_PALETTES[Math.abs(seed) % NPC_PALETTES.length];
  return createHumanoidRig(palette, shadowMap);
}

/**
 * Composite multi-part Indian & exotic vehicles with clearcoat PBR paint,
 * glass windshields, headlights, brake lights, steering front wheels, and contact shadows.
 */
export function createVehicleRig(
  kind: VehicleKind,
  shadowMap: THREE.CanvasTexture,
  customColor?: number,
  flakeBumpMap?: THREE.CanvasTexture,
): VehicleRig {
  const spec = VEHICLE_SPECS[kind];
  const paintHex = customColor ?? spec.color;
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  addContactShadow(root, shadowMap, spec.width * 1.42, spec.length * 1.24, 0.56);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: kind === 'gt' || kind === 'hypercar' ? 0.78 : kind === 'suv' ? 0.42 : 0.52,
    roughness: kind === 'pickup' ? 0.54 : kind === 'auto' || kind === 'auto_blue' ? 0.3 : 0.17,
    clearcoat: kind === 'pickup' ? 0.35 : 1.0,
    clearcoatRoughness: 0.05,
    bumpMap: kind === 'pickup' ? null : (flakeBumpMap ?? null),
    bumpScale: kind === 'gt' || kind === 'hypercar' ? 0.018 : 0.011,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.72, metalness: 0.15 });
  const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xe5e7eb, metalness: 0.94, roughness: 0.14 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x19191a, roughness: 0.9, metalness: 0.05 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2d3b,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe4a0,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const headlights: THREE.Mesh[] = [];
  const taillights: THREE.Mesh[] = [];

  const addWheel = (
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
    isFront: boolean,
    rimColor = 0xe5e7eb,
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rimMat = rimColor === 0xe5e7eb ? chromeMat : new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.35, metalness: 0.3 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    tire.add(rim);
    // Hard-surface red performance brake caliper tucked behind rim spokes
    if (kind === 'gt' || kind === 'hypercar' || kind === 'police') {
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, radius * 0.42, width * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.45 }),
      );
      caliper.position.set(x > 0 ? 0.06 : -0.06, radius * 0.22, -radius * 0.36);
      pivot.add(caliper);
    }
    pivot.add(tire);
    root.add(pivot);
    wheels.push(tire);
    if (isFront) frontSteerPivots.push(pivot);
  };

  if (kind === 'auto' || kind === 'auto_blue') {
    const isBlue = kind === 'auto_blue';
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: isBlue ? 0x0284c7 : 0x137a37,
      roughness: 0.32,
      metalness: 0.24,
      clearcoat: 0.9,
    });
    const yellowMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c414,
      roughness: 0.3,
      metalness: 0.2,
      clearcoat: 0.85,
    });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1f2421, roughness: 0.88, metalness: 0.05 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.58, 2.55), bodyMat);
    base.position.set(0, 0.52, -0.05);
    base.castShadow = true;
    bodyTilt.add(base);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 2.48), yellowMat);
    belt.position.set(0, 0.82, -0.05);
    belt.castShadow = true;
    bodyTilt.add(belt);

    const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.65), isBlue ? bodyMat : yellowMat);
    cowl.position.set(0, 0.92, 1.05);
    cowl.castShadow = true;
    bodyTilt.add(cowl);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.48, 0.08), glassMat);
    shield.position.set(0, 1.32, 0.85);
    shield.rotation.x = -0.18;
    bodyTilt.add(shield);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 2.0), canopyMat);
    canopy.position.set(0, 1.66, -0.2);
    canopy.castShadow = true;
    bodyTilt.add(canopy);

    if (isBlue) {
      // Glowing yellow TAXI roof sign matching attached tuk-tuk screenshot
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.22, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
      );
      taxiSign.position.set(0, 1.84, 0.45);
      bodyTilt.add(taxiSign);
    }

    [
      [-0.64, 1.24, 0.68],
      [0.64, 1.24, 0.68],
      [-0.64, 1.24, -1.12],
      [0.64, 1.24, -1.12],
    ].forEach(([px, py, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6), blackMat);
      p.position.set(px, py, pz);
      bodyTilt.add(p);
    });

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.52), blackMat);
    seat.position.set(0, 0.72, -0.78);
    bodyTilt.add(seat);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.88, 1.38);
    bodyTilt.add(hl);
    headlights.push(hl);

    [-0.5, 0.5].forEach((tx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), tailMat);
      tl.position.set(tx, 0.74, -1.34);
      bodyTilt.add(tl);
      taillights.push(tl);
    });

    const wheelRim = isBlue ? 0xf97316 : 0xe5e7eb;
    addWheel(0, 0.28, 1.08, 0.28, 0.18, true, wheelRim);
    addWheel(-0.68, 0.28, -0.82, 0.28, 0.2, false, wheelRim);
    addWheel(0.68, 0.28, -0.82, 0.28, 0.2, false, wheelRim);
  } else if (kind === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 1.48), blackMat);
    frame.position.set(0, 0.62, 0);
    frame.castShadow = true;
    bodyTilt.add(frame);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.66), paintMat);
    tank.position.set(0, 0.9, 0.2);
    tank.castShadow = true;
    bodyTilt.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.72), blackMat);
    seat.position.set(0, 0.82, -0.38);
    bodyTilt.add(seat);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.08, 0.58);
    bodyTilt.add(handle);

    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.09), chromeMat);
    fork.position.set(0, 0.74, 0.68);
    fork.rotation.x = -0.26;
    bodyTilt.add(fork);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 1.05, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.42, -0.32);
    bodyTilt.add(exhaust);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.94, 0.78);
    bodyTilt.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.08), tailMat);
    tl.position.set(0, 0.82, -0.82);
    bodyTilt.add(tl);
    taillights.push(tl);

    const rider = new THREE.Group();
    const rTorso = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.54, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.78 }),
    );
    rTorso.position.set(0, 1.18, -0.18);
    rTorso.rotation.x = 0.22;
    rTorso.castShadow = true;
    rider.add(rTorso);
    const rHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshPhysicalMaterial({ color: 0x111111, clearcoat: 1, roughness: 0.15 }),
    );
    rHelmet.position.set(0, 1.56, -0.08);
    rHelmet.castShadow = true;
    rider.add(rHelmet);
    rider.visible = false;
    bodyTilt.add(rider);

    addWheel(0, 0.34, 0.76, 0.34, 0.14, true);
    addWheel(0, 0.34, -0.76, 0.34, 0.16, false);

    return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights, rider };
  } else if (kind === 'bus') {
    const L = spec.length;
    const W = spec.width;
    const busBody = new THREE.Mesh(
      new THREE.BoxGeometry(W, 2.25, L),
      new THREE.MeshPhysicalMaterial({ color: 0xc92a2a, roughness: 0.32, metalness: 0.2, clearcoat: 0.8 }),
    );
    busBody.position.set(0, 1.52, 0);
    busBody.castShadow = true;
    busBody.receiveShadow = true;
    bodyTilt.add(busBody);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.04, 0.28, L + 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    stripe.position.set(0, 1.15, 0);
    bodyTilt.add(stripe);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(W + 0.03, 0.86, L * 0.92), glassMat);
    winBand.position.set(0, 2.02, 0);
    bodyTilt.add(winBand);

    const destSign = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.62, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.1 }),
    );
    destSign.position.set(0, 2.48, L / 2 + 0.04);
    bodyTilt.add(destSign);

    [-W * 0.35, W * 0.35].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headMat);
      hl.position.set(lx, 0.72, L / 2 + 0.03);
      bodyTilt.add(hl);
      headlights.push(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), tailMat);
      tl.position.set(lx, 0.78, -L / 2 - 0.03);
      bodyTilt.add(tl);
      taillights.push(tl);
    });

    const r = 0.48;
    const wz = L * 0.32;
    const wx = W * 0.48;
    addWheel(-wx, r, wz, r, 0.28, true);
    addWheel(wx, r, wz, r, 0.28, true);
    addWheel(-wx, r, -wz, r, 0.28, false);
    addWheel(wx, r, -wz, r, 0.28, false);
    return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights };
  } else if (kind === 'truck') {
    const L = spec.length;
    const W = spec.width;
    // Heavy cargo truck cab + box trailer
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 1.9, 2.15), paintMat);
    cab.position.set(0, 1.45, L / 2 - 1.15);
    cab.castShadow = true;
    bodyTilt.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.72, 0.12), glassMat);
    windshield.position.set(0, 1.9, L / 2 - 0.06);
    bodyTilt.add(windshield);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(W, 2.35, L - 2.35),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.62, metalness: 0.18 }),
    );
    cargo.position.set(0, 1.72, -1.1);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    bodyTilt.add(cargo);

    const chassisBar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.32, L - 0.6), blackMat);
    chassisBar.position.set(0, 0.56, 0);
    bodyTilt.add(chassisBar);

    [-W * 0.35, W * 0.35].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), headMat);
      hl.position.set(lx, 0.84, L / 2 - 0.04);
      bodyTilt.add(hl);
      headlights.push(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), tailMat);
      tl.position.set(lx, 0.78, -L / 2 + 0.08);
      bodyTilt.add(tl);
      taillights.push(tl);
    });

    const r = 0.5;
    const wx = W * 0.48;
    addWheel(-wx, r, L * 0.34, r, 0.3, true);
    addWheel(wx, r, L * 0.34, r, 0.3, true);
    addWheel(-wx, r, -L * 0.2, r, 0.32, false);
    addWheel(wx, r, -L * 0.2, r, 0.32, false);
    addWheel(-wx, r, -L * 0.36, r, 0.32, false);
    addWheel(wx, r, -L * 0.36, r, 0.32, false);
    return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights };
  } else if (kind === 'pickup') {
    const L = spec.length;
    const W = spec.width;
    // Matte black rugged off-road pickup truck with roll bar & LED roof lights
    const lower = new THREE.Mesh(new THREE.BoxGeometry(W, 0.72, L), paintMat);
    lower.position.set(0, 0.92, 0);
    lower.castShadow = true;
    lower.receiveShadow = true;
    bodyTilt.add(lower);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.88, 0.68, L * 0.42), paintMat);
    cab.position.set(0, 1.56, 0.32);
    cab.castShadow = true;
    bodyTilt.add(cab);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.46, L * 0.38), glassMat);
    glassBand.position.copy(cab.position);
    bodyTilt.add(glassBand);

    // Open cargo bed interior + roll bar
    const bed = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.14, L * 0.38), blackMat);
    bed.position.set(0, 1.24, -L * 0.26);
    bodyTilt.add(bed);

    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 0.56, 0.14), blackMat);
    rollBar.position.set(0, 1.55, -0.78);
    bodyTilt.add(rollBar);

    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.68, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.2 }),
    );
    ledBar.position.set(0, 1.94, 0.85);
    bodyTilt.add(ledBar);

    [-W * 0.36, W * 0.36].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headMat);
      hl.position.set(lx, 0.96, L / 2 + 0.02);
      bodyTilt.add(hl);
      headlights.push(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.1), tailMat);
      tl.position.set(lx, 0.96, -L / 2 - 0.02);
      bodyTilt.add(tl);
      taillights.push(tl);
    });

    const r = 0.5;
    const wz = L * 0.32;
    const wx = W * 0.5;
    addWheel(-wx, r, wz, r, 0.34, true, 0x3f3f46);
    addWheel(wx, r, wz, r, 0.34, true, 0x3f3f46);
    addWheel(-wx, r, -wz, r, 0.34, false, 0x3f3f46);
    addWheel(wx, r, -wz, r, 0.34, false, 0x3f3f46);
    return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights };
  } else {
    // 4-wheel cars: taxi, suv, gt, hypercar, police
    const L = spec.length;
    const W = spec.width;
    const isHyper = kind === 'hypercar';
    const lowerH = isHyper ? 0.38 : kind === 'gt' ? 0.44 : kind === 'suv' ? 0.68 : 0.54;
    const cabinH = isHyper ? 0.36 : kind === 'gt' ? 0.42 : kind === 'suv' ? 0.7 : 0.54;
    const cabinL = kind === 'suv' ? L * 0.64 : isHyper ? L * 0.44 : kind === 'gt' ? L * 0.46 : L * 0.52;

    const lowerMat = kind === 'taxi' ? blackMat : paintMat;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(W, lowerH, L), lowerMat);
    chassis.position.set(0, 0.36 + lowerH / 2, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyTilt.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.88, cabinH, cabinL), paintMat);
    cabin.position.set(0, 0.36 + lowerH + cabinH / 2 - 0.04, kind === 'suv' ? -0.35 : -0.18);
    cabin.castShadow = true;
    bodyTilt.add(cabin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, cabinH * 0.68, cabinL * 0.92), glassMat);
    glassBand.position.copy(cabin.position);
    bodyTilt.add(glassBand);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.14, 0.18), isHyper ? blackMat : chromeMat);
    frontBumper.position.set(0, 0.34, L / 2);
    bodyTilt.add(frontBumper);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.14, 0.18), isHyper ? blackMat : chromeMat);
    rearBumper.position.set(0, 0.34, -L / 2);
    bodyTilt.add(rearBumper);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(W * 0.56, 0.2, 0.08), blackMat);
    grille.position.set(0, 0.54, L / 2 + 0.01);
    bodyTilt.add(grille);

    const headlightConeMats: THREE.ShaderMaterial[] = [];
    const exhaustGlow: THREE.Mesh[] = [];
    const coneMat = createLightConeMaterial(0xeef6ff, 0.0);
    headlightConeMats.push(coneMat);
    const beamGeo = new THREE.CylinderGeometry(0.16, 1.55, 8.8, 10, 1, true);
    beamGeo.rotateX(Math.PI / 2);

    [-W * 0.36, W * 0.36].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.1), headMat);
      hl.position.set(lx, isHyper ? 0.56 : 0.62, L / 2 + 0.01);
      bodyTilt.add(hl);
      headlights.push(hl);

      // Volumetric headlight cone projecting forward through night fog & rain
      const beam = new THREE.Mesh(beamGeo, coneMat);
      beam.position.set(lx, isHyper ? 0.48 : 0.54, L / 2 + 4.4);
      beam.renderOrder = 3;
      bodyTilt.add(beam);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.1), tailMat);
      tl.position.set(lx, isHyper ? 0.58 : 0.64, -L / 2 - 0.01);
      bodyTilt.add(tl);
      taillights.push(tl);
    });

    let policeRed: THREE.Mesh | undefined;
    let policeBlue: THREE.Mesh | undefined;

    if (kind === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.6 }),
      );
      sign.position.set(0, 0.36 + lowerH + cabinH + 0.05, 0.15);
      bodyTilt.add(sign);
    } else if (kind === 'suv') {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), tireMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 1.02, -L / 2 - 0.1);
      spare.castShadow = true;
      bodyTilt.add(spare);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.08, L * 0.48), blackMat);
      rack.position.set(0, 0.36 + lowerH + cabinH + 0.03, -0.35);
      bodyTilt.add(rack);
    } else if (kind === 'gt' || isHyper) {
      if (isHyper) {
        // Electric orange racing stripe & aero trim matching attached hypercar
        const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35, roughness: 0.22 });
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, lowerH + 0.02, L + 0.02), orangeMat);
        stripe.position.set(0, 0.36 + lowerH / 2, 0);
        bodyTilt.add(stripe);
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, L * 0.86), orangeMat);
        sideL.position.set(-W / 2 - 0.01, 0.38, 0);
        const sideR = sideL.clone();
        sideR.position.x = W / 2 + 0.01;
        bodyTilt.add(sideL, sideR);
      }
      // GT / Hypercar Hard-Surface Aero: splitter, bolted side rivets, diffuser fins & twin nitro exhausts
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 1.05, 0.05, 0.42), blackMat);
      splitter.position.set(0, 0.28, L / 2 + 0.1);
      bodyTilt.add(splitter);
      const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.85), blackMat);
      hoodScoop.position.set(0, 0.38 + lowerH, L * 0.22);
      bodyTilt.add(hoodScoop);
      // Side-skirt titanium rivet bolts
      const boltGeo = new THREE.BoxGeometry(0.05, 0.04, 0.05);
      [-1, 1].forEach((side) => {
        for (let b = -2; b <= 2; b++) {
          const rivet = new THREE.Mesh(boltGeo, chromeMat);
          rivet.position.set(side * (W / 2 + 0.02), 0.36, b * 0.46);
          bodyTilt.add(rivet);
        }
      });
      // Rear diffuser fins
      [-0.48, -0.24, 0.24, 0.48].forEach((fx) => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.22), blackMat);
        fin.position.set(fx, 0.36, -L / 2 - 0.06);
        bodyTilt.add(fin);
      });
      // Twin brushed-metal exhaust pipes + glowing nitro flame cones
      const flameMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      [-0.36, 0.36].forEach((ex) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.28, 10), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.38, -L / 2 - 0.08);
        bodyTilt.add(pipe);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.72, 8), flameMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(ex, 0.38, -L / 2 - 0.46);
        bodyTilt.add(flame);
        exhaustGlow.push(flame);
      });

      // GT Rear wing spoiler
      const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.08, 0.36), blackMat);
      wing.position.set(0, 0.36 + lowerH + 0.3, -L / 2 + 0.24);
      wing.castShadow = true;
      bodyTilt.add(wing);
      [-0.58, 0.58].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.22), blackMat);
        strut.position.set(sx, 0.36 + lowerH + 0.14, -L / 2 + 0.24);
        bodyTilt.add(strut);
      });
    } else if (kind === 'police') {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(W + 0.02, 0.16, L * 0.85),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 }),
      );
      stripe.position.set(0, 0.62, 0);
      bodyTilt.add(stripe);

      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.3), blackMat);
      barBase.position.set(0, 0.36 + lowerH + cabinH + 0.02, -0.1);
      bodyTilt.add(barBase);
      policeRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 }),
      );
      policeRed.position.set(-0.3, 0.36 + lowerH + cabinH + 0.09, -0.1);
      bodyTilt.add(policeRed);
      policeBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x3b82f6, emissiveIntensity: 2.2 }),
      );
      policeBlue.position.set(0.3, 0.36 + lowerH + cabinH + 0.09, -0.1);
      bodyTilt.add(policeBlue);
    }

    const r = kind === 'suv' ? 0.42 : isHyper ? 0.36 : kind === 'gt' ? 0.35 : 0.36;
    const wz = L * 0.32;
    const wx = W * 0.48;
    const rimHex = isHyper ? 0xf97316 : 0xe5e7eb;
    addWheel(-wx, r, wz, r, 0.26, true, rimHex);
    addWheel(wx, r, wz, r, 0.26, true, rimHex);
    addWheel(-wx, r, -wz, r, 0.26, false, rimHex);
    addWheel(wx, r, -wz, r, 0.26, false, rimHex);

    return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights, headlightConeMats, exhaustGlow, policeRed, policeBlue };
  }

  return { root, bodyTilt, wheels, frontSteerPivots, headlights, taillights };
}

/**
 * Coastal Indian Palm Tree (curved trunk + radiating fronds).
 */
export function createPalmTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c43, roughness: 0.92, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x357a3f,
    emissive: 0x3b6e22,
    emissiveIntensity: 0.24,
    roughness: 0.6,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 3.2, 0.15),
    new THREE.Vector3(0.85, 6.8, -0.2),
    new THREE.Vector3(0.6, 9.8, -0.1),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.26, 7, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const top = new THREE.Vector3(0.6, 9.7, -0.1);
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2 + (i % 2) * 0.18;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 4.4), leafMat);
    const pivot = new THREE.Group();
    pivot.position.copy(top);
    pivot.rotation.y = yaw;
    pivot.rotation.x = 0.28 + (i % 2) * 0.18;
    frond.position.z = 2.0;
    frond.castShadow = true;
    pivot.add(frond);
    g.add(pivot);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Gateway-inspired Sandstone Monument Arch at the Marine Promenade.
 */
export function createGatewayMonument(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.82, metalness: 0.04 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x9f7443, roughness: 0.78, metalness: 0.05 });

  [-8.5, 8.5].forEach((x) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 15.5, 6.2), stoneMat);
    pier.position.set(x, 7.75, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 4.2, 8), trimMat);
    turret.position.set(x, 17.5, 0);
    turret.castShadow = true;
    g.add(turret);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), stoneMat);
    dome.position.set(x, 19.6, 0);
    dome.castShadow = true;
    g.add(dome);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(24, 5.2, 6.6), stoneMat);
  lintel.position.set(0, 14.8, 0);
  lintel.castShadow = true;
  g.add(lintel);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(25.2, 1.4, 7.2), trimMat);
  crown.position.set(0, 17.8, 0);
  g.add(crown);

  const topDome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), trimMat);
  topDome.position.set(0, 18.5, 0);
  g.add(topDome);

  return g;
}

/**
 * Chai Tapri roadside stall prop for authentic Indian street flavor.
 */
export function createChaiStall(signTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.85 });
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.78 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.9), woodMat);
  counter.position.y = 0.525;
  counter.castShadow = true;
  g.add(counter);

  [-2, 2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), woodMat);
    post.position.set(px, 1.5, 0.8);
    g.add(post);
    const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), woodMat);
    postB.position.set(px, 1.5, -0.8);
    g.add(postB);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 2.7), tarpMat);
  roof.position.y = 3.05;
  roof.rotation.x = 0.1;
  roof.castShadow = true;
  g.add(roof);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.92, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
  );
  sign.position.set(0, 3.55, 0.95);
  g.add(sign);

  return g;
}

export function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.8, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.6, 8), poleMat);
  pole.position.y = 3.8;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.1), poleMat);
  arm.position.set(0, 7.5, 0.95);
  group.add(arm);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffb84d,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.72), bulbMat);
  bulb.position.set(0, 7.36, 1.85);
  group.add(bulb);

  return { group, bulbMat };
}

/**
 * Elevated Mumbai Metro Rail sleek 3-car train.
 */
export function createMetroTrain(): THREE.Group {
  const train = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.65,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.5,
    roughness: 0.15,
  });

  [-11.5, 0, 11.5].forEach((offsetX) => {
    const car = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.75, 2.8), bodyMat);
    car.position.set(offsetX, 1.4, 0);
    train.add(car);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.66, 0.42, 2.86), stripeMat);
    stripe.position.set(offsetX, 0.72, 0);
    train.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.92, 2.84), glassMat);
    win.position.set(offsetX, 1.72, 0);
    train.add(win);
  });

  return train;
}

/**
 * Ambient coastal seagull rig with flapping wings.
 */
export function createSeagull(): { group: THREE.Group; leftWing: THREE.Mesh; rightWing: THREE.Mesh } {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.56), whiteMat);
  group.add(body);

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.22), whiteMat);
  leftWing.position.set(-0.4, 0.04, 0);
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.22), whiteMat);
  rightWing.position.set(0.4, 0.04, 0);
  const lTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.18), tipMat);
  lTip.position.set(-0.36, 0, 0);
  leftWing.add(lTip);
  const rTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.18), tipMat);
  rTip.position.set(0.36, 0, 0);
  rightWing.add(rTip);

  group.add(leftWing, rightWing);
  return { group, leftWing, rightWing };
}
