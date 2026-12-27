import * as THREE from 'three';
import { ROAD_STEP } from './worldStreamer';

export type PropKind = 'barrier' | 'cone' | 'glass_panel' | 'bollard';

interface DestructibleProp {
  kind: PropKind;
  mesh: THREE.Group;
  x: number;
  z: number;
  radius: number;
  intact: boolean;
  respawnTimer: number;
}

interface DebrisChunk {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
}

export interface ShatterEvent {
  x: number;
  y: number;
  z: number;
  kind: PropKind;
  color: number;
}

const MAX_CHUNKS = 72;

/**
 * Real-time Fracture Physics System:
 * Places destructible concrete barriers, traffic cones, glass bus-stop panels,
 * and glowing bollards along roads. When rammed by a vehicle or hit by gunfire/RPGs,
 * they shatter into spinning, gravity-simulated 3D debris chunks with ground bounce.
 */
export class FractureSystem {
  public readonly group = new THREE.Group();
  private props: DestructibleProp[] = [];
  private chunks: DebrisChunk[] = [];
  private chunkCursor = 0;

  private matConcrete: THREE.MeshStandardMaterial;
  private matStripeRed: THREE.MeshStandardMaterial;
  private matConeOrange: THREE.MeshStandardMaterial;
  private matConeWhite: THREE.MeshStandardMaterial;
  private matGlass: THREE.MeshPhysicalMaterial;
  private matFrame: THREE.MeshStandardMaterial;
  private matBollardCyan: THREE.MeshStandardMaterial;

  private geoBarrierBase: THREE.BoxGeometry;
  private geoBarrierCap: THREE.BoxGeometry;
  private geoCone: THREE.ConeGeometry;
  private geoConeBase: THREE.BoxGeometry;
  private geoGlass: THREE.BoxGeometry;
  private geoPost: THREE.BoxGeometry;
  private geoBollard: THREE.CylinderGeometry;
  private geoDebrisBox: THREE.BoxGeometry;
  private geoDebrisShard: THREE.BoxGeometry;

  constructor() {
    this.matConcrete = new THREE.MeshStandardMaterial({ color: 0xb9b4ab, roughness: 0.92, metalness: 0.04 });
    this.matStripeRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    this.matConeOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, emissive: 0x7c2d12, emissiveIntensity: 0.18 });
    this.matConeWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    this.matGlass = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.58,
    });
    this.matFrame = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    this.matBollardCyan = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    this.geoBarrierBase = new THREE.BoxGeometry(2.6, 0.72, 0.62);
    this.geoBarrierCap = new THREE.BoxGeometry(2.64, 0.18, 0.66);
    this.geoCone = new THREE.ConeGeometry(0.24, 0.78, 10);
    this.geoConeBase = new THREE.BoxGeometry(0.56, 0.08, 0.56);
    this.geoGlass = new THREE.BoxGeometry(2.4, 1.9, 0.08);
    this.geoPost = new THREE.BoxGeometry(0.14, 2.2, 0.14);
    this.geoBollard = new THREE.CylinderGeometry(0.11, 0.14, 0.92, 10);
    this.geoDebrisBox = new THREE.BoxGeometry(0.36, 0.26, 0.3);
    this.geoDebrisShard = new THREE.BoxGeometry(0.42, 0.32, 0.06);

    // Pre-allocate pooled physics debris chunks
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const m = new THREE.Mesh(this.geoDebrisBox, this.matConcrete);
      m.visible = false;
      m.castShadow = true;
      this.group.add(m);
      this.chunks.push({
        active: false,
        mesh: m,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        maxLife: 2.2,
      });
    }

    // Place initial breakable street props along Marine Drive & central avenues
    const initialSpots: Array<{ x: number; z: number; yaw: number; kind: PropKind }> = [
      // Marine Drive concrete chicanes & cones
      { x: -16, z: 72, yaw: 0, kind: 'barrier' },
      { x: -12, z: 72, yaw: 0, kind: 'cone' },
      { x: 18, z: 87, yaw: Math.PI / 2, kind: 'barrier' },
      { x: 22, z: 87, yaw: 0, kind: 'cone' },
      { x: -30, z: 88, yaw: 0, kind: 'glass_panel' },
      { x: 30, z: 71, yaw: 0, kind: 'glass_panel' },
      // Neon glowing bollards flanking intersections
      { x: -31, z: 71, yaw: 0, kind: 'bollard' },
      { x: 49, z: 71, yaw: 0, kind: 'bollard' },
      { x: 49, z: 49, yaw: 0, kind: 'bollard' },
      { x: -49, z: 49, yaw: 0, kind: 'bollard' },
      { x: 32, z: 32, yaw: 0, kind: 'cone' },
      { x: 34, z: 32, yaw: 0, kind: 'cone' },
      { x: 36, z: 32, yaw: 0, kind: 'cone' },
      { x: 48, z: -32, yaw: 0, kind: 'barrier' },
      { x: -32, z: -32, yaw: 0, kind: 'barrier' },
      { x: 10, z: 48, yaw: 0, kind: 'glass_panel' },
      { x: -24, z: 32, yaw: 0, kind: 'glass_panel' },
      { x: -48, z: -32, yaw: Math.PI / 2, kind: 'barrier' },
      { x: 52, z: 12, yaw: Math.PI / 2, kind: 'cone' },
      { x: 54, z: 12, yaw: Math.PI / 2, kind: 'cone' },
      { x: -64, z: 88, yaw: 0, kind: 'glass_panel' },
      { x: -68, z: 72, yaw: 0, kind: 'bollard' },
      { x: 72, z: 88, yaw: 0, kind: 'bollard' },
      { x: 84, z: 72, yaw: 0, kind: 'barrier' },
      { x: 112, z: 40, yaw: Math.PI / 2, kind: 'barrier' },
      { x: 128, z: -20, yaw: 0, kind: 'glass_panel' },
      { x: -112, z: -48, yaw: 0, kind: 'bollard' },
      { x: -128, z: 12, yaw: 0, kind: 'cone' },
    ];

    for (const s of initialSpots) {
      this.spawnProp(s.kind, s.x, s.z, s.yaw);
    }
  }

  private spawnProp(kind: PropKind, x: number, z: number, yaw: number): void {
    const g = new THREE.Group();
    if (kind === 'barrier') {
      const base = new THREE.Mesh(this.geoBarrierBase, this.matConcrete);
      base.position.y = 0.36;
      base.castShadow = true;
      base.receiveShadow = true;
      const cap = new THREE.Mesh(this.geoBarrierCap, this.matStripeRed);
      cap.position.y = 0.78;
      g.add(base, cap);
    } else if (kind === 'cone') {
      const base = new THREE.Mesh(this.geoConeBase, this.matConeWhite);
      base.position.y = 0.04;
      const cone = new THREE.Mesh(this.geoCone, this.matConeOrange);
      cone.position.y = 0.44;
      cone.castShadow = true;
      g.add(base, cone);
    } else if (kind === 'glass_panel') {
      const pane = new THREE.Mesh(this.geoGlass, this.matGlass);
      pane.position.y = 1.08;
      const pL = new THREE.Mesh(this.geoPost, this.matFrame);
      pL.position.set(-1.24, 1.1, 0);
      pL.castShadow = true;
      const pR = pL.clone();
      pR.position.x = 1.24;
      g.add(pane, pL, pR);
    } else {
      const bol = new THREE.Mesh(this.geoBollard, this.matBollardCyan);
      bol.position.y = 0.46;
      bol.castShadow = true;
      g.add(bol);
    }
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    this.group.add(g);
    this.props.push({
      kind,
      mesh: g,
      x,
      z,
      radius: kind === 'barrier' || kind === 'glass_panel' ? 1.5 : 0.75,
      intact: true,
      respawnTimer: 0,
    });
  }

  private shatterProp(p: DestructibleProp, impVx: number, impVz: number, strength: number): ShatterEvent {
    p.intact = false;
    p.mesh.visible = false;
    p.respawnTimer = 28;

    const isGlass = p.kind === 'glass_panel';
    const count = isGlass ? 10 : p.kind === 'barrier' ? 9 : 6;
    const mat =
      p.kind === 'glass_panel'
        ? this.matGlass
        : p.kind === 'barrier'
          ? this.matConcrete
          : p.kind === 'cone'
            ? this.matConeOrange
            : this.matBollardCyan;
    const color =
      p.kind === 'glass_panel'
        ? 0x7dd3fc
        : p.kind === 'barrier'
          ? 0xd6d3d1
          : p.kind === 'cone'
            ? 0xf97316
            : 0x22d3ee;

    for (let i = 0; i < count; i++) {
      const c = this.chunks[this.chunkCursor];
      this.chunkCursor = (this.chunkCursor + 1) % MAX_CHUNKS;
      c.active = true;
      c.life = 0;
      c.maxLife = 1.6 + Math.random() * 1.1;
      c.mesh.geometry = isGlass ? this.geoDebrisShard : this.geoDebrisBox;
      c.mesh.material = p.kind === 'barrier' && i % 3 === 0 ? this.matStripeRed : mat;
      const spread = 0.4 + Math.random() * 0.9;
      c.mesh.position.set(
        p.x + (Math.random() - 0.5) * (p.radius * 0.9),
        0.35 + Math.random() * (isGlass ? 1.4 : 0.65),
        p.z + (Math.random() - 0.5) * (p.radius * 0.9),
      );
      const s = 0.65 + Math.random() * 0.7;
      c.mesh.scale.set(s, s * (isGlass ? 1.2 : 0.85), s);
      c.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.mesh.visible = true;

      const ang = Math.random() * Math.PI * 2;
      const burst = (3.0 + Math.random() * 6.5) * Math.max(0.7, strength);
      c.vx = impVx * 0.65 + Math.cos(ang) * burst * spread;
      c.vz = impVz * 0.65 + Math.sin(ang) * burst * spread;
      c.vy = (4.2 + Math.random() * 6.2) * Math.max(0.6, strength);
      c.rx = (Math.random() - 0.5) * 14;
      c.ry = (Math.random() - 0.5) * 14;
      c.rz = (Math.random() - 0.5) * 14;
    }

    return { x: p.x, y: isGlass ? 1.0 : 0.55, z: p.z, kind: p.kind, color };
  }

  /**
   * Check high-momentum vehicle impacts against destructible street props.
   */
  public checkVehicleImpact(
    vx: number,
    vz: number,
    x: number,
    z: number,
    vehRadius: number,
    speedAbs: number,
  ): ShatterEvent[] {
    if (speedAbs < 4.5) return [];
    const events: ShatterEvent[] = [];
    const strength = Math.min(1.6, speedAbs / 20);
    for (const p of this.props) {
      if (!p.intact) continue;
      if (Math.hypot(p.x - x, p.z - z) < p.radius + vehRadius) {
        events.push(this.shatterProp(p, vx, vz, strength));
      }
    }
    return events;
  }

  /**
   * Check weapon / RPG blast radius against destructible props.
   */
  public checkBlast(x: number, z: number, radius: number, impulse = 1.2): ShatterEvent[] {
    const events: ShatterEvent[] = [];
    for (const p of this.props) {
      if (!p.intact) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius + p.radius) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        events.push(this.shatterProp(p, nx * 12 * impulse, nz * 12 * impulse, impulse));
      }
    }
    return events;
  }

  /**
   * Step debris physics, gravity, bounce, fade-out & infinite road prop recycling.
   */
  public update(dt: number, anchorX: number, anchorZ: number): void {
    for (const c of this.chunks) {
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 22.0 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;

      if (c.mesh.position.y < 0.14) {
        c.mesh.position.y = 0.14;
        c.vy *= -0.44;
        c.vx *= 0.72;
        c.vz *= 0.72;
        c.rx *= 0.7;
        c.ry *= 0.7;
        c.rz *= 0.7;
      }
      const fade = 1 - Math.max(0, (c.life - c.maxLife * 0.65) / (c.maxLife * 0.35));
      c.mesh.scale.multiplyScalar(fade > 0.99 ? 1 : Math.pow(Math.max(0.05, fade), dt * 4.5));
    }

    // Recycle distant props onto stitched 80m roads around the player
    for (const p of this.props) {
      if (!p.intact) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0 && Math.hypot(p.x - anchorX, p.z - anchorZ) > 36) {
          p.intact = true;
          p.mesh.visible = true;
        }
        continue;
      }
      if (Math.hypot(p.x - anchorX, p.z - anchorZ) > 165) {
        const nearestX = Math.round((anchorX + 40) / ROAD_STEP) * ROAD_STEP - 40;
        const nearestZ = Math.round((anchorZ + 40) / ROAD_STEP) * ROAD_STEP - 40;
        const onZ = Math.random() > 0.5;
        if (onZ) {
          p.x = nearestX + (Math.random() > 0.5 ? 9.2 : -9.2);
          p.z = anchorZ + (Math.random() - 0.5) * 140;
          p.mesh.rotation.y = 0;
        } else {
          p.z = nearestZ + (Math.random() > 0.5 ? 9.2 : -9.2);
          p.x = anchorX + (Math.random() - 0.5) * 140;
          p.mesh.rotation.y = Math.PI / 2;
        }
        p.mesh.position.set(p.x, 0, p.z);
        p.intact = true;
        p.mesh.visible = true;
      }
    }
  }

  public dispose(): void {
    this.matConcrete.dispose();
    this.matStripeRed.dispose();
    this.matConeOrange.dispose();
    this.matConeWhite.dispose();
    this.matGlass.dispose();
    this.matFrame.dispose();
    this.matBollardCyan.dispose();
    this.geoBarrierBase.dispose();
    this.geoBarrierCap.dispose();
    this.geoCone.dispose();
    this.geoConeBase.dispose();
    this.geoGlass.dispose();
    this.geoPost.dispose();
    this.geoBollard.dispose();
    this.geoDebrisBox.dispose();
    this.geoDebrisShard.dispose();
  }
}
