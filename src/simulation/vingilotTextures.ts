import { MaterialType } from './vingilotMesh';

export interface MaterialTextureData {
  size: number;
  albedo: Uint8Array;
  normal: Uint8Array;
  roughAo: Uint8Array;
}

function hash(ix: number, iy: number): number {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) | 0;
  return ((n ^ (n >>> 16)) & 0x7fffffff) / 2147483647;
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

const clamp255 = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function writeRgb(buf: Uint8Array, idx4: number, r: number, g: number, b: number): void {
  buf[idx4] = clamp255(r);
  buf[idx4 + 1] = clamp255(g);
  buf[idx4 + 2] = clamp255(b);
  buf[idx4 + 3] = 255;
}

function writeRoughAo(buf: Uint8Array, idx4: number, rough: number, ao: number, sheen: number): void {
  buf[idx4] = clamp255(clamp01(rough) * 255);
  buf[idx4 + 1] = clamp255(clamp01(ao) * 255);
  buf[idx4 + 2] = clamp255(clamp01(sheen) * 255);
  buf[idx4 + 3] = 255;
}

function buildNormalFromHeight(size: number, height: Float32Array, strength: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1) & mask) * size;
    const y0 = y * size;
    const yp = ((y + 1) & mask) * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const tl = height[ym + xm];
      const t = height[ym + x];
      const tr = height[ym + xp];
      const l = height[y0 + xm];
      const r = height[y0 + xp];
      const bl = height[yp + xm];
      const b = height[yp + x];
      const br = height[yp + xp];
      let nx = -(tr + 2 * r + br - tl - 2 * l - bl) * strength;
      let ny = -(bl + 2 * b + br - tl - 2 * t - tr) * strength;
      let nz = 1;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx4 = (y0 + x) * 4;
      out[idx4] = clamp255((nx * 0.5 + 0.5) * 255);
      out[idx4 + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      out[idx4 + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      out[idx4 + 3] = 255;
    }
  }
  return out;
}

function isInside4PointStar(dx: number, dy: number, radius: number): boolean {
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx + ady > radius) return false;
  const armW = radius * 0.26;
  return (adx <= radius && ady <= armW * (1 - adx / radius)) || (ady <= radius && adx <= armW * (1 - ady / radius));
}

function isInside6PointStar(dx: number, dy: number, radius: number): boolean {
  for (let k = 0; k < 6; k++) {
    const theta = -Math.PI * 0.5 + k * (Math.PI / 3);
    const rx = Math.cos(theta);
    const ry = Math.sin(theta);
    const along = dx * rx + dy * ry;
    if (along >= 0 && along <= radius) {
      const perp = Math.abs(-dx * ry + dy * rx);
      const halfW = radius * 0.135 * (1 - along / (radius * 1.03));
      if (perp <= halfW) return true;
    }
  }
  return false;
}

function buildNimbrethilWood(size: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  const plankCount = 10;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const plankF = v * plankCount;
    const plankIdx = Math.floor(plankF);
    const plankLocal = plankF - plankIdx;
    const seamMask = clamp01(Math.min(plankLocal, 1 - plankLocal) / 0.05);
    const bevelAO = 0.84 + 0.16 * Math.max(0, Math.sin(plankLocal * Math.PI));
    const plankTone = (hash(plankIdx * 17, 31) - 0.5) * 0.07;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const plankU = (u * 2 + ((plankIdx * 0.37) % 1)) % 1;
      const buttMask = clamp01(Math.min(plankU, 1 - plankU) / 0.012);
      const warp = fbm(u * 4.2 + plankIdx * 3.1, v * 15, 3);
      const ring = Math.sin((v * 44 + warp * 10.5 + plankIdx * 2.1) * Math.PI);
      const finePore = smoothNoise(u * 180, v * 22 + warp * 5);
      const lenticel = smoothNoise(u * 38, v * 110);
      const lenticelMark = lenticel > 0.84 ? (lenticel - 0.84) * 3.6 : 0;
      const isCarved = plankIdx === 1 || plankIdx === 8;
      let scrollWave = 0;
      if (isCarved) {
        const s = Math.abs(Math.sin(u * Math.PI * 16) * Math.cos((plankLocal - 0.5) * Math.PI));
        if (s > 0.6) scrollWave = (s - 0.6) * 2.3;
      }
      const nail =
        Math.hypot((plankU - 0.036) * 2.5, plankLocal - 0.28) < 0.034 ||
        Math.hypot((plankU - 0.036) * 2.5, plankLocal - 0.72) < 0.034
          ? 1
          : 0;
      const seamFactor = Math.min(seamMask, buttMask);
      const grainShade = (0.91 + 0.065 * ring + 0.038 * finePore - lenticelMark * 0.22 + plankTone) * bevelAO;
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(
        albedo,
        idx4,
        236 * grainShade * (0.28 + 0.72 * seamFactor) + scrollWave * 16 - nail * 42,
        232 * grainShade * (0.28 + 0.72 * seamFactor) + scrollWave * 14 - nail * 44,
        224 * grainShade * (0.26 + 0.74 * seamFactor) + scrollWave * 8 - nail * 46,
      );
      height[idx] =
        (0.55 + 0.14 * ring + 0.09 * finePore - lenticelMark * 0.1) * seamFactor + scrollWave * 0.3 + nail * 0.16;
      const rough = Math.min(0.9, Math.max(0.18, 0.34 + 0.12 * (1 - finePore) + (1 - seamFactor) * 0.48 - scrollWave * 0.12));
      const ao = Math.min(1, Math.max(0.2, (0.35 + 0.65 * seamFactor) * bevelAO * (1 - nail * 0.25)));
      writeRoughAo(roughAo, idx4, rough, ao, scrollWave * 0.45 + nail * 0.35);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 3.4), roughAo };
}

function buildDeckPlanks(size: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  const plankCount = 16;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const plankF = u * plankCount;
      const plankIdx = Math.floor(plankF);
      const plankLocal = plankF - plankIdx;
      const seamMask = clamp01(Math.min(plankLocal, 1 - plankLocal) / 0.055);
      const plankV = (v * 3 + ((plankIdx * 0.43) % 1)) % 1;
      const buttMask = clamp01(Math.min(plankV, 1 - plankV) / 0.014);
      const warp = fbm(u * 14, v * 5 + plankIdx * 2.7, 3);
      const grain = Math.sin((u * 88 + warp * 8.5) * Math.PI);
      const fiber = smoothNoise(u * 24 + warp * 3, v * 145);
      const plankTone = (hash(plankIdx * 23, 71) - 0.5) * 0.12;
      const nail =
        Math.hypot(plankLocal - 0.28, (plankV - 0.035) * 2.4) < 0.042 ||
        Math.hypot(plankLocal - 0.72, (plankV - 0.035) * 2.4) < 0.042
          ? 1
          : 0;
      const caulk = Math.min(seamMask, buttMask);
      const shade = 0.89 + 0.075 * grain + 0.048 * fiber + plankTone;
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(
        albedo,
        idx4,
        204 * shade * (0.16 + 0.84 * caulk) - nail * 58,
        192 * shade * (0.16 + 0.84 * caulk) - nail * 56,
        172 * shade * (0.15 + 0.85 * caulk) - nail * 52,
      );
      height[idx] = (0.5 + 0.14 * grain + 0.08 * fiber) * caulk + nail * 0.12;
      writeRoughAo(roughAo, idx4, 0.62 + 0.14 * (1 - fiber) + (1 - caulk) * 0.25, (0.28 + 0.72 * caulk) * (1 - nail * 0.28), nail * 0.3);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 3.2), roughAo };
}

function buildElvenSail(size: number, includeEmblem: boolean): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  const panels = 8;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const dy = v - 0.48;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dx = u - 0.5;
      const gx = u * size * 0.42;
      const gy = v * size * 0.42;
      const warp = Math.sin(gx * Math.PI);
      const weft = Math.sin(gy * Math.PI);
      const cellParity = ((Math.floor(gx) + Math.floor(gy)) & 1) * 2 - 1;
      const weave = 0.5 + 0.24 * warp + 0.24 * weft + 0.08 * cellParity * (warp - weft);
      const clothVar = fbm(u * 8.5, v * 8.5, 3);
      const panelPos = (u * panels) % 1;
      const panelDist = Math.min(panelPos, 1 - panelPos);
      const isPanelSeam = panelDist < 0.022;
      const stitch = panelDist >= 0.011 && panelDist <= 0.02 && (Math.floor(y / 4) & 1) === 0 ? 1 : 0;
      const borderDist = Math.min(u, 1 - u, v, 1 - v);
      const isBorderHem = borderDist < 0.032;
      const isSilverPiping = borderDist >= 0.032 && borderDist <= 0.044;
      const isReefBand = Math.abs(v - 0.77) < 0.008 || Math.abs(v - 0.9) < 0.007;

      let r = 244 - 14 * clothVar + 9 * weave - (isPanelSeam ? 14 : 0) - stitch * 16;
      let g = 246 - 13 * clothVar + 9 * weave - (isPanelSeam ? 13 : 0) - stitch * 15;
      let b = 250 - 11 * clothVar + 10 * weave - (isPanelSeam ? 10 : 0) - stitch * 12;
      let h = 0.42 + 0.17 * weave + 0.05 * clothVar + (isPanelSeam ? 0.11 : 0) + stitch * 0.08;
      let rough = 0.54 - 0.16 * weave + 0.08 * clothVar;
      let ao = (0.86 + 0.14 * weave) * (isPanelSeam ? 0.85 : 1) * (1 - stitch * 0.16);
      let sheen = clamp01(0.28 + 0.34 * weave);

      if (isBorderHem || isReefBand) {
        r *= 0.9;
        g *= 0.91;
        b *= 0.93;
        h += 0.14;
        ao *= 0.88;
        rough += 0.12;
      }
      if (isSilverPiping) {
        r = 212;
        g = 220;
        b = 235;
        h += 0.2;
        rough = 0.24;
        sheen = 0.85;
      }
      if (includeEmblem) {
        const dDiam = Math.abs(dx) + Math.abs(dy);
        if (dDiam <= 0.308) {
          const dist = Math.hypot(dx, dy);
          if (dDiam >= 0.292) {
            r = 236;
            g = 241;
            b = 250;
            h += 0.26;
            rough = 0.22;
            sheen = 0.9;
          } else if (dist >= 0.146 && dist <= 0.174) {
            r = 248 + 4 * weave;
            g = 250 + 4 * weave;
            b = 254;
            h += 0.28;
            rough = 0.26;
            sheen = 0.85;
          } else if (dist < 0.146) {
            const radialSheen = 1 - (dist / 0.146) * 0.25;
            r = 18 + 12 * radialSheen + 6 * weave;
            g = 64 + 22 * radialSheen + 8 * weave;
            b = 138 + 36 * radialSheen + 10 * weave;
            h += 0.16;
            rough = 0.42;
            sheen = 0.48;
            if (isInside6PointStar(dx, dy, 0.144)) {
              r = 244;
              g = 248;
              b = 255;
              h += 0.24;
              rough = 0.2;
              sheen = 0.92;
            }
            const silDist = Math.abs(dx) * 1.25 + Math.abs(dy);
            if (silDist <= 0.044) {
              const facet = dx * dy >= 0 ? 1 : 0.93;
              r = 255 * facet;
              g = 255 * facet;
              b = 255;
              h += 0.36;
              rough = 0.08;
              sheen = 1;
            }
          } else {
            r = 10 + 4 * weave;
            g = 24 + 6 * weave;
            b = 58 + 10 * weave;
            h += 0.12;
            rough = 0.56;
            ao *= 0.9;
            sheen = 0.22;
            const inTop = isInside4PointStar(dx, dy + 0.222, 0.03);
            const inBot = isInside4PointStar(dx, dy - 0.222, 0.03);
            const inCrescent = Math.hypot(dx + 0.222, dy) <= 0.025 && Math.hypot(dx + 0.211, dy + 0.003) >= 0.02;
            const fullMoonD = Math.hypot(dx - 0.222, dy);
            const inFullMoon = fullMoonD <= 0.023;
            if (inTop || inBot || inCrescent || inFullMoon) {
              const ms = inFullMoon ? Math.max(0.86, Math.min(1, 1 - fullMoonD * 4)) : 1;
              r = 238 * ms;
              g = 244 * ms;
              b = 254;
              h += 0.24;
              rough = 0.2;
              sheen = 0.92;
            }
          }
        }
      }
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(albedo, idx4, r, g, b);
      height[idx] = h;
      writeRoughAo(roughAo, idx4, Math.min(0.95, Math.max(0.05, rough)), Math.min(1, Math.max(0.3, ao)), sheen);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 2.9), roughAo };
}

function buildMetal(size: number, rgb: [number, number, number], roughBase: number, freq: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = smoothNoise(u * 95, v * 14);
      const hammer = fbm(u * 20, v * 20, 3);
      const pattern = Math.abs(Math.sin(u * Math.PI * freq) * Math.cos(v * Math.PI * freq));
      const relief = pattern > 0.6 ? (pattern - 0.6) * 1.9 : 0;
      const shade = 0.88 + 0.1 * brush + 0.08 * hammer + relief * 0.11;
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(albedo, idx4, rgb[0] * shade, rgb[1] * shade, rgb[2] * shade);
      height[idx] = 0.5 + 0.11 * hammer + relief * 0.3;
      writeRoughAo(roughAo, idx4, roughBase + 0.09 * (1 - brush) + 0.05 * hammer, 0.83 + 0.17 * relief, 1);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 2.6), roughAo };
}

function buildRiggingRope(size: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const strand = 0.5 + 0.5 * Math.sin((u * 6 + v * 14) * Math.PI * 2);
      const fine = 0.5 + 0.5 * Math.sin((u * 24 - v * 10) * Math.PI * 2);
      const shade = 0.68 + 0.28 * strand + 0.08 * fine;
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(albedo, idx4, 206 * shade, 198 * shade, 184 * shade);
      height[idx] = 0.3 + 0.55 * strand + 0.15 * fine;
      writeRoughAo(roughAo, idx4, 0.84, 0.55 + 0.45 * strand, 0.05);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 3.6), roughAo };
}

function buildSurcoat(size: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const nap = fbm(u * 24, v * 24, 3);
      const shade = 0.8 + 0.18 * nap;
      let r = 20 * shade;
      let g = 54 * shade;
      let b = 104 * shade;
      let h = 0.44 + 0.08 * nap;
      let rough = 0.74;
      let sheen = 0.42;
      const dx = u - 0.5;
      const dy = v - 0.34;
      const d = Math.hypot(dx, dy);
      const inRing = Math.abs(d - 0.145) < 0.008;
      const inStar = isInside6PointStar(dx, dy, 0.115);
      const inHem = Math.abs(v - 0.9) < 0.008 || Math.abs(v - 0.935) < 0.008;
      if (inRing || inStar || inHem) {
        r = 228;
        g = 236;
        b = 248;
        h = 0.85;
        rough = 0.24;
        sheen = 0.92;
      }
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(albedo, idx4, r, g, b);
      height[idx] = h;
      writeRoughAo(roughAo, idx4, rough, 0.9, sheen);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 2.6), roughAo };
}

function buildFlatHeroTexture(size: number, rgb: [number, number, number], rough: number, sheen: number): MaterialTextureData {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const roughAo = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = fbm(u * 22, v * 22, 3);
      const shade = 0.84 + 0.16 * n;
      const idx = y * size + x;
      const idx4 = idx * 4;
      writeRgb(albedo, idx4, rgb[0] * shade, rgb[1] * shade, rgb[2] * shade);
      height[idx] = 0.45 + 0.12 * n;
      writeRoughAo(roughAo, idx4, rough, 0.85 + 0.15 * n, sheen);
    }
  }
  return { size, albedo, normal: buildNormalFromHeight(size, height, 2.4), roughAo };
}

export function generateAllShipTextures(maxTextureSize: number): Record<MaterialType, MaterialTextureData> {
  const capped = Math.min(1024, Math.max(128, maxTextureSize));
  const res = (ideal: number) => Math.max(128, Math.min(ideal, capped));

  const wood = buildNimbrethilWood(res(512));
  const deck = buildDeckPlanks(res(512));
  const sailEmblem = buildElvenSail(res(1024), true);
  const sailPlain = buildElvenSail(res(512), false);
  const gold = buildMetal(res(256), [242, 196, 78], 0.14, 8);
  const silver = buildMetal(res(256), [224, 231, 242], 0.12, 10);
  const rope = buildRiggingRope(res(128));
  const skin = buildFlatHeroTexture(res(256), [232, 196, 176], 0.46, 0.22);
  const hair = buildFlatHeroTexture(res(256), [238, 194, 96], 0.28, 0.85);
  const mail = buildMetal(res(128), [208, 220, 234], 0.2, 18);
  const surcoat = buildSurcoat(res(256));
  const cloak = buildFlatHeroTexture(res(128), [168, 178, 192], 0.65, 0.45);
  const gear = buildFlatHeroTexture(res(128), [88, 56, 38], 0.46, 0.15);
  const emerald = buildFlatHeroTexture(res(64), [24, 186, 86], 0.08, 1);

  return {
    [MaterialType.NIMBRETHIL_WOOD]: wood,
    [MaterialType.DECK_PLANKS]: deck,
    [MaterialType.ELVEN_SAIL]: sailEmblem,
    [MaterialType.ELVEN_SAIL_PLAIN]: sailPlain,
    [MaterialType.GILDED_TRIM]: gold,
    [MaterialType.SILVER_MITHRIL]: silver,
    [MaterialType.LANTERN_GLOW]: silver,
    [MaterialType.RIGGING_ROPE]: rope,
    [MaterialType.SILMARIL_GEM]: gold,
    [MaterialType.EARENDIL_SKIN_HAIR]: skin,
    [MaterialType.EARENDIL_HAIR]: hair,
    [MaterialType.EARENDIL_CHAINMAIL]: mail,
    [MaterialType.EARENDIL_SURCOAT]: surcoat,
    [MaterialType.EARENDIL_CLOAK]: cloak,
    [MaterialType.EARENDIL_GEAR]: gear,
    [MaterialType.EARENDIL_EMERALD]: emerald,
  };
}
