import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  REPAIR_BAY,
  ROAD_WIDTH,
  ROAD_X_COORDS,
  ROAD_Z_COORDS,
  SEA_EDGE_Z,
  STUNT_RAMPS,
  WORLD_HALF,
} from './constants';
import {
  createChaiStall,
  createGatewayMonument,
  createMetroTrain,
  createPalmTree,
  createSeagull,
  createStreetLamp,
} from './models';
import { createLightConeMaterial, createSunShaftMaterial } from './shaders';
import type { ProceduralTextureLibrary } from './textures';
import type { BuildingCollider, ClimbZone } from './types';

export interface SeagullActor {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  radius: number;
  speed: number;
  height: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

export interface CityBuildResult {
  group: THREE.Group;
  colliders: BuildingCollider[];
  climbZones: ClimbZone[];
  lampBulbMats: THREE.MeshStandardMaterial[];
  streetLightConeMats: THREE.ShaderMaterial[];
  roadMats: THREE.MeshStandardMaterial[];
  sunShaftMats: THREE.ShaderMaterial[];
  waterMesh: THREE.Mesh | null;
  waterReflector: Reflector | null;
  repairRing: THREE.Mesh;
  metroTrain: THREE.Group;
  seagulls: SeagullActor[];
  dispose: () => void;
}

export function buildIndianCity(
  textures: ProceduralTextureLibrary,
  isSoftwareGl: boolean,
): CityBuildResult {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const climbZones: ClimbZone[] = [];
  const lampBulbMats: THREE.MeshStandardMaterial[] = [];
  const streetLightConeMats: THREE.ShaderMaterial[] = [];
  const roadMats: THREE.MeshStandardMaterial[] = [];
  const sunShaftMats: THREE.ShaderMaterial[] = [];

  // 1. Core City Earth Ground Plane (sits strictly under handcrafted Mumbai sector)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xa69378,
    map: textures.sidewalkMap,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.02,
  });
  textures.sidewalkMap.repeat.set(36, 28);
  textures.sidewalkBump.repeat.set(36, 28);
  const groundGeo = new THREE.PlaneGeometry(364, 280);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(0, -0.04, SEA_EDGE_Z - 140);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Arabian Sea with Planar Reflection (expansive southern ocean for causeway bridges)
  const seaW = 3600;
  const seaD = 1800;
  let waterReflector: Reflector | null = null;
  let waterMesh: THREE.Mesh | null = null;

  const seaGeo = new THREE.PlaneGeometry(seaW, seaD);
  if (!isSoftwareGl) {
    try {
      waterReflector = new Reflector(seaGeo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x3b6f8a,
      });
      waterReflector.rotation.x = -Math.PI / 2;
      waterReflector.position.set(0, -0.55, SEA_EDGE_Z + seaD / 2);
      group.add(waterReflector);
    } catch {
      waterReflector = null;
    }
  }

  // Translucent animated ripple tint layer slightly above reflector for depth + specular shimmer
  const useReflector = Boolean(waterReflector);
  const seaMat = new THREE.MeshPhysicalMaterial({
    color: 0x16536e,
    roughness: 0.14,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    bumpMap: textures.waterNormalMap,
    bumpScale: 0.28,
    transparent: useReflector,
    opacity: useReflector ? 0.42 : 1.0,
  });
  waterMesh = new THREE.Mesh(useReflector ? seaGeo.clone() : seaGeo, seaMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.45, SEA_EDGE_Z + seaD / 2);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Marine Drive Coastal Wall & Tetrapod Breakers
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2b59b, roughness: 0.88 });
  const seaWall = new THREE.Mesh(new THREE.BoxGeometry(WORLD_HALF * 2.2, 1.35, 1.4), wallMat);
  seaWall.position.set(0, 0.55, SEA_EDGE_Z - 1.2);
  seaWall.castShadow = true;
  seaWall.receiveShadow = true;
  group.add(seaWall);

  // Promenade walkway strip along Marine Drive
  const promMat = new THREE.MeshStandardMaterial({ color: 0xc8b291, roughness: 0.82 });
  const prom = new THREE.Mesh(new THREE.BoxGeometry(WORLD_HALF * 2.1, 0.18, 9.5), promMat);
  prom.position.set(0, 0.05, SEA_EDGE_Z - 6.0);
  prom.receiveShadow = true;
  group.add(prom);

  // Coastal rock / tetrapod silhouettes
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.94 });
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockCount = 46;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const rx = -175 + i * 7.8 + Math.sin(i * 2.3) * 1.6;
    const rz = SEA_EDGE_Z + 1.4 + (i % 3) * 1.3;
    dummy.position.set(rx, -0.1, rz);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    dummy.scale.set(0.9 + (i % 3) * 0.25, 0.7 + (i % 2) * 0.3, 0.95);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 3. Static horizon cones removed — WorldStreamer procedurally extends roads & terrain infinitely.

  // 4. PBR Asphalt Roads (X-running & Z-running grid)
  const makeRoadMat = (rx: number, ry: number, rotUv = false) => {
    const col = textures.asphaltMap.clone();
    col.needsUpdate = true;
    col.repeat.set(rx, ry);
    const rough = textures.asphaltRoughness.clone();
    rough.needsUpdate = true;
    rough.repeat.set(rx, ry);
    const bump = textures.asphaltBump.clone();
    bump.needsUpdate = true;
    bump.repeat.set(rx, ry);
    const normal = textures.asphaltNormalMap.clone();
    normal.needsUpdate = true;
    normal.repeat.set(rx, ry);
    if (rotUv) {
      col.center.set(0.5, 0.5);
      col.rotation = Math.PI / 2;
      rough.center.set(0.5, 0.5);
      rough.rotation = Math.PI / 2;
      bump.center.set(0.5, 0.5);
      bump.rotation = Math.PI / 2;
      normal.center.set(0.5, 0.5);
      normal.rotation = Math.PI / 2;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: col,
      roughnessMap: rough,
      normalMap: normal,
      normalScale: new THREE.Vector2(1.45, 1.45),
      bumpMap: bump,
      bumpScale: 0.22,
      roughness: 0.84,
      metalness: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    roadMats.push(mat);
    return mat;
  };

  const zRoadMat = makeRoadMat(1, 18);
  const xRoadMat = makeRoadMat(1, 18);
  const roadLen = 360;

  // North-South avenues along ROAD_X_COORDS
  for (const rx of ROAD_X_COORDS) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), zRoadMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.02, -40);
    r.receiveShadow = true;
    group.add(r);
  }

  // East-West boulevards along ROAD_Z_COORDS
  for (const rz of ROAD_Z_COORDS) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), xRoadMat);
    r.rotation.x = -Math.PI / 2;
    r.rotation.z = Math.PI / 2;
    r.position.set(0, 0.03, rz);
    r.receiveShadow = true;
    group.add(r);
  }

  // Intersection boxes with clean dark asphalt & zebra crossings
  const interMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b2c,
    roughness: 0.65,
    metalness: 0.14,
  });
  roadMats.push(interMat);
  const zebraMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.72 });
  for (const rx of ROAD_X_COORDS) {
    for (const rz of ROAD_Z_COORDS) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 0.4, ROAD_WIDTH + 0.4), interMat);
      box.rotation.x = -Math.PI / 2;
      box.position.set(rx, 0.045, rz);
      box.receiveShadow = true;
      group.add(box);

      // Subtle zebra stripes on each side
      for (let s = -2; s <= 2; s++) {
        const z1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), zebraMat);
        z1.rotation.x = -Math.PI / 2;
        z1.position.set(rx + s * 2.4, 0.055, rz + ROAD_WIDTH / 2 + 1.8);
        group.add(z1);

        const z2 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), zebraMat);
        z2.rotation.x = -Math.PI / 2;
        z2.position.set(rx + s * 2.4, 0.055, rz - ROAD_WIDTH / 2 - 1.8);
        group.add(z2);
      }
    }
  }

  // 5. Iconic Gateway Monument overlooking the Arabian Sea
  const gateway = createGatewayMonument();
  gateway.position.set(0, 0, SEA_EDGE_Z - 4.2);
  group.add(gateway);
  colliders.push({ minX: -11.5, maxX: -5.5, minZ: SEA_EDGE_Z - 7.5, maxZ: SEA_EDGE_Z - 1.0, height: 18 });
  colliders.push({ minX: 5.5, maxX: 11.5, minZ: SEA_EDGE_Z - 7.5, maxZ: SEA_EDGE_Z - 1.0, height: 18 });

  // 6. Repair & Nitro Garage Bay (glowing ring at x=40, z=-80)
  const repairRingGeo = new THREE.RingGeometry(4.6, 5.5, 32);
  repairRingGeo.rotateX(-Math.PI / 2);
  const repairRingMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const repairRing = new THREE.Mesh(repairRingGeo, repairRingMat);
  repairRing.position.set(REPAIR_BAY.x, 0.08, REPAIR_BAY.z);
  group.add(repairRing);

  // Repair garage sign nearby
  const garageSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ map: textures.signTextures[2], roughness: 0.35 }),
  );
  garageSign.position.set(REPAIR_BAY.x + 8.5, 4.4, REPAIR_BAY.z);
  garageSign.rotation.y = -Math.PI / 2;
  group.add(garageSign);

  // 7. Stunt Ramps
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.15 });
  const rampSideMat = new THREE.MeshStandardMaterial({ color: 0x272320, roughness: 0.8 });
  for (const r of STUNT_RAMPS) {
    const shape = new THREE.Shape();
    shape.moveTo(-r.length / 2, 0);
    shape.lineTo(r.length / 2, 0);
    shape.lineTo(r.length / 2, r.height);
    shape.closePath();
    const ext = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
    ext.translate(0, 0, -r.width / 2);
    const mesh = new THREE.Mesh(ext, [rampMat, rampSideMat]);
    mesh.position.set(r.x, 0.02, r.z);
    mesh.rotation.y = r.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 8. City Blocks with Indian Architecture, Balconies, Signboards & Rooftop Water Tanks
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7a7165, roughness: 0.9 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    map: textures.glassTowerMap,
    roughness: 0.12,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const blockXCenters = [-160, -80, 0, 80, 160];
  const blockZCenters = [-160, -80, 0, 60];

  let bSeed = 1;
  for (const bx of blockXCenters) {
    for (const bz of blockZCenters) {
      // Leave open plaza around Repair Bay, central Marine Gateway strip, and BKC Twin Landmark
      if (bz === 60 && Math.abs(bx) < 35) continue;
      if (bx === 40 && bz === -80) continue;
      if (bx === 80 && bz === -80) continue;

      const isHighRise = bx <= -40 && bz <= -80;
      const isNarrowMarine = bz === 60;
      const subPlots = isNarrowMarine
        ? [{ dx: -14, dz: 0, w: 18, d: 14 }, { dx: 14, dz: 0, w: 18, d: 14 }]
        : [
            { dx: -14, dz: -14, w: 20, d: 20 },
            { dx: 14, dz: -14, w: 20, d: 20 },
            { dx: -14, dz: 14, w: 20, d: 20 },
            { dx: 14, dz: 14, w: 20, d: 20 },
          ];

      for (const plot of subPlots) {
        bSeed++;
        const x = bx + plot.dx;
        const z = bz + plot.dz;
        const w = plot.w - 1.5;
        const d = plot.d - 1.5;
        // Skip buildings overlapping roads
        if (ROAD_X_COORDS.some((rx) => Math.abs(x - rx) < ROAD_WIDTH / 2 + w / 2 + 2.5)) continue;
        if (ROAD_Z_COORDS.some((rz) => Math.abs(z - rz) < ROAD_WIDTH / 2 + d / 2 + 2.5)) continue;

        const h = isHighRise
          ? 28 + ((bSeed * 17) % 34)
          : isNarrowMarine
            ? 14 + ((bSeed * 7) % 10)
            : 11 + ((bSeed * 11) % 17);

        const wallMat = isHighRise
          ? glassMat
          : new THREE.MeshStandardMaterial({
              map: textures.buildingMaps[bSeed % textures.buildingMaps.length],
              roughness: 0.78,
              metalness: 0.05,
            });

        const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
          wallMat,
          wallMat,
          roofMat,
          roofMat,
          wallMat,
          wallMat,
        ]);
        building.position.set(x, h / 2, z);
        building.castShadow = true;
        building.receiveShadow = true;
        group.add(building);

        // Rooftop parapet / Indian water tank detail
        if (!isHighRise && bSeed % 2 === 0) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 10), tankMat);
          tank.position.set(x + w * 0.22, h + 1.1, z - d * 0.18);
          tank.castShadow = true;
          group.add(tank);
        } else if (isHighRise) {
          const crown = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.65, 3.2, d * 0.65),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 }),
          );
          crown.position.set(x, h + 1.6, z);
          group.add(crown);
        }

        // Occasional colorful Indian shop signboard mounted on building facade
        if (!isHighRise && bSeed % 3 === 0) {
          const signTex = textures.signTextures[bSeed % textures.signTextures.length];
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(7.2, 1.75, 0.22),
            new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 }),
          );
          sign.position.set(x, 4.3, z + d / 2 + 0.18);
          group.add(sign);
        }

        colliders.push({
          minX: x - w / 2,
          maxX: x + w / 2,
          minZ: z - d / 2,
          maxZ: z + d / 2,
          height: h,
        });

        // Attach steel fire-escape ladder on select front facades so players can climb rooftops!
        if (!isHighRise && bSeed % 4 === 0 && h <= 24) {
          const ladMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.55 });
          const ladX = x + w * 0.25;
          const ladZ = z + d / 2 + 0.28;
          for (const side of [-0.42, 0.42]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, h + 1.0, 0.11), ladMat);
            rail.position.set(ladX + side, (h + 1.0) / 2, ladZ);
            group.add(rail);
          }
          for (let ry = 1.0; ry < h + 0.4; ry += 1.0) {
            const rung = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.08), ladMat);
            rung.position.set(ladX, ry, ladZ);
            group.add(rung);
          }
          climbZones.push({
            kind: 'ladder',
            minX: ladX - 1.15,
            maxX: ladX + 1.15,
            minZ: ladZ - 0.85,
            maxZ: ladZ + 1.35,
            baseY: 0,
            topY: h,
            dir: 'n',
          });
        }
      }
    }
  }

  // 9. Authentic Chai Tapri Roadside Stall at Bazaar Chowk
  const chaiStall = createChaiStall(textures.signTextures[0]);
  chaiStall.position.set(-22, 0, 56);
  chaiStall.rotation.y = 0.25;
  group.add(chaiStall);

  // 10. Palm Trees lining Marine Drive Promenade & key avenues
  for (let px = -158; px <= 158; px += 18) {
    if (Math.abs(px) < 16) continue;
    const palm = createPalmTree(0.9 + ((Math.abs(px) * 7) % 5) * 0.06);
    palm.position.set(px, 0, SEA_EDGE_Z - 6.8);
    palm.rotation.y = px * 0.4;
    group.add(palm);
  }
  // Avenue palm accents
  for (const rz of [-40, 40]) {
    for (const rx of [-80, 0, 80]) {
      const p = createPalmTree(0.85);
      p.position.set(rx + 12, 0, rz + 12);
      group.add(p);
    }
  }

  // 11. Streetlamps along boulevards with volumetric fog cones (glow at sunset/night/monsoon)
  const lampConeGeo = new THREE.CylinderGeometry(0.32, 3.8, 7.2, 12, 1, true);
  const sharedLampConeMat = createLightConeMaterial(0xffc978, 0.0);
  streetLightConeMats.push(sharedLampConeMat);
  for (let lx = -140; lx <= 140; lx += 35) {
    const lamp = createStreetLamp();
    lamp.group.position.set(lx, 0, 80 + ROAD_WIDTH / 2 + 1.8);
    lamp.group.rotation.y = Math.PI;
    const cone = new THREE.Mesh(lampConeGeo, sharedLampConeMat);
    cone.position.set(0, 3.7, 1.85);
    cone.renderOrder = 3;
    lamp.group.add(cone);
    group.add(lamp.group);
    lampBulbMats.push(lamp.bulbMat);
  }
  for (let lz = -100; lz <= 60; lz += 40) {
    const lamp = createStreetLamp();
    lamp.group.position.set(40 - ROAD_WIDTH / 2 - 1.8, 0, lz);
    lamp.group.rotation.y = Math.PI / 2;
    const cone = new THREE.Mesh(lampConeGeo, sharedLampConeMat);
    cone.position.set(0, 3.7, 1.85);
    cone.renderOrder = 3;
    lamp.group.add(cone);
    group.add(lamp.group);
    lampBulbMats.push(lamp.bulbMat);
  }

  // 12. Volumetric Sun Shaft Cones angled across the skyline
  const shaftPositions = [
    { x: -45, y: 28, z: 45, s: 1.0 },
    { x: 18, y: 30, z: 62, s: 1.15 },
    { x: 85, y: 26, z: 32, s: 0.9 },
  ];
  for (const sp of shaftPositions) {
    const coneGeo = new THREE.CylinderGeometry(3.2 * sp.s, 18 * sp.s, 82, 16, 1, true);
    const mat = createSunShaftMaterial(0xffdca2, 0.13);
    const shaft = new THREE.Mesh(coneGeo, mat);
    shaft.position.set(sp.x, sp.y, sp.z);
    shaft.rotation.z = -0.58;
    shaft.rotation.x = 0.25;
    shaft.renderOrder = 3;
    group.add(shaft);
    sunShaftMats.push(mat);
  }

  // 13. Elevated Mumbai Metro Sky-Rail Viaduct & Moving 3-Car Train along z = 12
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85, metalness: 0.1 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(360, 1.3, 4.4), railMat);
  deck.position.set(0, 11.2, 12);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);
  for (let px = -140; px <= 140; px += 40) {
    if (ROAD_X_COORDS.some((rx) => Math.abs(px - rx) < 10)) continue;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 11.2, 1.8), railMat);
    pillar.position.set(px, 5.6, 12);
    pillar.castShadow = true;
    group.add(pillar);
    colliders.push({ minX: px - 1, maxX: px + 1, minZ: 11, maxZ: 13, height: 11 });
  }
  const metroTrain = createMetroTrain();
  metroTrain.position.set(-120, 11.85, 12);
  group.add(metroTrain);

  // 14. Glowing Neon Nightclub Marquee near Marine Promenade
  const clubFrame = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 2.2, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x160f1c, roughness: 0.35 }),
  );
  clubFrame.position.set(22, 6.2, 58);
  clubFrame.rotation.y = -0.22;
  group.add(clubFrame);
  const clubGlow = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 1.5, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  clubGlow.position.set(0, 0, 0.18);
  clubFrame.add(clubGlow);

  // 15. Ambient Coastal Seagulls soaring above Marine Drive & Arabian Sea
  const seagulls: SeagullActor[] = [];
  for (let i = 0; i < 8; i++) {
    const bird = createSeagull();
    group.add(bird.group);
    seagulls.push({
      ...bird,
      radius: 18 + (i % 4) * 9,
      speed: 0.38 + (i % 3) * 0.14,
      height: 15 + (i % 4) * 3.5,
      phase: i * 1.15,
      centerX: -36 + i * 11,
      centerZ: SEA_EDGE_Z + 4 + (i % 3) * 8,
    });
  }

  // 16. Dual-State BKC Twin Skyscraper Landmark: Under-Construction vs Completed Glass Tower
  {
    const lmX = 80;
    const lmZ = -80;
    const lmGroup = new THREE.Group();
    lmGroup.position.set(lmX, 0, lmZ);

    // Podium plaza with reflecting pool & accent palms
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x22202b, roughness: 0.42, metalness: 0.25 });
    const podium = new THREE.Mesh(new THREE.BoxGeometry(52, 0.36, 44), podiumMat);
    podium.position.set(0, 0.18, 0);
    podium.receiveShadow = true;
    lmGroup.add(podium);

    const poolFrame = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.42, 9.5),
      new THREE.MeshStandardMaterial({ color: 0x3b354a, roughness: 0.3, metalness: 0.5 }),
    );
    poolFrame.position.set(0, 0.26, 13.5);
    lmGroup.add(poolFrame);

    const poolWater = new THREE.Mesh(
      new THREE.PlaneGeometry(20.4, 8.1),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.32,
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
      }),
    );
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(0, 0.48, 13.5);
    lmGroup.add(poolWater);

    for (const px of [-20, -13, 13, 20]) {
      const palm = createPalmTree(0.88);
      palm.position.set(px, 0.36, 16.5);
      palm.rotation.y = px * 0.35;
      lmGroup.add(palm);
    }

    // LEFT TOWER: Under Construction (red steel I-beam frame, concrete core, green netting, blue tarp, yellow crane)
    const cTower = new THREE.Group();
    cTower.position.set(-14, 0.36, -3);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x7c7b7e, roughness: 0.92, metalness: 0.05 });
    const steelRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.62 });
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x5c5b61, roughness: 0.88 });
    const greenNetMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.85,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    const blueTarpMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.72,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });

    const core = new THREE.Mesh(new THREE.BoxGeometry(7.2, 62, 6.8), coreMat);
    core.position.set(0, 31, 0);
    core.castShadow = true;
    core.receiveShadow = true;
    cTower.add(core);

    const colOffsets = [
      [-8, -6.5], [0, -6.5], [8, -6.5],
      [-8, 0], [8, 0],
      [-8, 6.5], [0, 6.5], [8, 6.5],
    ];
    for (const [cx, cz] of colOffsets) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 58, 0.75), steelRedMat);
      col.position.set(cx, 29, cz);
      col.castShadow = true;
      cTower.add(col);
    }

    for (let fl = 0; fl < 9; fl++) {
      const fy = 6 + fl * 6.2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.45, 13.8), slabMat);
      slab.position.set(0, fy, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      cTower.add(slab);

      const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(16.9, 0.55, 0.5), steelRedMat);
      frontBeam.position.set(0, fy, 6.75);
      cTower.add(frontBeam);
    }

    // Exposed upper red steel skeleton frame
    const topRing = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.6, 13.8), steelRedMat);
    topRing.position.set(0, 58, 0);
    cTower.add(topRing);

    // Green safety netting panels wrapping mid-upper section
    const netFront = new THREE.Mesh(new THREE.PlaneGeometry(17.1, 18), greenNetMat);
    netFront.position.set(0, 36, 7.05);
    cTower.add(netFront);
    const netLeft = new THREE.Mesh(new THREE.PlaneGeometry(14.1, 18), greenNetMat);
    netLeft.rotation.y = Math.PI / 2;
    netLeft.position.set(-8.6, 36, 0);
    cTower.add(netLeft);

    // Blue tarp wrap covering lower-mid stories
    const tarpFront = new THREE.Mesh(new THREE.PlaneGeometry(17.1, 12.5), blueTarpMat);
    tarpFront.position.set(0, 18.5, 7.12);
    cTower.add(tarpFront);
    const tarpBack = new THREE.Mesh(new THREE.PlaneGeometry(17.1, 12.5), blueTarpMat);
    tarpBack.position.set(0, 18.5, -7.12);
    cTower.add(tarpBack);

    // Yellow lattice tower crane rising beside construction tower
    const craneYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.45 });
    const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.7, 74, 1.7), craneYellow);
    craneMast.position.set(-10.5, 37, -1);
    craneMast.castShadow = true;
    cTower.add(craneMast);

    const craneJib = new THREE.Mesh(new THREE.BoxGeometry(28, 1.25, 1.4), craneYellow);
    craneJib.position.set(0.5, 73.8, -1);
    craneJib.castShadow = true;
    cTower.add(craneJib);

    const craneCab = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.4, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 }),
    );
    craneCab.position.set(-10.5, 74.6, -1);
    cTower.add(craneCab);

    const craneBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff2a55,
        emissive: 0xff2a55,
        emissiveIntensity: 2.2,
      }),
    );
    craneBeacon.position.set(-10.5, 76.5, -1);
    cTower.add(craneBeacon);

    lmGroup.add(cTower);

    // RIGHT TOWER: Completed Sleek Black-Tinted Curtain-Wall Glass Skyscraper
    const gTower = new THREE.Group();
    gTower.position.set(14, 0.36, -3);
    const blackGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      map: textures.glassTowerMap,
      roughness: 0.08,
      metalness: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.24,
      metalness: 0.82,
    });

    const mainShaft = new THREE.Mesh(new THREE.BoxGeometry(18, 70, 16), blackGlassMat);
    mainShaft.position.set(0, 35, 0);
    mainShaft.castShadow = true;
    mainShaft.receiveShadow = true;
    gTower.add(mainShaft);

    // Horizontal dark spandrel fins wrapping facade
    for (let y = 6; y <= 66; y += 6) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.55, 16.6), finMat);
      fin.position.set(0, y, 0);
      gTower.add(fin);
    }

    // Architectural stepped crown with neon Vice magenta/cyan accent strips
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(14, 3.6, 12), finMat);
    crownBase.position.set(0, 71.8, 0);
    gTower.add(crownBase);

    const crownNeonMagenta = new THREE.Mesh(
      new THREE.BoxGeometry(18.3, 0.45, 16.3),
      new THREE.MeshStandardMaterial({
        color: 0xff2a85,
        emissive: 0xff2a85,
        emissiveIntensity: 1.9,
      }),
    );
    crownNeonMagenta.position.set(0, 70.1, 0);
    gTower.add(crownNeonMagenta);

    const crownNeonCyan = new THREE.Mesh(
      new THREE.BoxGeometry(14.3, 0.35, 12.3),
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.6,
      }),
    );
    crownNeonCyan.position.set(0, 73.7, 0);
    gTower.add(crownNeonCyan);

    lmGroup.add(gTower);
    group.add(lmGroup);

    // Solid colliders for both towers
    colliders.push({
      minX: lmX - 22.6,
      maxX: lmX - 5.4,
      minZ: lmZ - 10,
      maxZ: lmZ + 4,
      height: 62,
    });
    colliders.push({
      minX: lmX + 5,
      maxX: lmX + 23,
      minZ: lmZ - 11,
      maxZ: lmZ + 5,
      height: 74,
    });

    // Walkable concrete & steel construction staircase leading from spawn avenue up the BKC podium & lower construction deck
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78 });
    const stairX = lmX - 14;
    const stairStartZ = lmZ + 21;
    const stairSteps = 12;
    const stairRise = 0.52;
    const stairRun = 1.15;
    for (let s = 0; s < stairSteps; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.8, stairRise, stairRun), stairMat);
      step.position.set(stairX, s * stairRise + stairRise / 2, stairStartZ - s * stairRun);
      step.castShadow = true;
      step.receiveShadow = true;
      lmGroup.add(step);
    }
    climbZones.push({
      kind: 'stairs',
      minX: stairX - 2.1,
      maxX: stairX + 2.1,
      minZ: stairStartZ - stairSteps * stairRun,
      maxZ: stairStartZ + 0.8,
      baseY: 0,
      topY: stairSteps * stairRise,
      dir: 'n',
    });

    // Construction hoist ladder running up the red steel tower facade
    const hoistLadderMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.6 });
    const hLadX = lmX - 22.8;
    const hLadZ = lmZ - 2;
    for (const s of [-0.45, 0.45]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 62, 0.14), hoistLadderMat);
      rail.position.set(hLadX, 31, hLadZ + s);
      group.add(rail);
    }
    for (let ry = 1.2; ry < 61; ry += 1.4) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.92), hoistLadderMat);
      rung.position.set(hLadX, ry, hLadZ);
      group.add(rung);
    }
    climbZones.push({
      kind: 'ladder',
      minX: hLadX - 1.4,
      maxX: hLadX + 1.2,
      minZ: hLadZ - 1.3,
      maxZ: hLadZ + 1.3,
      baseY: 0,
      topY: 62,
      dir: 'e',
    });
  }

  return {
    group,
    colliders,
    climbZones,
    lampBulbMats,
    streetLightConeMats,
    roadMats,
    sunShaftMats,
    waterMesh,
    waterReflector,
    repairRing,
    metroTrain,
    seagulls,
    dispose: () => {
      if (waterReflector) {
        try {
          waterReflector.dispose();
        } catch {
          // ignore reflector dispose errors
        }
      }
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
