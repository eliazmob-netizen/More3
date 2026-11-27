export enum MaterialType {
  NIMBRETHIL_WOOD = 'nimbrethil_wood',
  DECK_PLANKS = 'deck_planks',
  ELVEN_SAIL = 'elven_sail',
  ELVEN_SAIL_PLAIN = 'elven_sail_plain',
  GILDED_TRIM = 'pure_gold',
  SILVER_MITHRIL = 'silver_mithril',
  LANTERN_GLOW = 'lantern_glow',
  RIGGING_ROPE = 'rigging_rope',
  SILMARIL_GEM = 'silmaril_gem',
  EARENDIL_SKIN_HAIR = 'earendil_skin_hair',
  EARENDIL_HAIR = 'earendil_golden_hair',
  EARENDIL_CHAINMAIL = 'earendil_chainmail',
  EARENDIL_SURCOAT = 'earendil_surcoat',
  EARENDIL_CLOAK = 'earendil_cloak',
  EARENDIL_GEAR = 'earendil_gear',
  EARENDIL_EMERALD = 'earendil_emerald',
}

export interface MaterialSpec {
  roughness: number;
  metallic: number;
  specular: number;
  doubleSided: boolean;
  emissiveBoost: number;
}

export const MATERIAL_SPECS: Record<MaterialType, MaterialSpec> = {
  [MaterialType.NIMBRETHIL_WOOD]: { roughness: 0.36, metallic: 0.04, specular: 0.48, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.DECK_PLANKS]: { roughness: 0.64, metallic: 0.02, specular: 0.24, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.ELVEN_SAIL]: { roughness: 0.46, metallic: 0.24, specular: 0.62, doubleSided: true, emissiveBoost: 0 },
  [MaterialType.ELVEN_SAIL_PLAIN]: { roughness: 0.46, metallic: 0.24, specular: 0.62, doubleSided: true, emissiveBoost: 0 },
  [MaterialType.GILDED_TRIM]: { roughness: 0.16, metallic: 0.96, specular: 1.15, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.SILVER_MITHRIL]: { roughness: 0.14, metallic: 0.94, specular: 1.12, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.LANTERN_GLOW]: { roughness: 0.08, metallic: 0.1, specular: 1.25, doubleSided: false, emissiveBoost: 1.85 },
  [MaterialType.RIGGING_ROPE]: { roughness: 0.84, metallic: 0.0, specular: 0.12, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.SILMARIL_GEM]: { roughness: 0.04, metallic: 0.15, specular: 1.65, doubleSided: false, emissiveBoost: 3.4 },
  [MaterialType.EARENDIL_SKIN_HAIR]: { roughness: 0.5, metallic: 0.04, specular: 0.42, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.EARENDIL_HAIR]: { roughness: 0.34, metallic: 0.14, specular: 0.76, doubleSided: true, emissiveBoost: 0 },
  [MaterialType.EARENDIL_CHAINMAIL]: { roughness: 0.22, metallic: 0.92, specular: 1.08, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.EARENDIL_SURCOAT]: { roughness: 0.72, metallic: 0.08, specular: 0.36, doubleSided: true, emissiveBoost: 0 },
  [MaterialType.EARENDIL_CLOAK]: { roughness: 0.68, metallic: 0.14, specular: 0.46, doubleSided: true, emissiveBoost: 0 },
  [MaterialType.EARENDIL_GEAR]: { roughness: 0.38, metallic: 0.12, specular: 0.56, doubleSided: false, emissiveBoost: 0 },
  [MaterialType.EARENDIL_EMERALD]: { roughness: 0.06, metallic: 0.25, specular: 1.55, doubleSided: false, emissiveBoost: 0.32 },
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const vAdd = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const vSub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const vMul = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const vDot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const vCross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const vLen = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const vNorm = (a: Vec3): Vec3 => {
  const len = vLen(a);
  return len > 1e-6 ? { x: a.x / len, y: a.y / len, z: a.z / len } : { x: 0, y: 1, z: 0 };
};

export const FLOATS_PER_VERTEX = 12;
export const STRIDE_BYTES = FLOATS_PER_VERTEX * 4;

export interface SubMesh {
  name: string;
  material: MaterialType;
  vertices: Float32Array;
  indices: Uint16Array;
  isSail: boolean;
}

export interface OarPart {
  subMesh: SubMesh;
  pivot: Vec3;
  side: number;
  index: number;
  stowOffset: Vec3;
  stowYawRad: number;
  stowRollRad: number;
  basePitchDownRad: number;
  isMini: boolean;
}

export interface VingilotModel {
  subMeshes: SubMesh[];
  oars: OarPart[];
  silmarilPos: [number, number, number];
}

class MeshBuilder {
  private posList: number[] = [];
  private normList: number[] = [];
  private uvList: number[] = [];
  private clothList: number[] = [];
  private indices: number[] = [];

  constructor(
    private readonly name: string,
    private readonly material: MaterialType,
    private readonly isSail = false,
  ) {}

  addVertex(p: Vec3, n: Vec3, u: number, v: number, clothWeight = 0): number {
    const idx = this.posList.length / 3;
    this.posList.push(p.x, p.y, p.z);
    this.normList.push(n.x, n.y, n.z);
    this.uvList.push(u, v);
    this.clothList.push(clothWeight);
    return idx;
  }

  addTriangle(a: number, b: number, c: number): void {
    if (a === b || b === c || a === c) return;
    this.indices.push(a, b, c);
  }

  addQuad(a: number, b: number, c: number, d: number): void {
    this.addTriangle(a, b, c);
    this.addTriangle(a, c, d);
  }

  addGrid(
    cols: number,
    rows: number,
    flipWinding: boolean,
    vertexAt: (c: number, r: number) => number,
  ): void {
    const grid: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < cols; c++) {
        row.push(vertexAt(c, r));
      }
      grid.push(row);
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = grid[r][c];
        const b = grid[r][c + 1];
        const d = grid[r + 1][c];
        const e = grid[r + 1][c + 1];
        if (!flipWinding) {
          this.addQuad(a, b, e, d);
        } else {
          this.addQuad(a, d, e, b);
        }
      }
    }
  }

  addTube(
    points: Vec3[],
    radii: number[],
    sides = 10,
    uScale = 1,
    vScale = 1,
    capEnds = true,
    clothWeights?: number[],
  ): void {
    if (points.length < 2) return;
    const rings: number[][] = [];
    let prevUp = v3(0, 1, 0);
    let accumDist = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i > 0) accumDist += vLen(vSub(p, points[i - 1]));
      const tangent = vNorm(
        i === 0
          ? vSub(points[1], points[0])
          : i === points.length - 1
            ? vSub(points[i], points[i - 1])
            : vSub(points[i + 1], points[i - 1]),
      );
      if (Math.abs(vDot(tangent, prevUp)) > 0.96) prevUp = v3(1, 0, 0);
      const right = vNorm(vCross(tangent, prevUp));
      const up = vNorm(vCross(right, tangent));
      prevUp = up;
      const r = radii[i];
      const cw = clothWeights?.[i] ?? 0;
      const ring: number[] = [];
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const normal = vNorm(vAdd(vMul(right, Math.cos(angle)), vMul(up, Math.sin(angle))));
        const pos = vAdd(p, vMul(normal, r));
        ring.push(this.addVertex(pos, normal, (s / sides) * uScale, accumDist * vScale, cw));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let s = 0; s < sides; s++) {
        this.addQuad(rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s]);
      }
    }
    if (capEnds && points.length >= 2) {
      const startT = vNorm(vSub(points[0], points[1]));
      const cStart = this.addVertex(points[0], startT, 0.5, 0.5);
      for (let s = 0; s < sides; s++) this.addTriangle(cStart, rings[0][s + 1], rings[0][s]);
      const endT = vNorm(vSub(points[points.length - 1], points[points.length - 2]));
      const cEnd = this.addVertex(points[points.length - 1], endT, 0.5, 0.5);
      const lastRing = rings[rings.length - 1];
      for (let s = 0; s < sides; s++) this.addTriangle(cEnd, lastRing[s], lastRing[s + 1]);
    }
  }

  addAtlasTube(
    points: Vec3[],
    radii: number[],
    sides: number,
    uMin: number,
    uMax: number,
    vMin: number,
    vMax: number,
    capEnds = true,
    clothWeights?: number[],
  ): void {
    if (points.length < 2) return;
    const rings: number[][] = [];
    let prevUp = v3(0, 1, 0);
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const tangent = vNorm(
        i === 0
          ? vSub(points[1], points[0])
          : i === points.length - 1
            ? vSub(points[i], points[i - 1])
            : vSub(points[i + 1], points[i - 1]),
      );
      if (Math.abs(vDot(tangent, prevUp)) > 0.96) prevUp = v3(1, 0, 0);
      const right = vNorm(vCross(tangent, prevUp));
      const up = vNorm(vCross(right, tangent));
      prevUp = up;
      const r = radii[i];
      const cw = clothWeights?.[i] ?? 0;
      const vFrac = i / (points.length - 1);
      const vTex = vMin + (vMax - vMin) * vFrac;
      const ring: number[] = [];
      for (let s = 0; s <= sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const n = vNorm(vAdd(vMul(right, Math.cos(ang)), vMul(up, Math.sin(ang))));
        const uTex = uMin + (uMax - uMin) * (s / sides);
        ring.push(this.addVertex(vAdd(p, vMul(n, r)), n, uTex, vTex, cw));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let s = 0; s < sides; s++) {
        this.addQuad(rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s]);
      }
    }
    if (capEnds && points.length >= 2) {
      const startT = vNorm(vSub(points[0], points[1]));
      const cStart = this.addVertex(points[0], startT, (uMin + uMax) * 0.5, vMin);
      for (let s = 0; s < sides; s++) this.addTriangle(cStart, rings[0][s + 1], rings[0][s]);
      const endT = vNorm(vSub(points[points.length - 1], points[points.length - 2]));
      const cEnd = this.addVertex(points[points.length - 1], endT, (uMin + uMax) * 0.5, vMax);
      const lastRing = rings[rings.length - 1];
      for (let s = 0; s < sides; s++) this.addTriangle(cEnd, lastRing[s], lastRing[s + 1]);
    }
  }

  addBox(center: Vec3, halfExtents: Vec3, yawRad = 0, uvScale = 1): void {
    const cy = Math.cos(yawRad);
    const sy = Math.sin(yawRad);
    const rot = (p: Vec3): Vec3 =>
      v3(p.x * cy + p.z * sy + center.x, p.y + center.y, -p.x * sy + p.z * cy + center.z);
    const rotN = (p: Vec3): Vec3 => vNorm(v3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy));
    const hx = halfExtents.x;
    const hy = halfExtents.y;
    const hz = halfExtents.z;
    const faces: Array<[Vec3, Vec3[], [number, number]]> = [
      [v3(0, 0, 1), [v3(-hx, -hy, hz), v3(hx, -hy, hz), v3(hx, hy, hz), v3(-hx, hy, hz)], [hx * 2, hy * 2]],
      [v3(0, 0, -1), [v3(hx, -hy, -hz), v3(-hx, -hy, -hz), v3(-hx, hy, -hz), v3(hx, hy, -hz)], [hx * 2, hy * 2]],
      [v3(1, 0, 0), [v3(hx, -hy, hz), v3(hx, -hy, -hz), v3(hx, hy, -hz), v3(hx, hy, hz)], [hz * 2, hy * 2]],
      [v3(-1, 0, 0), [v3(-hx, -hy, -hz), v3(-hx, -hy, hz), v3(-hx, hy, hz), v3(-hx, hy, -hz)], [hz * 2, hy * 2]],
      [v3(0, 1, 0), [v3(-hx, hy, hz), v3(hx, hy, hz), v3(hx, hy, -hz), v3(-hx, hy, -hz)], [hx * 2, hz * 2]],
      [v3(0, -1, 0), [v3(-hx, -hy, -hz), v3(hx, -hy, -hz), v3(hx, -hy, hz), v3(-hx, -hy, hz)], [hx * 2, hz * 2]],
    ];
    for (const [n, corners, dims] of faces) {
      const rn = rotN(n);
      const uMax = dims[0] * uvScale;
      const vMax = dims[1] * uvScale;
      const v0 = this.addVertex(rot(corners[0]), rn, 0, 0);
      const v1 = this.addVertex(rot(corners[1]), rn, uMax, 0);
      const v2 = this.addVertex(rot(corners[2]), rn, uMax, vMax);
      const v3i = this.addVertex(rot(corners[3]), rn, 0, vMax);
      this.addQuad(v0, v1, v2, v3i);
    }
  }

  build(recomputeSmoothNormals = false): SubMesh {
    const vCount = this.posList.length / 3;
    const normals = new Float32Array(vCount * 3);
    const tangents = new Float32Array(vCount * 3);
    if (!recomputeSmoothNormals) {
      for (let i = 0; i < normals.length; i++) normals[i] = this.normList[i];
    }
    for (let i = 0; i < this.indices.length; i += 3) {
      const i0 = this.indices[i];
      const i1 = this.indices[i + 1];
      const i2 = this.indices[i + 2];
      const x0 = this.posList[i0 * 3];
      const y0 = this.posList[i0 * 3 + 1];
      const z0 = this.posList[i0 * 3 + 2];
      const e1x = this.posList[i1 * 3] - x0;
      const e1y = this.posList[i1 * 3 + 1] - y0;
      const e1z = this.posList[i1 * 3 + 2] - z0;
      const e2x = this.posList[i2 * 3] - x0;
      const e2y = this.posList[i2 * 3 + 1] - y0;
      const e2z = this.posList[i2 * 3 + 2] - z0;
      if (recomputeSmoothNormals) {
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        for (const vi of [i0, i1, i2]) {
          normals[vi * 3] += nx;
          normals[vi * 3 + 1] += ny;
          normals[vi * 3 + 2] += nz;
        }
      }
      const u0 = this.uvList[i0 * 2];
      const v0 = this.uvList[i0 * 2 + 1];
      const du1 = this.uvList[i1 * 2] - u0;
      const dv1 = this.uvList[i1 * 2 + 1] - v0;
      const du2 = this.uvList[i2 * 2] - u0;
      const dv2 = this.uvList[i2 * 2 + 1] - v0;
      const det = du1 * dv2 - du2 * dv1;
      let tx: number;
      let ty: number;
      let tz: number;
      if (Math.abs(det) > 1e-7) {
        const inv = 1 / det;
        tx = inv * (dv2 * e1x - dv1 * e2x);
        ty = inv * (dv2 * e1y - dv1 * e2y);
        tz = inv * (dv2 * e1z - dv1 * e2z);
      } else {
        tx = e1x;
        ty = e1y;
        tz = e1z;
      }
      for (const vi of [i0, i1, i2]) {
        tangents[vi * 3] += tx;
        tangents[vi * 3 + 1] += ty;
        tangents[vi * 3 + 2] += tz;
      }
    }
    const packed = new Float32Array(vCount * FLOATS_PER_VERTEX);
    for (let v = 0; v < vCount; v++) {
      let nx = normals[v * 3];
      let ny = normals[v * 3 + 1];
      let nz = normals[v * 3 + 2];
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-6) {
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
      } else {
        nx = 0;
        ny = 1;
        nz = 0;
      }
      let tx = tangents[v * 3];
      let ty = tangents[v * 3 + 1];
      let tz = tangents[v * 3 + 2];
      const nDotT = nx * tx + ny * ty + nz * tz;
      tx -= nx * nDotT;
      ty -= ny * nDotT;
      tz -= nz * nDotT;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-6) {
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
      } else {
        const upX = Math.abs(ny) < 0.9 ? 0 : 1;
        const upY = Math.abs(ny) < 0.9 ? 1 : 0;
        tx = upY * nz;
        ty = -upX * nz;
        tz = upX * ny - upY * nx;
        const fLen = Math.max(1e-6, Math.hypot(tx, ty, tz));
        tx /= fLen;
        ty /= fLen;
        tz /= fLen;
      }
      const base = v * FLOATS_PER_VERTEX;
      packed[base] = this.posList[v * 3];
      packed[base + 1] = this.posList[v * 3 + 1];
      packed[base + 2] = this.posList[v * 3 + 2];
      packed[base + 3] = nx;
      packed[base + 4] = ny;
      packed[base + 5] = nz;
      packed[base + 6] = this.uvList[v * 2];
      packed[base + 7] = this.uvList[v * 2 + 1];
      packed[base + 8] = tx;
      packed[base + 9] = ty;
      packed[base + 10] = tz;
      packed[base + 11] = this.clothList[v];
    }
    return {
      name: this.name,
      material: this.material,
      vertices: packed,
      indices: new Uint16Array(this.indices),
      isSail: this.isSail,
    };
  }
}

function addCarvedFeatherBlade(
  builder: MeshBuilder,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  outHint: Vec3,
  bladeHalfWidth: number,
  bladeHalfThick: number,
  lengthSteps: number,
  loopSteps: number,
): void {
  const bezierPos = (s: number): Vec3 => {
    const inv = 1 - s;
    return vAdd(
      vAdd(vMul(p0, inv * inv * inv), vMul(p1, 3 * inv * inv * s)),
      vAdd(vMul(p2, 3 * inv * s * s), vMul(p3, s * s * s)),
    );
  };
  const bezierTan = (s: number): Vec3 => {
    const inv = 1 - s;
    return vAdd(
      vAdd(vMul(vSub(p1, p0), 3 * inv * inv), vMul(vSub(p2, p1), 6 * inv * s)),
      vMul(vSub(p3, p2), 3 * s * s),
    );
  };
  builder.addGrid(loopSteps + 1, lengthSteps + 1, false, (c, r) => {
    const s = r / lengthSteps;
    const theta = (c / loopSteps) * Math.PI * 2;
    const center = bezierPos(s);
    const tangent = vNorm(bezierTan(s));
    const uProj = vSub(outHint, vMul(tangent, vDot(outHint, tangent)));
    const upVec = vNorm(vLen(uProj) > 1e-4 ? uProj : vCross(v3(0, 1, 0), tangent));
    const widthVec = vNorm(vCross(upVec, tangent));
    const tipRound = Math.sqrt(Math.max(0, 1 - s * s));
    const widthEnv = (0.76 + 0.28 * Math.max(0, Math.sin(s * Math.PI * 0.65))) * tipRound;
    const thickEnv = (1 - 0.35 * s) * tipRound;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const rachis = sinT > 0 ? Math.exp(-cosT * cosT * 7.5) * bladeHalfThick * 0.28 * thickEnv : 0;
    const wOff = cosT * bladeHalfWidth * widthEnv;
    const uOff = sinT * bladeHalfThick * thickEnv + rachis;
    const pos = vAdd(center, vAdd(vMul(widthVec, wOff), vMul(upVec, uOff)));
    const norm = vNorm(vAdd(vMul(widthVec, cosT), vMul(upVec, sinT)));
    return builder.addVertex(pos, norm, cosT * 0.5 + 0.5, s * 1.4);
  });
}

function addSilverLantern(
  silver: MeshBuilder,
  lanternGlow: MeshBuilder,
  center: Vec3,
  scale = 1,
): void {
  silver.addTube(
    [vAdd(center, v3(0, 0.08 * scale, 0)), vAdd(center, v3(0, 0.13 * scale, 0))],
    [0.068 * scale, 0.015 * scale],
    8,
  );
  silver.addTube(
    [vAdd(center, v3(0, -0.09 * scale, 0)), vAdd(center, v3(0, -0.06 * scale, 0))],
    [0.036 * scale, 0.06 * scale],
    8,
  );
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const r = 0.054 * scale;
    const ox = Math.cos(a) * r;
    const oz = Math.sin(a) * r;
    silver.addTube(
      [vAdd(center, v3(ox, -0.06 * scale, oz)), vAdd(center, v3(ox, 0.08 * scale, oz))],
      [0.006 * scale, 0.006 * scale],
      5,
    );
  }
  lanternGlow.addBox(vAdd(center, v3(0, 0.01 * scale, 0)), v3(0.038 * scale, 0.058 * scale, 0.038 * scale));
}

function addSquareSail(
  sails: MeshBuilder,
  topY: number,
  bottomY: number,
  z: number,
  topHalfW: number,
  bottomHalfW: number,
  bellyDepth: number,
  cols: number,
  rows: number,
): void {
  sails.addGrid(cols, rows, false, (c, r) => {
    const u = c / (cols - 1);
    const v = r / (rows - 1);
    const xNorm = u * 2 - 1;
    const halfW = topHalfW * (1 - v) + bottomHalfW * v;
    const waistPinch = 1 - 0.05 * Math.sin(v * Math.PI);
    const x = xNorm * halfW * waistPinch;
    const footArch = Math.sin(u * Math.PI) * 0.1 * v;
    const y = topY - (topY - bottomY - footArch) * v;
    const horizArch = Math.max(0, Math.cos(xNorm * Math.PI * 0.5));
    const vertArch = Math.max(0, Math.sin(Math.pow(Math.max(0, v), 0.75) * Math.PI));
    const billow = bellyDepth * horizArch * vertArch;
    const clothW = Math.min(1, Math.max(0, Math.pow(Math.max(0, v), 0.85) * (0.35 + 0.65 * horizArch)));
    return sails.addVertex(v3(x, y, z + billow), v3(0, 0, 1), u, v, clothW);
  });
}

function addTriangularSail(
  sails: MeshBuilder,
  apexTop: Vec3,
  tackFront: Vec3,
  clewAft: Vec3,
  bellyX: number,
  cols: number,
  rows: number,
): void {
  sails.addGrid(cols, rows, false, (c, r) => {
    const v = r / (rows - 1);
    const u = c / (cols - 1);
    const leftEdge = vAdd(vMul(apexTop, 1 - v), vMul(tackFront, v));
    const rightEdge = vAdd(vMul(apexTop, 1 - v), vMul(clewAft, v));
    const basePos = vAdd(vMul(leftEdge, 1 - u), vMul(rightEdge, u));
    const belly = bellyX * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    const clothW = Math.min(1, Math.max(0, Math.max(0, Math.sin(u * Math.PI)) * Math.pow(Math.max(0, v), 0.7)));
    return sails.addVertex(vAdd(basePos, v3(belly, 0, 0)), v3(1, 0, 0), u, v, clothW);
  });
}

function addPennant(sails: MeshBuilder, origin: Vec3, length: number, height: number): void {
  const cols = 14;
  const rows = 5;
  sails.addGrid(cols, rows, false, (c, r) => {
    const u = c / (cols - 1);
    const v = r / (rows - 1) - 0.5;
    const taper = 1 - u * 0.88;
    const waveX = Math.sin(u * Math.PI * 2.2) * 0.08 * u;
    const droopY = -u * u * 0.07;
    return sails.addVertex(
      vAdd(origin, v3(waveX, v * height * taper + droopY, -u * length)),
      v3(1, 0, 0),
      u * 0.25,
      (v + 0.5) * 0.25,
      Math.pow(Math.max(0, u), 0.7),
    );
  });
}

function buildEarendilHelmsman(seated: boolean, origin: Vec3, scale: number): SubMesh[] {
  const yShift = seated ? -0.58 : 0;
  const skinHair = new MeshBuilder('earendil_skin', MaterialType.EARENDIL_SKIN_HAIR);
  const hair = new MeshBuilder('earendil_golden_hair', MaterialType.EARENDIL_HAIR, true);
  const chainmail = new MeshBuilder('earendil_mithril_mail', MaterialType.EARENDIL_CHAINMAIL);
  const surcoat = new MeshBuilder('earendil_blue_surcoat', MaterialType.EARENDIL_SURCOAT);
  const cloak = new MeshBuilder('earendil_silver_cloak', MaterialType.EARENDIL_CLOAK, true);
  const gear = new MeshBuilder('earendil_gear', MaterialType.EARENDIL_GEAR);
  const silver = new MeshBuilder('earendil_silver', MaterialType.SILVER_MITHRIL);
  const gold = new MeshBuilder('earendil_gold', MaterialType.GILDED_TRIM);
  const emerald = new MeshBuilder('earendil_emerald', MaterialType.EARENDIL_EMERALD);
  const silmaril = new MeshBuilder('earendil_brow_silmaril', MaterialType.SILMARIL_GEM);
  const fletching = new MeshBuilder('earendil_fletching', MaterialType.ELVEN_SAIL_PLAIN);

  // Legs & boots
  for (const side of [-1, 1]) {
    if (seated) {
      const hip = v3(side * 0.12, 0.45, 0);
      const knee = v3(side * 0.155, 0.41, 0.33);
      const ankle = v3(side * 0.155, 0.11, 0.36);
      surcoat.addTube([hip, knee, v3(ankle.x, 0.3, ankle.z)], [0.105, 0.088, 0.072], 8);
      gear.addAtlasTube(
        [v3(ankle.x, 0.34, ankle.z), v3(ankle.x, 0.22, ankle.z - 0.005), v3(ankle.x, 0.09, ankle.z)],
        [0.08, 0.068, 0.062],
        8,
        0.06, 0.44, 0.06, 0.44,
      );
      const yaw = side * 0.12;
      const fDir = v3(Math.sin(yaw), 0, Math.cos(yaw));
      const fBase = v3(ankle.x, 0.055, ankle.z);
      gear.addAtlasTube(
        [vSub(fBase, vMul(fDir, 0.04)), vAdd(fBase, vMul(fDir, 0.08)), vAdd(fBase, vMul(fDir, 0.2))],
        [0.06, 0.052, 0.022],
        7,
        0.06, 0.44, 0.06, 0.44,
      );
    } else {
      const hipX = side * 0.115;
      const footX = side * 0.165;
      const footZ = side < 0 ? -0.04 : 0.05;
      surcoat.addTube(
        [v3(hipX, 1.0, 0), v3((hipX + footX) * 0.5, 0.72, footZ * 0.5), v3(footX, 0.48, footZ)],
        [0.105, 0.088, 0.072],
        8,
      );
      gear.addAtlasTube(
        [v3(footX, 0.54, footZ), v3(footX, 0.32, footZ - 0.01), v3(footX, 0.11, footZ)],
        [0.082, 0.068, 0.062],
        8,
        0.06, 0.44, 0.06, 0.44,
      );
      const yaw = side * 0.14;
      const fDir = v3(Math.sin(yaw), 0, Math.cos(yaw));
      const fBase = v3(footX, 0.055, footZ);
      gear.addAtlasTube(
        [vSub(fBase, vMul(fDir, 0.04)), vAdd(fBase, vMul(fDir, 0.08)), vAdd(fBase, vMul(fDir, 0.2))],
        [0.06, 0.052, 0.022],
        7,
        0.06, 0.44, 0.06, 0.44,
      );
    }
  }

  // Torso & surcoat
  const torsoProfile = (v: number): [number, number] => {
    if (v < 0.5) {
      const t = v / 0.5;
      return [0.24 - t * 0.055, 0.17 - t * 0.035];
    }
    const t = (v - 0.5) / 0.5;
    const chest = Math.max(0, Math.sin(t * Math.PI * 0.72));
    return [
      0.185 + t * 0.055 + chest * 0.025,
      0.135 + chest * 0.03 - (t > 0.85 ? (t - 0.85) * 0.18 : 0),
    ];
  };
  const mailRows = 10;
  const mailCols = 16;
  chainmail.addGrid(mailCols + 1, mailRows + 1, true, (c, r) => {
    const v = r / mailRows;
    const ang = (c / mailCols) * Math.PI * 2;
    const y = seated ? 0.28 + v * (1.58 + yShift - 0.28) : 0.46 + v * 1.12;
    const [rx, rz] = torsoProfile(v);
    const lapZ = seated && v < 0.45 && Math.cos(ang) > 0 ? (0.45 - v) * 0.28 * Math.cos(ang) : 0;
    return chainmail.addVertex(
      v3(Math.sin(ang) * rx * 0.96, y, Math.cos(ang) * rz * 0.95 - 0.01 + lapZ),
      vNorm(v3(Math.sin(ang), 0.05, Math.cos(ang))),
      (c / mailCols) * 2,
      v * 2.4,
    );
  });
  const torsoRows = 10;
  const torsoCols = 18;
  surcoat.addGrid(torsoCols + 1, torsoRows + 1, true, (c, r) => {
    const v = r / torsoRows;
    const ang = (c / torsoCols - 0.5) * Math.PI * 2;
    const y = 1.02 + yShift + v * 0.61;
    const [rx, rz] = torsoProfile(0.5 + v * 0.5);
    const texU = Math.min(0.98, Math.max(0.02, 0.5 + Math.sin(ang) * 0.36));
    const texV = Math.min(0.98, Math.max(0.02, 0.64 - v * 0.56));
    return surcoat.addVertex(
      v3(Math.sin(ang) * rx * 1.04, y, Math.cos(ang) * rz * 1.06),
      vNorm(v3(Math.sin(ang), 0.08, Math.cos(ang))),
      texU,
      texV,
    );
  });
  const skirtRows = 8;
  const skirtCols = 16;
  surcoat.addGrid(skirtCols + 1, skirtRows + 1, true, (c, r) => {
    const v = r / skirtRows;
    const frac = c / skirtCols;
    const splitHalf = (1 - v) * 0.28;
    const ang = splitHalf + frac * (Math.PI * 2 - splitHalf * 2);
    const y = seated ? 0.26 + v * (1.04 + yShift - 0.26) : 0.52 + v * 0.52;
    const flare = 1 + (1 - v) * 0.3;
    const lapFwd = seated && Math.cos(ang) > 0 ? (1 - v) * 0.18 * Math.cos(ang) : 0;
    return surcoat.addVertex(
      v3(Math.sin(ang) * 0.205 * flare, y, Math.cos(ang) * 0.145 * flare + lapFwd),
      vNorm(v3(Math.sin(ang), -0.05, Math.cos(ang))),
      frac,
      0.98 - v * 0.32,
    );
  });
  const beltPts: Vec3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    beltPts.push(v3(Math.sin(a) * 0.21, 1.03 + yShift, Math.cos(a) * 0.155));
  }
  gear.addAtlasTube(beltPts, beltPts.map(() => 0.03), 6, 0.08, 0.42, 0.08, 0.42, false);
  gold.addBox(v3(0, 1.03 + yShift, 0.168), v3(0.042, 0.036, 0.016));

  // Arms
  if (seated) {
    const armCfg: Array<[Vec3, Vec3, Vec3, Vec3]> = [
      [v3(0.245, 0.98, -0.01), v3(0.345, 0.78, 0.22), v3(0.405, 0.842, 0.42), v3(0.427, 0.858, 0.488)],
      [v3(-0.245, 0.98, -0.01), v3(-0.22, 0.78, 0.24), v3(-0.07, 0.858, 0.47), v3(-0.01, 0.879, 0.542)],
    ];
    for (const [sh, el, wr, gr] of armCfg) {
      chainmail.addTube([sh, el, vAdd(wr, v3(0, -0.01, -0.07))], [0.072, 0.062, 0.052], 7);
      silver.addTube([vAdd(el, v3(0, 0.01, 0.05)), wr], [0.058, 0.044], 7);
      skinHair.addAtlasTube([wr, gr], [0.036, 0.038], 6, 0.56, 0.94, 0.06, 0.4);
    }
  } else {
    for (const side of [-1, 1]) {
      const sh = v3(side * 0.245, 1.52, -0.01);
      const el = v3(side * 0.285, 1.26, 0.22);
      const wr = v3(side * 0.252, 1.318, 0.465);
      const gr = v3(side * 0.243, 1.333, 0.54);
      chainmail.addTube([sh, el, vAdd(wr, v3(0, -0.01, -0.08))], [0.072, 0.062, 0.052], 7);
      silver.addTube([vAdd(el, v3(0, 0.01, 0.06)), wr], [0.058, 0.045], 7);
      skinHair.addAtlasTube([wr, gr], [0.036, 0.038], 6, 0.56, 0.94, 0.06, 0.4);
    }
  }

  // Head, hair & brow Silmaril
  skinHair.addAtlasTube(
    [v3(0, 1.56 + yShift, -0.01), v3(0, 1.72 + yShift, 0), v3(0, 1.8 + yShift, 0.01)],
    [0.076, 0.064, 0.062],
    8,
    0.56, 0.94, 0.06, 0.4,
  );
  const hRows = 10;
  const hCols = 14;
  skinHair.addGrid(hCols + 1, hRows + 1, true, (c, r) => {
    const phi = (r / hRows) * Math.PI;
    const theta = (c / hCols) * Math.PI * 2 - Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    let rx = 0.092 * sinP;
    const ry = 0.162 * cosP;
    let rz = 0.112 * sinP;
    if (phi > Math.PI * 0.58) {
      const jawT = (phi - Math.PI * 0.58) / (Math.PI * 0.42);
      rx *= 1 - 0.36 * jawT;
      if (cosT > 0) rz *= 1 - 0.18 * jawT;
    }
    return skinHair.addVertex(
      v3(rx * sinT, 1.92 + yShift + ry, rz * cosT + 0.01),
      vNorm(v3(sinP * sinT, cosP, sinP * cosT)),
      0.74,
      0.24,
    );
  });
  hair.addGrid(17, 9, true, (c, r) => {
    const v = r / 8;
    const theta = (c / 16) * Math.PI * 2 - Math.PI;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const phiMax =
      cosT > 0.25 ? Math.PI * (0.42 - (cosT - 0.25) * 0.11) : cosT > -0.25 ? Math.PI * (0.42 + (0.25 - cosT) * 0.34) : Math.PI * 0.62;
    const phi = v * phiMax;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    return hair.addVertex(
      v3(0.097 * sinP * sinT, 1.922 + yShift + 0.168 * cosP, 0.116 * sinP * cosT + 0.009),
      vNorm(v3(sinP * sinT, cosP, sinP * cosT)),
      (c / 16) * 1.6,
      v * 0.32,
    );
  });
  hair.addGrid(15, 11, true, (c, r) => {
    const v = r / 10;
    const frac = c / 14;
    const ang = (0.58 + frac * 0.84) * Math.PI;
    const y = 2.02 + yShift - v * 0.64;
    const spread = 0.088 + (0.173 - 0.088) * Math.max(0, Math.sin(v * Math.PI * 0.58));
    const aftCurve = v > 0.12 ? Math.pow((v - 0.12) / 0.88, 1.1) * 0.235 : 0;
    const windW = Math.pow(Math.min(1, Math.max(0, (v - 0.12) / 0.88)), 1.25) * 0.85;
    return hair.addVertex(
      v3(Math.sin(ang) * spread, y, Math.cos(ang) * 0.118 - 0.042 - aftCurve),
      vNorm(v3(Math.sin(ang) * 0.35, 0.15, -0.92)),
      frac * 1.5,
      0.12 + v * 0.86,
      windW,
    );
  });
  const sPos = v3(0, 1.97 + yShift, 0.132);
  silver.addBox(vAdd(sPos, v3(0, 0, -0.006)), v3(0.022, 0.022, 0.008));
  const sTop = silmaril.addVertex(vAdd(sPos, v3(0, 0.028, 0)), v3(0, 1, 0), 0.5, 0.1);
  const sBot = silmaril.addVertex(vAdd(sPos, v3(0, -0.028, 0)), v3(0, -1, 0), 0.5, 0.9);
  const sEq = [
    vAdd(sPos, v3(-0.02, 0, 0.006)),
    vAdd(sPos, v3(0, 0, 0.024)),
    vAdd(sPos, v3(0.02, 0, 0.006)),
    vAdd(sPos, v3(0, 0, -0.01)),
  ].map((p, idx) => silmaril.addVertex(p, vNorm(vSub(p, sPos)), idx / 4, 0.5));
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    silmaril.addTriangle(sTop, sEq[i], sEq[n]);
    silmaril.addTriangle(sBot, sEq[n], sEq[i]);
  }

  // Flowing Cloak & Emerald brooch
  const broochPos = v3(0.165, 1.545 + yShift, 0.145);
  silver.addBox(vAdd(broochPos, v3(0, 0, -0.006)), v3(0.036, 0.044, 0.01), -0.25);
  emerald.addBox(vAdd(broochPos, v3(0, 0, 0.004)), v3(0.024, 0.032, 0.01), -0.25);
  cloak.addGrid(15, 13, false, (c, r) => {
    const u = c / 14;
    const v = r / 12;
    const spanX = (u - 0.45) * 2;
    const shoulderW = 0.27 + (1 - v) * 0.02;
    const halfW = shoulderW + (0.56 - shoulderW) * Math.pow(Math.max(0, v), 0.85);
    const y = seated ? 1.6 + yShift - v * (1.6 + yShift - 0.1) : 1.6 - v * 1.53;
    const foldRipple = Math.sin(u * Math.PI * 7) * 0.032 * v;
    const backSweep = seated
      ? -0.16 - Math.pow(Math.max(0, v), 1.1) * 0.42 + foldRipple
      : -0.16 - Math.pow(Math.max(0, v), 1.22) * 0.34 + foldRipple;
    const clothW = Math.pow(Math.min(1, Math.max(0, (v - 0.06) / 0.94)), 1.35);
    return cloak.addVertex(v3(spanX * halfW, y, backSweep), vNorm(v3(spanX * 0.25, 0.12, -1)), u, v, clothW);
  });

  // Sword & Bow
  const scTop = v3(0.24, 1.0 + yShift, 0.08);
  const scTip = seated ? v3(0.38, 0.24, -0.44) : v3(0.38, 0.3, -0.24);
  gear.addAtlasTube([scTop, scTip], [0.032, 0.016], 6, 0.56, 0.94, 0.06, 0.44);
  const bowPts: Vec3[] = [];
  for (let i = 0; i <= 10; i++) {
    const s = (i / 10) * 2 - 1;
    bowPts.push(v3(s * 0.4 + 0.06, Math.max(0.14, 1.56 + s * 0.66 + yShift), -0.255 - 0.1 * Math.pow(Math.sin(s * Math.PI * 0.5), 2) + 0.05 * (1 - s * s)));
  }
  gear.addAtlasTube(bowPts, bowPts.map((_, i) => {
    const s = (i / 10) * 2 - 1;
    return 0.024 * (1 - 0.58 * s * s) + 0.007;
  }), 6, 0.04, 0.22, 0.56, 0.94);
  fletching.addBox(v3(-0.22, 1.7 + yShift, -0.22), v3(0.03, 0.06, 0.015));

  const raw = [
    skinHair.build(true),
    hair.build(false),
    chainmail.build(true),
    surcoat.build(true),
    cloak.build(true),
    gear.build(true),
    silver.build(true),
    gold.build(true),
    emerald.build(false),
    silmaril.build(false),
    fletching.build(true),
  ].filter((m) => m.vertices.length > 0 && m.indices.length > 0);

  return raw.map((sub) => {
    const verts = new Float32Array(sub.vertices);
    const vCount = verts.length / FLOATS_PER_VERTEX;
    for (let v = 0; v < vCount; v++) {
      const base = v * FLOATS_PER_VERTEX;
      verts[base] = verts[base] * scale + origin.x;
      verts[base + 1] = verts[base + 1] * scale + origin.y;
      verts[base + 2] = verts[base + 2] * scale + origin.z;
      verts[base + 11] = verts[base + 11] * scale * 0.85;
    }
    return { ...sub, vertices: verts };
  });
}

export function buildVingilotLarge(): VingilotModel {
  const hullStation = (t: number): [number, number, number, number, number] => {
    const z = -2.55 + t * 5.25;
    const beamEnv = Math.pow(Math.max(0, Math.sin(Math.pow(t, 0.82) * Math.PI)), 0.78);
    const halfBeam = Math.max(0.03, 0.045 + 0.74 * beamEnv);
    const keelRocker =
      t > 0.78 ? 0.42 * Math.pow((t - 0.78) / 0.22, 2) : t < 0.18 ? 0.38 * Math.pow((0.18 - t) / 0.18, 2) : 0;
    const keelY = -0.34 + keelRocker;
    const bowRise = Math.pow(Math.max(0, t - 0.48), 2) * 1.45;
    const sternRise = Math.pow(Math.max(0, 0.45 - t), 2) * 2.15;
    const sheerY = 0.44 + bowRise + sternRise;
    const deckY =
      t < 0.26
        ? 0.38 + (0.26 - t) * 0.5
        : t > 0.8
          ? 0.38 + (t - 0.8) * 0.75
          : 0.35 + 0.04 * Math.cos((t - 0.54) * Math.PI);
    return [z, halfBeam, keelY, sheerY, deckY];
  };

  const woodHull = new MeshBuilder('v_hull', MaterialType.NIMBRETHIL_WOOD);
  const deckMesh = new MeshBuilder('v_deck', MaterialType.DECK_PLANKS);
  const goldMesh = new MeshBuilder('v_gold', MaterialType.GILDED_TRIM);
  const silverMesh = new MeshBuilder('v_silver', MaterialType.SILVER_MITHRIL);
  const lanternGlowMesh = new MeshBuilder('v_lanterns', MaterialType.LANTERN_GLOW);
  const mastsWood = new MeshBuilder('v_masts', MaterialType.NIMBRETHIL_WOOD);
  const trimGilded = new MeshBuilder('v_mast_gold', MaterialType.GILDED_TRIM);
  const crestSails = new MeshBuilder('v_crest_sails', MaterialType.ELVEN_SAIL, true);
  const plainSails = new MeshBuilder('v_plain_sails', MaterialType.ELVEN_SAIL_PLAIN, true);
  const rigging = new MeshBuilder('v_rigging', MaterialType.RIGGING_ROPE);
  const silmaril = new MeshBuilder('v_silmaril', MaterialType.SILMARIL_GEM);

  // Hull shell
  const stations = 34;
  const profileSteps = 11;
  for (const side of [-1, 1]) {
    woodHull.addGrid(stations, profileSteps, side < 0, (c, r) => {
      const t = c / (stations - 1);
      const [z, halfBeam, keelY, sheerY, deckY] = hullStation(t);
      let p: Vec3;
      let vCoord: number;
      if (r <= 8) {
        const s = r / 8;
        const flare = Math.pow(Math.max(0, Math.sin(s * Math.PI * 0.56)), 0.75);
        const tumblehome = s > 0.72 ? (s - 0.72) * 0.14 : 0;
        const clinkerRidge = Math.sin(s * Math.PI * 8) * 0.011 * Math.sin(t * Math.PI);
        const x = side * Math.max(0.012, halfBeam * (flare - tumblehome) + clinkerRidge);
        const y = keelY + (sheerY - keelY) * Math.pow(Math.max(0, s), 1.12);
        p = v3(x, y, z);
        vCoord = s * 1.4;
      } else if (r === 9) {
        p = v3(side * (halfBeam * 0.96 + 0.025), sheerY + 0.03, z);
        vCoord = 1.52;
      } else {
        p = v3(side * (halfBeam * 0.9), deckY - 0.02, z);
        vCoord = 1.7;
      }
      return woodHull.addVertex(p, vNorm(v3(side, 0.15, 0)), t * 4.5, vCoord);
    });
  }

  // Keel & Swan Prow
  const keelPts: Vec3[] = [];
  const keelR: number[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const [z, , keelY] = hullStation(t);
    keelPts.push(v3(0, keelY - 0.03, z));
    keelR.push(0.055 + 0.015 * Math.sin(t * Math.PI));
  }
  for (let i = 1; i <= 16; i++) {
    const s = i / 16;
    const y = 0.4 + s * 1.52;
    const z = 2.7 + Math.sin(s * Math.PI * 0.85) * 0.62 + s * s * 0.18;
    keelPts.push(v3(0, y, z));
    keelR.push(0.095 * (1 - 0.42 * s) + 0.025 * Math.sin(s * Math.PI * 2));
  }
  woodHull.addTube(keelPts, keelR, 10, 1, 0.8);
  const headBase = keelPts[keelPts.length - 1];
  woodHull.addTube(
    [
      headBase,
      vAdd(headBase, v3(0, 0.09, 0.1)),
      vAdd(headBase, v3(0, 0.06, 0.24)),
      vAdd(headBase, v3(0, -0.02, 0.36)),
      vAdd(headBase, v3(0, -0.09, 0.45)),
    ],
    [0.072, 0.082, 0.058, 0.03, 0.01],
    10,
    1,
    1.5,
  );
  const collarCenter = keelPts[keelPts.length - 11];
  silverMesh.addTube([vAdd(collarCenter, v3(0, -0.04, -0.01)), vAdd(collarCenter, v3(0, 0.04, 0.01))], [0.105, 0.105], 12);
  goldMesh.addTube(
    [vAdd(headBase, v3(0, 0.06, -0.04)), vAdd(headBase, v3(0, 0.18, 0.03)), vAdd(headBase, v3(0, 0.13, 0.18))],
    [0.024, 0.032, 0.01],
    8,
  );
  for (const side of [-1, 1]) {
    const sPts: Vec3[] = [];
    for (let i = 0; i <= 26; i++) {
      const [z, halfBeam, , sheerY] = hullStation(i / 26);
      sPts.push(v3(side * (halfBeam * 0.98 + 0.028), sheerY + 0.015, z));
    }
    silverMesh.addTube(sPts, sPts.map(() => 0.026), 7, 1, 1.2);
  }

  // Swan Wings
  for (const side of [-1, 1]) {
    const armPts: Vec3[] = [];
    const armR: number[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const z = 2.12 - u * 2.02;
      const tH = Math.min(0.96, Math.max(0.05, (z + 2.55) / 5.25));
      const [, halfBeam, , sheerY] = hullStation(tH);
      armPts.push(
        v3(
          side * (halfBeam * 0.92 + 0.05 + Math.max(0, Math.sin(u * Math.PI * 0.72)) * 0.18),
          sheerY - 0.05 + Math.pow(u, 1.4) * 0.52 + Math.sin(u * Math.PI * 0.5) * 0.11,
          z,
        ),
      );
      armR.push(0.068 * (1 - 0.62 * u) + 0.017);
    }
    woodHull.addTube(armPts, armR, 9, 1, 1.4);
    const primCount = 8;
    for (let i = 0; i < primCount; i++) {
      const frac = i / (primCount - 1);
      const rootZ = 1.25 - frac * 1.15;
      const tR = Math.min(0.92, Math.max(0.08, (rootZ + 2.55) / 5.25));
      const [, beamR, , sheerR] = hullStation(tR);
      const flareOut = 0.11 + (1 - frac) * 0.18;
      const shingleX = (primCount - 1 - i) * 0.008;
      const p0 = v3(side * (beamR * 0.94 + flareOut * 0.45 + shingleX), sheerR + 0.05 + (1 - frac) * 0.24, rootZ + 0.16);
      const tipY = 1.32 - frac * 0.6;
      const tipZ = rootZ - (1.26 - frac * 0.42);
      const tipX = side * (beamR * 0.94 + flareOut + 0.16 - frac * 0.06 + shingleX);
      addCarvedFeatherBlade(
        woodHull,
        p0,
        v3((p0.x + tipX) * 0.5 + side * 0.05, p0.y + (tipY - p0.y) * 0.34, p0.z + (tipZ - p0.z) * 0.52),
        v3(tipX - side * 0.015, p0.y + (tipY - p0.y) * 0.78, tipZ + 0.08),
        v3(tipX, tipY, tipZ),
        vNorm(v3(side, 0.2, 0.14)),
        0.088 - frac * 0.014,
        0.019,
        8,
        8,
      );
    }
    const secCount = 7;
    for (let i = 0; i < secCount; i++) {
      const frac = i / (secCount - 1);
      const rootZ = 1.62 - frac * 1.12;
      const tR = Math.min(0.92, Math.max(0.1, (rootZ + 2.55) / 5.25));
      const [, beamR, , sheerR] = hullStation(tR);
      const shingleX = 0.044 + (secCount - 1 - i) * 0.006;
      const p0 = v3(side * (beamR * 0.93 + 0.05 + shingleX), sheerR - 0.02 + (1 - frac) * 0.12, rootZ + 0.12);
      const tipY = sheerR + 0.16 + (1 - frac) * 0.34;
      const tipZ = rootZ - (0.76 - frac * 0.22);
      const tipX = side * (beamR * 0.94 + 0.17 + (1 - frac) * 0.07 + shingleX);
      addCarvedFeatherBlade(
        woodHull,
        p0,
        v3((p0.x + tipX) * 0.5 + side * 0.03, p0.y + (tipY - p0.y) * 0.38, p0.z + (tipZ - p0.z) * 0.5),
        v3(tipX, p0.y + (tipY - p0.y) * 0.78, tipZ + 0.06),
        v3(tipX, tipY, tipZ),
        vNorm(v3(side, 0.22, 0.12)),
        0.08,
        0.018,
        7,
        8,
      );
    }
  }

  // Stern tail & Lanterns
  const postPts: Vec3[] = [];
  const postR: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    postPts.push(v3(0, 0.52 + s * 1.38, -2.26 - Math.max(0, Math.sin(s * Math.PI * 0.82)) * 0.62 + s * s * 0.06));
    postR.push(0.11 * (1 - 0.68 * s) + 0.022 * Math.sin(s * Math.PI));
  }
  woodHull.addTube(postPts, postR, 10, 1, 1.2);
  const tailCfg = [
    [0, 1.44, -2.76, 0, 1.98, -2.92, 0.078],
    [-0.022, 1.38, -2.73, -0.055, 1.86, -2.98, 0.068],
    [0.022, 1.38, -2.73, 0.055, 1.86, -2.98, 0.068],
    [-0.036, 1.3, -2.69, -0.082, 1.7, -3.02, 0.06],
    [0.036, 1.3, -2.69, 0.082, 1.7, -3.02, 0.06],
  ];
  tailCfg.forEach((cfg, idx) => {
    const p0 = v3(cfg[0], cfg[1], cfg[2]);
    const p3 = v3(cfg[3], cfg[4], cfg[5]);
    addCarvedFeatherBlade(
      woodHull,
      p0,
      v3(p0.x + (p3.x - p0.x) * 0.35, p0.y + (p3.y - p0.y) * 0.42, p0.z - 0.1),
      v3(p3.x, p0.y + (p3.y - p0.y) * 0.8, p3.z - 0.03),
      p3,
      vNorm(v3(cfg[3] * 1.5, 0.3, -1)),
      cfg[6],
      0.022 - idx * 0.0015,
      8,
      8,
    );
  });
  const sternHook = v3(0, 1.54, -2.52);
  silverMesh.addTube([v3(0, 0.78, -2.32), v3(0, 1.26, -2.44), sternHook], [0.022, 0.018, 0.014], 7);
  addSilverLantern(silverMesh, lanternGlowMesh, vAdd(sternHook, v3(0, -0.06, 0)), 1.15);
  for (const side of [-1, 1]) {
    for (const t of [0.16, 0.52, 0.82]) {
      const [z, halfBeam, , sheerY] = hullStation(t);
      const postBase = v3(side * (halfBeam * 0.94), sheerY + 0.01, z);
      const postTop = vAdd(postBase, v3(side * 0.05, 0.22, 0));
      silverMesh.addTube([postBase, postTop], [0.015, 0.012], 6);
      addSilverLantern(silverMesh, lanternGlowMesh, vAdd(postTop, v3(0, -0.04, 0)), 0.88);
    }
  }

  // Deck, Binnacle, Wheel, Rudder
  deckMesh.addGrid(9, 28, true, (c, r) => {
    const t = r / 27;
    const u = (c / 8) * 2 - 1;
    const [z, halfBeam, , , deckY] = hullStation(t);
    const x = u * halfBeam * 0.9;
    return deckMesh.addVertex(v3(x, deckY + (1 - u * u) * 0.045, z), v3(0, 1, 0), (x + 0.8) * 1.8, z * 1.4);
  });
  woodHull.addBox(v3(0, 0.42, -0.45), v3(0.32, 0.08, 0.42));
  silverMesh.addBox(v3(0, 0.505, -0.45), v3(0.3, 0.018, 0.4));
  woodHull.addTube([v3(0, 0.62, -1.6), v3(0, 1.02, -1.6), v3(0, 1.31, -1.6)], [0.095, 0.062, 0.072], 8);
  const wheelC = v3(0, 1.24, -1.69);
  const wheelPts: Vec3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    wheelPts.push(v3(Math.cos(a) * 0.165, wheelC.y + Math.sin(a) * 0.165, wheelC.z));
  }
  goldMesh.addTube(wheelPts, wheelPts.map(() => 0.016), 7, 1, 1, false);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    goldMesh.addTube(
      [v3(dx * 0.165, wheelC.y + dy * 0.165, wheelC.z), v3(dx * 0.217, wheelC.y + dy * 0.217, wheelC.z)],
      [0.011, 0.013],
      5,
    );
  }
  // Stern Rudder
  goldMesh.addTube([v3(0.38, 0.85, -2.02), v3(0.46, 0.25, -2.32), v3(0.49, -0.34, -2.62)], [0.032, 0.04, 0.056], 8);
  goldMesh.addBox(v3(0.48, -0.1, -2.48), v3(0.018, 0.24, 0.11), 0.25);

  // 7 pairs of Pure-Gold Oars
  const oars: OarPart[] = [];
  const oarCount = 7;
  for (const side of [-1, 1]) {
    for (let i = 0; i < oarCount; i++) {
      const t = 0.34 + (i / (oarCount - 1)) * 0.38;
      const [z, halfBeam, , sheerY] = hullStation(t);
      const pivot = v3(side * (halfBeam * 0.94), sheerY - 0.09, z);
      silverMesh.addBox(pivot, v3(0.028, 0.028, 0.028));
      const ob = new MeshBuilder(`v_oar_${side}_${i}`, MaterialType.GILDED_TRIM);
      const inboard = v3(-side * 0.25, 0.08, 0);
      const collar = v3(0, 0, 0);
      const bladeStart = v3(side * 0.88, -0.3, 0);
      const tip = v3(side * 1.34, -0.46, 0);
      ob.addTube([inboard, collar, bladeStart], [0.017, 0.021, 0.016], 7);
      const dir = vNorm(vSub(tip, bladeStart));
      ob.addBox(
        vMul(vAdd(bladeStart, tip), 0.5),
        v3(0.056, 0.009, vLen(vSub(tip, bladeStart)) * 0.52),
        Math.atan2(dir.x, dir.z),
      );
      oars.push({
        subMesh: ob.build(true),
        pivot,
        side,
        index: i,
        stowOffset: v3(-side * 0.14, 0.1, 0.08),
        stowYawRad: -side * 1.48,
        stowRollRad: 0.36,
        basePitchDownRad: 0.33,
        isMini: false,
      });
    }
  }

  // Masts, Yards, Sails, Rigging & Silmaril
  const addYard = (y: number, z: number, halfSpan: number, maxR: number) => {
    mastsWood.addTube(
      [
        v3(-halfSpan, y - 0.04, z - 0.05),
        v3(-halfSpan * 0.5, y, z),
        v3(0, y + 0.015, z + 0.015),
        v3(halfSpan * 0.5, y, z),
        v3(halfSpan, y - 0.04, z - 0.05),
      ],
      [maxR * 0.42, maxR * 0.82, maxR, maxR * 0.82, maxR * 0.42],
      7,
    );
    trimGilded.addBox(v3(-halfSpan, y - 0.04, z - 0.05), v3(0.035, maxR * 0.55, maxR * 0.55));
    trimGilded.addBox(v3(halfSpan, y - 0.04, z - 0.05), v3(0.035, maxR * 0.55, maxR * 0.55));
  };

  mastsWood.addTube([v3(0, 0.34, 0.15), v3(0, 3.12, 0.15), v3(0, 4.84, 0.15)], [0.088, 0.064, 0.032], 10);
  mastsWood.addTube([v3(0, 3.24, 0.15), v3(0, 3.42, 0.15)], [0.11, 0.25], 10);
  trimGilded.addTube([v3(0, 3.4, 0.15), v3(0, 3.49, 0.15)], [0.255, 0.265], 10);
  addYard(3.06, 0.22, 1.62, 0.052);
  addYard(4.32, 0.21, 1.06, 0.036);

  mastsWood.addTube([v3(0, 0.42, 1.45), v3(0, 2.54, 1.45), v3(0, 3.88, 1.45)], [0.072, 0.05, 0.026], 9);
  addYard(2.52, 1.51, 1.18, 0.042);
  addYard(3.54, 1.5, 0.78, 0.03);

  mastsWood.addTube([v3(0, 0.62, -1.38), v3(0, 3.6, -1.38)], [0.056, 0.024], 9);
  mastsWood.addTube([v3(0, 2.08, -0.82), v3(0, 2.74, -1.44), v3(0, 3.46, -2.24)], [0.02, 0.036, 0.018], 7);
  mastsWood.addTube([v3(0, 0.56, 2.15), v3(0, 0.85, 3.15), v3(0, 1.18, 4.1)], [0.062, 0.046, 0.022], 9);

  addSquareSail(crestSails, 3.03, 1.46, 0.25, 1.48, 1.34, 0.54, 24, 20);
  addSquareSail(plainSails, 4.29, 3.18, 0.24, 0.96, 1.24, 0.4, 18, 15);
  addSquareSail(crestSails, 2.49, 1.38, 1.54, 1.06, 0.94, 0.42, 18, 15);
  addSquareSail(plainSails, 3.51, 2.64, 1.53, 0.68, 0.92, 0.3, 16, 12);
  addTriangularSail(plainSails, v3(0, 3.7, 1.48), v3(0, 1.18, 3.92), v3(0, 1.36, 1.62), 0.28, 14, 16);
  addTriangularSail(plainSails, v3(0, 3.42, -2.2), v3(0, 2.06, -0.85), v3(0, 1.98, -2.24), 0.24, 14, 16);
  addPennant(plainSails, v3(0, 4.78, 0.14), 0.95, 0.16);

  const rope = (a: Vec3, b: Vec3, r = 0.008) => rigging.addTube([a, b], [r, r], 5, 1, 1, false);
  rope(v3(0, 4.74, 0.15), v3(0, 3.82, 1.45), 0.011);
  rope(v3(0, 3.82, 1.45), v3(0, 1.18, 4.02), 0.011);
  rope(v3(0, 3.4, 1.45), v3(0, 1.0, 3.55), 0.009);
  rope(v3(0, 4.74, 0.15), v3(0, 3.54, -1.38), 0.01);
  rope(v3(0, 3.54, -1.38), v3(0, 1.38, -2.78), 0.009);
  for (const side of [-1, 1]) {
    const mainTop = v3(side * 0.1, 3.38, 0.15);
    const mAnchors = [v3(side * 0.68, 0.44, 0.35), v3(side * 0.7, 0.44, 0.15), v3(side * 0.66, 0.45, -0.25)];
    for (const a of mAnchors) rope(mainTop, a, 0.0085);
    const foreTop = v3(side * 0.08, 3.0, 1.45);
    rope(foreTop, v3(side * 0.48, 0.56, 1.6), 0.0075);
    rope(foreTop, v3(side * 0.56, 0.49, 1.2), 0.0075);
    rope(v3(0, 4.68, 0.15), v3(side * 1.56, 3.03, 0.18), 0.006);
  }
  const hang = (anchor: Vec3, drop: number, scale: number) => {
    const center = vAdd(anchor, v3(0, -drop, 0));
    rope(anchor, vAdd(center, v3(0, 0.09 * scale, 0)), 0.005);
    addSilverLantern(silverMesh, lanternGlowMesh, center, scale);
  };
  hang(v3(-1.54, 3.02, 0.18), 0.22, 0.92);
  hang(v3(1.54, 3.02, 0.18), 0.22, 0.92);
  hang(v3(-1.12, 2.48, 1.48), 0.18, 0.85);
  hang(v3(1.12, 2.48, 1.48), 0.18, 0.85);
  hang(v3(0, 3.28, 0.34), 0.16, 0.95);
  hang(v3(0, 1.15, 4.02), 0.2, 0.95);

  const silmarilPos: [number, number, number] = [0, 4.98, 0.15];
  const sc = v3(...silmarilPos);
  const topV = silmaril.addVertex(vAdd(sc, v3(0, 0.15, 0)), v3(0, 1, 0), 0.5, 0);
  const botV = silmaril.addVertex(vAdd(sc, v3(0, -0.15, 0)), v3(0, -1, 0), 0.5, 1);
  const eqV: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? 1 : 0.72;
    const n = vNorm(v3(Math.cos(a), 0, Math.sin(a)));
    eqV.push(silmaril.addVertex(vAdd(sc, v3(n.x * 0.11 * rad, 0, n.z * 0.11 * rad)), n, i / 8, 0.5));
  }
  for (let i = 0; i < 8; i++) {
    const nx = (i + 1) % 8;
    silmaril.addTriangle(topV, eqV[nx], eqV[i]);
    silmaril.addTriangle(botV, eqV[i], eqV[nx]);
  }
  const haloPts: Vec3[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    haloPts.push(vAdd(sc, v3(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0)));
  }
  trimGilded.addTube(haloPts, haloPts.map(() => 0.012), 5, 1, 1, false);
  const pGem = v3(0, 1.38, 3.16);
  const pTop = silmaril.addVertex(vAdd(pGem, v3(0, 0.06, 0)), v3(0, 1, 0), 0.5, 0);
  const pBot = silmaril.addVertex(vAdd(pGem, v3(0, -0.06, 0)), v3(0, -1, 0), 0.5, 1);
  const pEq = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const n = v3(Math.cos(a), 0, Math.sin(a));
    return silmaril.addVertex(vAdd(pGem, vMul(n, 0.05)), n, i / 6, 0.5);
  });
  for (let i = 0; i < 6; i++) {
    const nx = (i + 1) % 6;
    silmaril.addTriangle(pTop, pEq[nx], pEq[i]);
    silmaril.addTriangle(pBot, pEq[i], pEq[nx]);
  }

  const helmsman = buildEarendilHelmsman(false, v3(0, 0.695, -1.96), 0.5);

  return {
    subMeshes: [
      woodHull.build(true),
      deckMesh.build(false),
      goldMesh.build(true),
      silverMesh.build(true),
      lanternGlowMesh.build(false),
      mastsWood.build(false),
      trimGilded.build(true),
      crestSails.build(true),
      plainSails.build(true),
      rigging.build(false),
      silmaril.build(false),
      ...helmsman,
    ],
    oars,
    silmarilPos,
  };
}

export function buildVingilotMini(): VingilotModel {
  const hullStation = (t: number): [number, number, number, number, number] => {
    const z = -1.85 + t * 3.8;
    const beamEnv = Math.pow(Math.max(0, Math.sin(Math.pow(t, 0.8) * Math.PI)), 0.76);
    const halfBeam = Math.max(0.03, 0.042 + 0.6 * beamEnv);
    const keelRocker =
      t > 0.78 ? 0.34 * Math.pow((t - 0.78) / 0.22, 2) : t < 0.2 ? 0.32 * Math.pow((0.2 - t) / 0.2, 2) : 0;
    const keelY = -0.3 + keelRocker;
    const bowRise = Math.pow(Math.max(0, t - 0.48), 2) * 1.25;
    const sternRise = Math.pow(Math.max(0, 0.45 - t), 2) * 1.85;
    const sheerY = 0.38 + bowRise + sternRise;
    const deckY =
      t < 0.28
        ? 0.32 + (0.28 - t) * 0.4
        : t > 0.8
          ? 0.32 + (t - 0.8) * 0.65
          : 0.3 + 0.035 * Math.cos((t - 0.54) * Math.PI);
    return [z, halfBeam, keelY, sheerY, deckY];
  };

  const woodHull = new MeshBuilder('mini_hull', MaterialType.NIMBRETHIL_WOOD);
  const deckMesh = new MeshBuilder('mini_deck', MaterialType.DECK_PLANKS);
  const goldMesh = new MeshBuilder('mini_gold', MaterialType.GILDED_TRIM);
  const silverMesh = new MeshBuilder('mini_silver', MaterialType.SILVER_MITHRIL);
  const lanternGlowMesh = new MeshBuilder('mini_lanterns', MaterialType.LANTERN_GLOW);
  const singleSail = new MeshBuilder('mini_sail', MaterialType.ELVEN_SAIL, true);
  const pennantMesh = new MeshBuilder('mini_pennant', MaterialType.ELVEN_SAIL_PLAIN, true);
  const rigging = new MeshBuilder('mini_rigging', MaterialType.RIGGING_ROPE);
  const silmaril = new MeshBuilder('mini_silmaril', MaterialType.SILMARIL_GEM);

  for (const side of [-1, 1]) {
    woodHull.addGrid(28, 11, side < 0, (c, r) => {
      const t = c / 27;
      const [z, halfBeam, keelY, sheerY, deckY] = hullStation(t);
      let p: Vec3;
      let vCoord: number;
      if (r <= 8) {
        const s = r / 8;
        const flare = Math.pow(Math.max(0, Math.sin(s * Math.PI * 0.56)), 0.75);
        const tumblehome = s > 0.72 ? (s - 0.72) * 0.14 : 0;
        const clinkerRidge = Math.sin(s * Math.PI * 7) * 0.009 * Math.sin(t * Math.PI);
        p = v3(
          side * Math.max(0.012, halfBeam * (flare - tumblehome) + clinkerRidge),
          keelY + (sheerY - keelY) * Math.pow(Math.max(0, s), 1.1),
          z,
        );
        vCoord = s * 1.4;
      } else if (r === 9) {
        p = v3(side * (halfBeam * 0.96 + 0.022), sheerY + 0.024, z);
        vCoord = 1.52;
      } else {
        p = v3(side * (halfBeam * 0.9), deckY - 0.02, z);
        vCoord = 1.7;
      }
      return woodHull.addVertex(p, vNorm(v3(side, 0.15, 0)), t * 3.8, vCoord);
    });
  }

  // Keel & Swan Prow
  const keelPts: Vec3[] = [];
  const keelR: number[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const [z, , keelY] = hullStation(t);
    keelPts.push(v3(0, keelY - 0.025, z));
    keelR.push(0.048 + 0.012 * Math.sin(t * Math.PI));
  }
  for (let i = 1; i <= 14; i++) {
    const s = i / 14;
    keelPts.push(v3(0, 0.38 + s * 1.24, 1.95 + Math.sin(s * Math.PI * 0.85) * 0.48 + s * s * 0.14));
    keelR.push(0.082 * (1 - 0.42 * s) + 0.02 * Math.sin(s * Math.PI * 2));
  }
  woodHull.addTube(keelPts, keelR, 10, 1, 0.8);
  const headBase = keelPts[keelPts.length - 1];
  woodHull.addTube(
    [
      headBase,
      vAdd(headBase, v3(0, 0.075, 0.085)),
      vAdd(headBase, v3(0, 0.05, 0.2)),
      vAdd(headBase, v3(0, -0.018, 0.3)),
      vAdd(headBase, v3(0, -0.075, 0.375)),
    ],
    [0.062, 0.07, 0.05, 0.026, 0.009],
    10,
    1,
    1.5,
  );
  goldMesh.addTube(
    [vAdd(headBase, v3(0, 0.05, -0.03)), vAdd(headBase, v3(0, 0.15, 0.025)), vAdd(headBase, v3(0, 0.11, 0.15))],
    [0.02, 0.028, 0.009],
    7,
  );
  for (const side of [-1, 1]) {
    const sPts: Vec3[] = [];
    for (let i = 0; i <= 22; i++) {
      const [z, halfBeam, , sheerY] = hullStation(i / 22);
      sPts.push(v3(side * (halfBeam * 0.98 + 0.024), sheerY + 0.014, z));
    }
    silverMesh.addTube(sPts, sPts.map(() => 0.022), 7, 1, 1.2);
  }

  // Swan wings & stern tail
  for (const side of [-1, 1]) {
    const armPts: Vec3[] = [];
    const armR: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const z = 1.56 - u * 1.48;
      const tH = Math.min(0.96, Math.max(0.06, (z + 1.85) / 3.8));
      const [, halfBeam, , sheerY] = hullStation(tH);
      armPts.push(
        v3(
          side * (halfBeam * 0.92 + 0.045 + Math.max(0, Math.sin(u * Math.PI * 0.72)) * 0.14),
          sheerY - 0.04 + Math.pow(u, 1.4) * 0.42 + Math.sin(u * Math.PI * 0.5) * 0.09,
          z,
        ),
      );
      armR.push(0.056 * (1 - 0.6 * u) + 0.014);
    }
    woodHull.addTube(armPts, armR, 8, 1, 1.4);
    const primCount = 7;
    for (let i = 0; i < primCount; i++) {
      const frac = i / (primCount - 1);
      const rootZ = 0.92 - frac * 0.84;
      const tR = Math.min(0.92, Math.max(0.08, (rootZ + 1.85) / 3.8));
      const [, beamR, , sheerR] = hullStation(tR);
      const flareOut = 0.095 + (1 - frac) * 0.13;
      const shingleX = (primCount - 1 - i) * 0.007;
      const p0 = v3(side * (beamR * 0.94 + flareOut * 0.45 + shingleX), sheerR + 0.05 + (1 - frac) * 0.19, rootZ + 0.13);
      const tipY = 1.1 - frac * 0.5;
      const tipZ = rootZ - (0.96 - frac * 0.34);
      const tipX = side * (beamR * 0.94 + flareOut + 0.13 - frac * 0.05 + shingleX);
      addCarvedFeatherBlade(
        woodHull,
        p0,
        v3((p0.x + tipX) * 0.5 + side * 0.04, p0.y + (tipY - p0.y) * 0.34, p0.z + (tipZ - p0.z) * 0.52),
        v3(tipX - side * 0.012, p0.y + (tipY - p0.y) * 0.78, tipZ + 0.06),
        v3(tipX, tipY, tipZ),
        vNorm(v3(side, 0.2, 0.14)),
        0.072 - frac * 0.01,
        0.016,
        7,
        8,
      );
    }
  }

  const postPts: Vec3[] = [];
  const postR: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    postPts.push(v3(0, 0.48 + s * 1.15, -1.68 - Math.max(0, Math.sin(s * Math.PI * 0.82)) * 0.5 + s * s * 0.05));
    postR.push(0.092 * (1 - 0.68 * s) + 0.018 * Math.sin(s * Math.PI));
  }
  woodHull.addTube(postPts, postR, 10, 1, 1.2);
  const mTail = [
    [0, 1.25, -2.1, 0, 1.72, -2.24, 0.066],
    [-0.018, 1.2, -2.07, -0.048, 1.62, -2.28, 0.058],
    [0.018, 1.2, -2.07, 0.048, 1.62, -2.28, 0.058],
  ];
  mTail.forEach((cfg, idx) => {
    const p0 = v3(cfg[0], cfg[1], cfg[2]);
    const p3 = v3(cfg[3], cfg[4], cfg[5]);
    addCarvedFeatherBlade(
      woodHull,
      p0,
      v3(p0.x + (p3.x - p0.x) * 0.35, p0.y + (p3.y - p0.y) * 0.42, p0.z - 0.08),
      v3(p3.x, p0.y + (p3.y - p0.y) * 0.8, p3.z - 0.025),
      p3,
      vNorm(v3(cfg[3] * 1.5, 0.3, -1)),
      cfg[6],
      0.018 - idx * 0.0012,
      7,
      8,
    );
  });
  const sternHook = v3(0, 1.32, -1.86);
  silverMesh.addTube([v3(0, 0.68, -1.7), v3(0, 1.08, -1.79), sternHook], [0.019, 0.015, 0.012], 7);
  addSilverLantern(silverMesh, lanternGlowMesh, vAdd(sternHook, v3(0, -0.055, 0)), 1.0);
  for (const side of [-1, 1]) {
    for (const t of [0.22, 0.78]) {
      const [z, halfBeam, , sheerY] = hullStation(t);
      const postBase = v3(side * (halfBeam * 0.94), sheerY + 0.01, z);
      const postTop = vAdd(postBase, v3(side * 0.045, 0.2, 0));
      silverMesh.addTube([postBase, postTop], [0.014, 0.011], 6);
      addSilverLantern(silverMesh, lanternGlowMesh, vAdd(postTop, v3(0, -0.035, 0)), 0.82);
    }
  }

  // Deck, Benches & Steering Oar
  deckMesh.addGrid(9, 24, true, (c, r) => {
    const t = r / 23;
    const u = (c / 8) * 2 - 1;
    const [z, halfBeam, , , deckY] = hullStation(t);
    const x = u * halfBeam * 0.9;
    return deckMesh.addVertex(v3(x, deckY + (1 - u * u) * 0.032, z), v3(0, 1, 0), (x + 0.7) * 1.8, z * 1.4);
  });
  for (const bz of [-0.48, 0.58, 1.02]) {
    const t = Math.min(0.9, Math.max(0.1, (bz + 1.85) / 3.8));
    const [, halfBeam, , , deckY] = hullStation(t);
    woodHull.addBox(v3(0, deckY + 0.15, bz), v3(halfBeam * 0.84, 0.018, 0.095));
  }
  woodHull.addBox(v3(0, 0.694, -1.27), v3(0.38, 0.018, 0.115));
  goldMesh.addTube(
    [v3(0.265, 0.92, -1.03), v3(0.415, 0.61, -1.3), v3(0.49, 0.24, -1.62), v3(0.55, -0.18, -1.96)],
    [0.024, 0.03, 0.034, 0.044],
    8,
  );
  goldMesh.addBox(v3(0.525, -0.02, -1.82), v3(0.016, 0.24, 0.115), 0.28);
  woodHull.addTube([v3(0.265, 0.92, -1.03), v3(-0.04, 0.935, -0.99)], [0.022, 0.018], 7);

  // 1 Pair of Pure-Gold Oars
  const oars: OarPart[] = [];
  const [zRow, halfBeamRow, , sheerRow] = hullStation(0.52);
  for (const side of [-1, 1]) {
    const pivot = v3(side * (halfBeamRow * 0.94), sheerRow + 0.022, zRow);
    silverMesh.addBox(pivot, v3(0.02, 0.022, 0.026));
    silverMesh.addBox(v3(side * 0.33, 0.516, -0.48), v3(0.026, 0.02, 0.024));
    silverMesh.addBox(v3(side * 0.26, 0.516, 1.02), v3(0.026, 0.02, 0.024));
    const ob = new MeshBuilder(`mini_oar_${side}`, MaterialType.GILDED_TRIM);
    const inboard = v3(-side * 0.24, 0.06, 0);
    const bladeStart = v3(side * 0.78, -0.26, 0);
    const bladeTip = v3(side * 1.24, -0.42, 0);
    ob.addTube([inboard, v3(0, 0, 0), bladeStart], [0.015, 0.018, 0.014], 7);
    const dir = vNorm(vSub(bladeTip, bladeStart));
    ob.addBox(
      vMul(vAdd(bladeStart, bladeTip), 0.5),
      v3(0.052, 0.008, vLen(vSub(bladeTip, bladeStart)) * 0.52),
      Math.atan2(dir.x, dir.z),
    );
    oars.push({
      subMesh: ob.build(true),
      pivot,
      side,
      index: 0,
      stowOffset: v3(-side * 0.27, 0.11, -0.06),
      stowYawRad: side * 1.52,
      stowRollRad: 0.34,
      basePitchDownRad: 0.33,
      isMini: true,
    });
  }

  // Single Mast, Yard, Sail, Rigging & Silmaril
  woodHull.addTube([v3(0, 0.34, 0.15), v3(0, 2.45, 0.15), v3(0, 3.74, 0.15)], [0.072, 0.052, 0.026], 10);
  const yY = 2.66;
  const zY = 0.2;
  const hS = 1.38;
  const mR = 0.044;
  woodHull.addTube(
    [v3(-hS, yY - 0.035, zY - 0.04), v3(-hS * 0.5, yY, zY), v3(0, yY + 0.012, zY + 0.012), v3(hS * 0.5, yY, zY), v3(hS, yY - 0.035, zY - 0.04)],
    [mR * 0.42, mR * 0.82, mR, mR * 0.82, mR * 0.42],
    7,
  );
  goldMesh.addBox(v3(-hS, yY - 0.035, zY - 0.04), v3(0.03, mR * 0.55, mR * 0.55));
  goldMesh.addBox(v3(hS, yY - 0.035, zY - 0.04), v3(0.03, mR * 0.55, mR * 0.55));

  addSquareSail(singleSail, 2.63, 1.24, 0.22, 1.26, 1.16, 0.46, 24, 20);
  addPennant(pennantMesh, v3(0, 3.69, 0.14), 0.78, 0.13);

  const rope = (a: Vec3, b: Vec3, r = 0.007) => rigging.addTube([a, b], [r, r], 5, 1, 1, false);
  rope(v3(0, 3.64, 0.15), v3(0, 0.85, 2.2), 0.009);
  rope(v3(0, 3.64, 0.15), v3(0, 1.38, -2.06), 0.009);
  for (const side of [-1, 1]) {
    const top = v3(side * 0.08, 2.74, 0.15);
    rope(top, v3(side * 0.55, 0.42, 0.3), 0.0075);
    rope(top, v3(side * 0.55, 0.43, -0.02), 0.0075);
    rope(v3(0, 3.59, 0.15), v3(side * 1.32, 2.63, 0.16), 0.0055);
    const anchor = v3(side * 1.3, 2.62, 0.16);
    const cL = vAdd(anchor, v3(0, -0.18, 0));
    rope(anchor, vAdd(cL, v3(0, 0.07, 0)), 0.0045);
    addSilverLantern(silverMesh, lanternGlowMesh, cL, 0.82);
  }

  const silmarilPos: [number, number, number] = [0, 3.85, 0.15];
  const sc = v3(...silmarilPos);
  const topV = silmaril.addVertex(vAdd(sc, v3(0, 0.12, 0)), v3(0, 1, 0), 0.5, 0);
  const botV = silmaril.addVertex(vAdd(sc, v3(0, -0.12, 0)), v3(0, -1, 0), 0.5, 1);
  const eqV: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.09 : 0.065;
    const n = vNorm(v3(Math.cos(a), 0, Math.sin(a)));
    eqV.push(silmaril.addVertex(vAdd(sc, v3(n.x * rad, 0, n.z * rad)), n, i / 8, 0.5));
  }
  for (let i = 0; i < 8; i++) {
    const nx = (i + 1) % 8;
    silmaril.addTriangle(topV, eqV[nx], eqV[i]);
    silmaril.addTriangle(botV, eqV[i], eqV[nx]);
  }
  const ringPts: Vec3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ringPts.push(vAdd(sc, v3(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0)));
  }
  goldMesh.addTube(ringPts, ringPts.map(() => 0.01), 5, 1, 1, false);

  const helmsman = buildEarendilHelmsman(true, v3(0.04, 0.51, -1.26), 0.48);

  return {
    subMeshes: [
      woodHull.build(true),
      deckMesh.build(false),
      goldMesh.build(true),
      silverMesh.build(true),
      lanternGlowMesh.build(false),
      singleSail.build(true),
      pennantMesh.build(true),
      rigging.build(false),
      silmaril.build(false),
      ...helmsman,
    ],
    oars,
    silmarilPos,
  };
}
