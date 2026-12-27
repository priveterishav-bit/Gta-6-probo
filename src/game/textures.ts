import * as THREE from 'three';
import type { AtmospherePalette } from './constants';

export interface ProceduralTextureLibrary {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormalMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  buildingMaps: THREE.CanvasTexture[];
  glassTowerMap: THREE.CanvasTexture;
  signTextures: THREE.CanvasTexture[];
  contactShadowMap: THREE.CanvasTexture;
  softParticleMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  flakeBumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a rich equirectangular HDRI-style environment texture for IBL reflections
 * and sky dome rendering without external .hdr dependencies.
 */
export function buildHdriSkyTexture(palette: AtmospherePalette): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, palette.skyTop);
  grad.addColorStop(0.36, palette.skyMid);
  grad.addColorStop(0.51, palette.skyHorizon);
  grad.addColorStop(0.56, palette.skyHorizon);
  grad.addColorStop(0.72, '#3d332a');
  grad.addColorStop(1.0, '#1e1915');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft horizon glow clouds
  for (let i = 0; i < 24; i++) {
    const cx = (i * 83 + 30) % 512;
    const cy = 62 + Math.sin(i * 1.9) * 32;
    const rw = 42 + (i % 5) * 18;
    const rh = 8 + (i % 3) * 6;
    const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
    cGrad.addColorStop(0, palette.sunHex + '33');
    cGrad.addColorStop(1, palette.sunHex + '00');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Intense sun / moon lobe for sharp clearcoat car reflections
  const sunX = 185;
  const sunY = palette.skyTop === '#070b18' ? 68 : 104;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 68);
  sunGlow.addColorStop(0, '#ffffff');
  sunGlow.addColorStop(0.18, palette.sunHex);
  sunGlow.addColorStop(0.5, palette.skyHorizon + '66');
  sunGlow.addColorStop(1, palette.skyHorizon + '00');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureLibrary {
  const all: THREE.CanvasTexture[] = [];

  // 1. Asphalt PBR Set (Albedo, Roughness with wet puddle streaks, Bump)
  const [aColC, aCol] = makeCanvas(512, 512);
  aCol.fillStyle = '#2c2b2c';
  aCol.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 512) * 19) % 512;
    const shade = 34 + (i % 26);
    aCol.fillStyle = `rgb(${shade},${shade - 1},${shade + 1})`;
    aCol.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear lanes
  const drawWear = (x: number) => {
    const wg = aCol.createLinearGradient(x - 28, 0, x + 28, 0);
    wg.addColorStop(0, 'rgba(18,18,20,0)');
    wg.addColorStop(0.5, 'rgba(16,16,18,0.42)');
    wg.addColorStop(1, 'rgba(18,18,20,0)');
    aCol.fillStyle = wg;
    aCol.fillRect(x - 28, 0, 56, 512);
  };
  drawWear(135);
  drawWear(375);

  // Subtle double yellow center line & outer white lines
  aCol.fillStyle = '#e2ad28';
  aCol.fillRect(247, 0, 6, 512);
  aCol.fillRect(259, 0, 6, 512);
  aCol.fillStyle = 'rgba(235,232,222,0.85)';
  aCol.fillRect(16, 0, 8, 512);
  aCol.fillRect(488, 0, 8, 512);
  // Dashed lane guides
  aCol.fillStyle = 'rgba(235,232,222,0.68)';
  for (let y = 0; y < 512; y += 64) {
    aCol.fillRect(130, y + 10, 5, 34);
    aCol.fillRect(377, y + 10, 5, 34);
  }

  // Asphalt roughness (bright = rough dry, dark = smooth damp reflection streaks)
  const [aRoughC, aRough] = makeCanvas(512, 512);
  aRough.fillStyle = '#c4c4c4';
  aRough.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 131) % 512;
    const y = (i * 223) % 512;
    const v = 150 + (i % 80);
    aRough.fillStyle = `rgb(${v},${v},${v})`;
    aRough.fillRect(x, y, 3, 3);
  }
  // Glossy damp puddle patches for authentic specular reflections
  for (let i = 0; i < 7; i++) {
    const px = 90 + (i * 63) % 340;
    const py = (i * 97 + 40) % 470;
    const rx = 38 + (i % 3) * 20;
    const ry = 55 + (i % 4) * 24;
    const pg = aRough.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
    pg.addColorStop(0, 'rgba(30,30,30,0.92)');
    pg.addColorStop(0.55, 'rgba(55,55,55,0.65)');
    pg.addColorStop(1, 'rgba(180,180,180,0)');
    aRough.fillStyle = pg;
    aRough.beginPath();
    aRough.ellipse(px, py, rx, ry, 0.25, 0, Math.PI * 2);
    aRough.fill();
  }

  const [aBumpC, aBump] = makeCanvas(256, 256);
  aBump.fillStyle = '#808080';
  aBump.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const x = (i * 59) % 256;
    const y = (i * 107) % 256;
    const v = 80 + (i % 108);
    aBump.fillStyle = `rgb(${v},${v},${v})`;
    aBump.fillRect(x, y, 2, 2);
  }
  // Subtle recessed hairline asphalt cracks & tar seams for deep POM-style relief
  aBump.strokeStyle = 'rgba(22,22,22,0.85)';
  aBump.lineWidth = 1.6;
  for (let c = 0; c < 14; c++) {
    let cx = (c * 67 + 19) % 256;
    let cy = (c * 41 + 11) % 256;
    aBump.beginPath();
    aBump.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += Math.sin(c * 2.1 + s * 1.7) * 18;
      cy += Math.cos(c * 1.3 + s * 2.3) * 14 + 4;
      aBump.lineTo(cx, cy);
    }
    aBump.stroke();
  }

  // Derive true tangent-space RGB normal map via Sobel filter over asphalt bump heightfield
  const [aNormC, aNorm] = makeCanvas(256, 256);
  const bumpData = aBump.getImageData(0, 0, 256, 256).data;
  const normImg = aNorm.createImageData(256, 256);
  const sampleH = (x: number, y: number) => {
    const wx = ((x % 256) + 256) % 256;
    const wy = ((y % 256) + 256) % 256;
    return bumpData[(wy * 256 + wx) * 4] / 255;
  };
  const strength = 2.8;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * 256 + x) * 4;
      normImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;
    }
  }
  aNorm.putImageData(normImg, 0, 0);

  const asphaltMap = finalizeTexture(aColC, true, maxAnisotropy, 1, 1);
  const asphaltRoughness = finalizeTexture(aRoughC, false, maxAnisotropy, 1, 1);
  const asphaltBump = finalizeTexture(aBumpC, false, maxAnisotropy, 1, 1);
  const asphaltNormalMap = finalizeTexture(aNormC, false, maxAnisotropy, 1, 1);
  all.push(asphaltMap, asphaltRoughness, asphaltBump, asphaltNormalMap);

  // 2. Sandstone / Indian Paver Sidewalk
  const [swC, sw] = makeCanvas(256, 256);
  sw.fillStyle = '#b9a78c';
  sw.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const off = (row % 2) * 16;
      const shade = 165 + ((row * 7 + col * 13) % 28);
      sw.fillStyle = `rgb(${shade + 14},${shade},${shade - 20})`;
      sw.fillRect((col * 32 + off) % 256, row * 32, 30, 30);
    }
  }
  const [swBC, swB] = makeCanvas(256, 256);
  swB.fillStyle = '#a0a0a0';
  swB.fillRect(0, 0, 256, 256);
  swB.strokeStyle = '#383838';
  swB.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) {
    swB.beginPath();
    swB.moveTo(0, y);
    swB.lineTo(256, y);
    swB.stroke();
  }
  const sidewalkMap = finalizeTexture(swC, true, maxAnisotropy, 4, 4);
  const sidewalkBump = finalizeTexture(swBC, false, maxAnisotropy, 4, 4);
  all.push(sidewalkMap, sidewalkBump);

  // 3. Indian Building Facade Palettes (Terracotta, Ochre, Mint, Coral, Sandstone)
  const facadeThemes = [
    { wall: '#c97b5d', trim: '#f2e0c4', win: '#233240', awning: '#b43222' },
    { wall: '#d8ab62', trim: '#fff4da', win: '#1f2f3d', awning: '#1f6f5b' },
    { wall: '#5e9691', trim: '#f4ece1', win: '#1a2733', awning: '#d4621d' },
    { wall: '#d4867e', trim: '#faeede', win: '#212b38', awning: '#2a5d9e' },
    { wall: '#c8bca6', trim: '#efe7d6', win: '#243548', awning: '#a62c2b' },
  ];
  const buildingMaps = facadeThemes.map((t, idx) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = t.wall;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle plaster weathering
    for (let i = 0; i < 1200; i++) {
      const x = (i * 97) % 512;
      const y = (i * 151) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, y, 8 + (i % 10), 4 + (i % 6));
    }

    // Horizontal cornices
    ctx.fillStyle = t.trim;
    for (let f = 0; f < 5; f++) {
      const y = f * 96 + 12;
      ctx.fillRect(0, y, 512, 7);
    }

    // Upper floor windows + Indian balconies + AC units
    for (let f = 0; f < 4; f++) {
      const y = f * 96 + 26;
      for (let col = 0; col < 4; col++) {
        const x = col * 124 + 22;
        ctx.fillStyle = t.trim;
        ctx.fillRect(x - 4, y - 4, 84, 60);

        // Recessed window glass with warm/cool interior reflection
        const wg = ctx.createLinearGradient(x, y, x + 76, y + 52);
        const lit = (f * 3 + col + idx) % 4 === 0;
        wg.addColorStop(0, lit ? '#ffdd9a' : t.win);
        wg.addColorStop(1, lit ? '#c47b35' : '#141e27');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y, 76, 52);

        // Window grill bars
        ctx.fillStyle = 'rgba(15,15,15,0.45)';
        ctx.fillRect(x + 36, y, 3, 52);
        ctx.fillRect(x, y + 25, 76, 3);

        // Balcony railing strip
        ctx.fillStyle = t.trim;
        ctx.fillRect(x - 8, y + 52, 92, 9);
        ctx.fillStyle = 'rgba(30,25,22,0.5)';
        ctx.fillRect(x - 4, y + 40, 84, 12);

        // Occasional AC box
        if ((f + col + idx) % 3 === 1) {
          ctx.fillStyle = '#d8d4cc';
          ctx.fillRect(x + 76, y + 32, 16, 12);
          ctx.fillStyle = '#404040';
          ctx.beginPath();
          ctx.arc(x + 82, y + 38, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Ground floor Indian shop fronts + striped awning
    ctx.fillStyle = '#2d2622';
    ctx.fillRect(0, 412, 512, 100);
    for (let s = 0; s < 3; s++) {
      const sx = s * 168 + 14;
      // Shutter or glowing storefront
      ctx.fillStyle = s === 1 ? '#f5cf84' : '#4a5560';
      ctx.fillRect(sx, 434, 144, 72);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let ry = 442; ry < 504; ry += 8) {
        ctx.fillRect(sx, ry, 144, 2);
      }
      // Awning stripes
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 === 0 ? t.awning : '#f7efe1';
        ctx.fillRect(sx - 6 + k * 19.5, 410, 19.5, 24);
      }
    }

    const tex = finalizeTexture(c, true, maxAnisotropy, 1, 1);
    all.push(tex);
    return tex;
  });

  // 4. Modern Glass Tower Texture (Mumbai BKC / Lower Parel vibes)
  const [gtC, gt] = makeCanvas(512, 512);
  gt.fillStyle = '#1b2b3a';
  gt.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * 51 + 4;
      const y = row * 32 + 4;
      const warm = (row * 5 + col * 7) % 9 === 0;
      const g = gt.createLinearGradient(x, y, x + 42, y + 24);
      if (warm) {
        g.addColorStop(0, '#ffd485');
        g.addColorStop(1, '#9e6b3b');
      } else {
        g.addColorStop(0, '#4d7ea1');
        g.addColorStop(1, '#1d3447');
      }
      gt.fillStyle = g;
      gt.fillRect(x, y, 43, 24);
    }
  }
  const glassTowerMap = finalizeTexture(gtC, true, maxAnisotropy, 1, 2);
  all.push(glassTowerMap);

  // 5. Indian Shop Signboards
  const signs = [
    { title: 'CHAI TAPRI', sub: 'MASALA · CUTTING', bg: '#b4341e', fg: '#ffdf8c' },
    { title: 'BOMBAY DHABA', sub: 'OPEN 24 HOURS', bg: '#184e3b', fg: '#ffe5a3' },
    { title: 'AUTO GARAGE', sub: 'REPAIR · NITRO', bg: '#1d3557', fg: '#f4b41a' },
    { title: 'REGAL CINEMA', sub: 'BLOCKBUSTER NIGHTS', bg: '#3e1f47', fg: '#ffcf70' },
  ];
  const signTextures = signs.map((s) => {
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = s.fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = s.fg;
    ctx.font = 'bold 54px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.title, 256, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(s.sub, 256, 94);
    const tex = finalizeTexture(c, true, maxAnisotropy, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    all.push(tex);
    return tex;
  });

  // 6. Soft Contact Shadow Radial Plane
  const [csC, cs] = makeCanvas(128, 128);
  const csg = cs.createRadialGradient(64, 64, 8, 64, 64, 62);
  csg.addColorStop(0, 'rgba(0,0,0,0.82)');
  csg.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  csg.addColorStop(1, 'rgba(0,0,0,0)');
  cs.fillStyle = csg;
  cs.fillRect(0, 0, 128, 128);
  const contactShadowMap = finalizeTexture(csC, true, 1, 1, 1);
  contactShadowMap.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowMap.wrapT = THREE.ClampToEdgeWrapping;
  all.push(contactShadowMap);

  // 7. Soft Particle Puff
  const [ptC, pt] = makeCanvas(64, 64);
  const ptg = pt.createRadialGradient(32, 32, 2, 32, 32, 30);
  ptg.addColorStop(0, 'rgba(255,255,255,1)');
  ptg.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  ptg.addColorStop(1, 'rgba(255,255,255,0)');
  pt.fillStyle = ptg;
  pt.fillRect(0, 0, 64, 64);
  const softParticleMap = finalizeTexture(ptC, true, 1, 1, 1);
  softParticleMap.wrapS = THREE.ClampToEdgeWrapping;
  softParticleMap.wrapT = THREE.ClampToEdgeWrapping;
  all.push(softParticleMap);

  // 8. Water Ripple Bump Map
  const [wC, w] = makeCanvas(256, 256);
  w.fillStyle = '#808080';
  w.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = (i * 53) % 256;
    const y = (i * 79) % 256;
    const rw = 20 + (i % 30);
    const wg = w.createRadialGradient(x, y, 2, x, y, rw);
    wg.addColorStop(0, 'rgba(220,220,220,0.4)');
    wg.addColorStop(1, 'rgba(128,128,128,0)');
    w.fillStyle = wg;
    w.beginPath();
    w.ellipse(x, y, rw, rw * 0.4, 0, 0, Math.PI * 2);
    w.fill();
  }
  const waterNormalMap = finalizeTexture(wC, false, maxAnisotropy, 12, 6);
  all.push(waterNormalMap);

  // 9. Automotive Clearcoat Micro-Flake Sparkle Bump Map
  const [fC, fCtx] = makeCanvas(256, 256);
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const fx = (i * 97 + ((i * 13) % 7)) % 256;
    const fy = (i * 179 + Math.floor(i / 64) * 29) % 256;
    const spark = i % 11 === 0 ? 235 + (i % 20) : 95 + (i % 70);
    fCtx.fillStyle = `rgb(${spark},${spark},${spark})`;
    const sz = i % 17 === 0 ? 2 : 1;
    fCtx.fillRect(fx, fy, sz, sz);
  }
  const flakeBumpMap = finalizeTexture(fC, false, maxAnisotropy, 10, 10);
  all.push(flakeBumpMap);

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltBump,
    asphaltNormalMap,
    sidewalkMap,
    sidewalkBump,
    buildingMaps,
    glassTowerMap,
    signTextures,
    contactShadowMap,
    softParticleMap,
    waterNormalMap,
    flakeBumpMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
