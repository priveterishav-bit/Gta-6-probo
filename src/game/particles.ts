import * as THREE from 'three';

interface Puff {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PUFFS = 320;
const DUST_COUNT = 140;
const RAIN_COUNT = 420;

/**
 * Pooled GPU particle system for tire smoke, exhaust plumes, collision sparks,
 * sunlit floating dust motes, and monsoon rain streaks.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private puffs: Puff[] = [];
  private puffGeo: THREE.BufferGeometry;
  private puffPos: Float32Array;
  private puffCol: Float32Array;
  private puffSize: Float32Array;
  private puffPoints: THREE.Points;

  private dustPos: Float32Array;
  private dustPoints: THREE.Points;

  private rainPos: Float32Array;
  private rainLines: THREE.LineSegments;
  private rainEnabled = false;

  private cursor = 0;

  constructor(softParticleMap: THREE.CanvasTexture) {
    // 1. Pooled puffs (smoke, exhaust, sparks)
    this.puffPos = new Float32Array(MAX_PUFFS * 3);
    this.puffCol = new Float32Array(MAX_PUFFS * 3);
    this.puffSize = new Float32Array(MAX_PUFFS);
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0,
        grow: 0,
        x: 0,
        y: -100,
        z: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      this.puffPos[i * 3 + 1] = -100;
    }

    this.puffGeo = new THREE.BufferGeometry();
    this.puffGeo.setAttribute('position', new THREE.BufferAttribute(this.puffPos, 3));
    this.puffGeo.setAttribute('color', new THREE.BufferAttribute(this.puffCol, 3));

    const puffMat = new THREE.PointsMaterial({
      size: 1.95,
      map: softParticleMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.puffPoints = new THREE.Points(this.puffGeo, puffMat);
    this.puffPoints.frustumCulled = false;
    this.group.add(this.puffPoints);

    // 2. Ambient floating golden dust motes
    this.dustPos = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      this.dustPos[i * 3] = (Math.random() - 0.5) * 90;
      this.dustPos[i * 3 + 1] = 1 + Math.random() * 14;
      this.dustPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffe1a8,
      size: 0.42,
      map: softParticleMap,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.group.add(this.dustPoints);

    // 3. Monsoon rain streaks
    this.rainPos = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 95;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 95;
      this.rainPos[i * 6] = rx;
      this.rainPos[i * 6 + 1] = ry;
      this.rainPos[i * 6 + 2] = rz;
      this.rainPos[i * 6 + 3] = rx - 0.16;
      this.rainPos[i * 6 + 4] = ry - 1.5;
      this.rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc5dceb,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);
  }

  public setRain(active: boolean): void {
    this.rainEnabled = active;
    this.rainLines.visible = active;
    this.dustPoints.visible = !active;
  }

  public setDustColor(colorHex: number): void {
    (this.dustPoints.material as THREE.PointsMaterial).color.setHex(colorHex);
  }

  public emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    maxLife = 0.75,
    size = 1.0,
    grow = 1.2,
  ): void {
    const p = this.puffs[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PUFFS;
    p.active = true;
    p.life = 0;
    p.maxLife = maxLife;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.grow = grow;
    p.r = ((colorHex >> 16) & 255) / 255;
    p.g = ((colorHex >> 8) & 255) / 255;
    p.b = (colorHex & 255) / 255;
  }

  public emitBurst(x: number, y: number, z: number, colorHex: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      this.emit(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.0 + Math.random() * 4.5,
        Math.sin(a) * spd,
        colorHex,
        0.35 + Math.random() * 0.35,
        0.8,
        0.5,
      );
    }
  }

  public update(dt: number, anchorX: number, anchorZ: number): void {
    // Update puffs
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.puffPos[i * 3 + 1] = -100;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.96;
      p.vz *= 0.96;
      p.vy += 0.25 * dt;
      this.puffPos[i * 3] = p.x;
      this.puffPos[i * 3 + 1] = p.y;
      this.puffPos[i * 3 + 2] = p.z;
      this.puffCol[i * 3] = p.r * t;
      this.puffCol[i * 3 + 1] = p.g * t;
      this.puffCol[i * 3 + 2] = p.b * t;
    }
    this.puffGeo.attributes.position.needsUpdate = true;
    this.puffGeo.attributes.color.needsUpdate = true;

    // Anchor & drift golden dust motes around camera/player
    if (this.dustPoints.visible) {
      for (let i = 0; i < DUST_COUNT; i++) {
        let dx = this.dustPos[i * 3] + dt * 0.65;
        let dy = this.dustPos[i * 3 + 1] + Math.sin(dx * 0.4 + i) * dt * 0.22;
        let dz = this.dustPos[i * 3 + 2] + dt * 0.35;
        if (dx - anchorX > 45) dx -= 90;
        if (dx - anchorX < -45) dx += 90;
        if (dz - anchorZ > 45) dz -= 90;
        if (dz - anchorZ < -45) dz += 90;
        if (dy < 0.8) dy = 14;
        if (dy > 15) dy = 1.2;
        this.dustPos[i * 3] = dx;
        this.dustPos[i * 3 + 1] = dy;
        this.dustPos[i * 3 + 2] = dz;
      }
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Update monsoon rain around player
    if (this.rainEnabled) {
      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 6;
        let rx = this.rainPos[idx] - dt * 2.5;
        let ry = this.rainPos[idx + 1] - dt * 36;
        let rz = this.rainPos[idx + 2];
        if (ry < 0) {
          ry += 34;
          rx = anchorX + (Math.random() - 0.5) * 90;
          rz = anchorZ + (Math.random() - 0.5) * 90;
        }
        if (rx - anchorX > 48) rx -= 96;
        if (rx - anchorX < -48) rx += 96;
        if (rz - anchorZ > 48) rz -= 96;
        if (rz - anchorZ < -48) rz += 96;
        this.rainPos[idx] = rx;
        this.rainPos[idx + 1] = ry;
        this.rainPos[idx + 2] = rz;
        this.rainPos[idx + 3] = rx - 0.14;
        this.rainPos[idx + 4] = ry - 1.5;
        this.rainPos[idx + 5] = rz;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.puffGeo.dispose();
    (this.puffPoints.material as THREE.Material).dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
  }
}
