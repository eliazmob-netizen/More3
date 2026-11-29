import { computeNormScale } from './atmosphere';
import { SHIP_QUALITY_SPECS, type FrameParams, type ShipId, type ShipQuality, type ShipState } from './types';
import {
  buildVingilotLarge,
  buildVingilotMini,
  MATERIAL_SPECS,
  MaterialType,
  STRIDE_BYTES,
  type OarPart,
  type SubMesh,
  type VingilotModel,
} from './vingilotMesh';
import { generateAllShipTextures } from './vingilotTextures';

const SHIP_VERTEX_SHADER = `
precision highp float;

attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUV;
attribute vec3 aTangent;
attribute float aClothWeight;

uniform mat4 uVP;
uniform mat4 uModel;
uniform float uTime;
uniform float uWindStrength;
uniform float uIsSail;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec2 vUV;

void main() {
    vec3 pos = aPos;
    vec3 norm = aNormal;
    if (uIsSail > 0.5 && aClothWeight > 0.001) {
        float w = aClothWeight * (0.18 + 0.82 * uWindStrength);
        float wave1 = sin(pos.x * 2.6 + pos.y * 1.4 - uTime * 3.1);
        float wave2 = cos(pos.y * 3.1 - pos.z * 2.0 + uTime * 2.2);
        float wave3 = sin(pos.x * 5.8 - pos.y * 4.4 - uTime * 4.2);
        float flutter = (wave1 * 0.55 + wave2 * 0.30 + wave3 * 0.15) * 0.075 * w;
        float swell = 0.075 * w * (0.5 + 0.5 * sin(uTime * 1.15));
        pos += norm * (flutter + swell);
        norm = normalize(norm + vec3((wave1 + wave3 * 0.5) * 0.11 * w, wave2 * 0.07 * w, 0.0));
    }
    vec4 worldPos = uModel * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;

    vNormal = normalize((uModel * vec4(norm, 0.0)).xyz);
    vTangent = normalize((uModel * vec4(aTangent, 0.0)).xyz);
    vUV = aUV;
    gl_Position = uVP * worldPos;
}
`;

const SHIP_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec2 vUV;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uRoughAoMap;

uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uAmbientColor;
uniform vec3 uFogColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uOceanDeep;
uniform vec3 uSilmarilWorldPos;
uniform float uSilmarilGlow;
uniform float uWaterlineY;
uniform float uFogAmt;

uniform float uRoughness;
uniform float uMetallic;
uniform float uSpecular;
uniform float uEmissiveBoost;
uniform float uIsSail;

vec3 sampleProceduralIBL(vec3 R, vec3 sunDir) {
    float upMask = smoothstep(-0.18, 0.22, R.y);
    vec3 skyEnv = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.55));
    vec3 seaEnv = mix(uOceanDeep * 1.45, uSkyHorizon * 0.65, smoothstep(-0.8, 0.0, R.y));
    vec3 env = mix(seaEnv, skyEnv, upMask);
    float sunGlint = pow(max(dot(R, sunDir), 0.0), 28.0);
    env += uSunColor * sunGlint * 0.45;
    return env;
}

void main() {
    if (vWorldPos.y < uWaterlineY - 0.42) {
        discard;
    }

    vec3 albedo = texture2D(uAlbedoMap, vUV).rgb;
    vec3 nSample = texture2D(uNormalMap, vUV).xyz * 2.0 - 1.0;
    vec3 rao = texture2D(uRoughAoMap, vUV).rgb;
    float texRough = rao.r;
    float texAo = mix(0.48, 1.0, rao.g);
    float sheenMask = rao.b;

    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing && uIsSail > 0.5) {
        N = -N;
    }
    vec3 T = normalize(vTangent - N * dot(vTangent, N));
    vec3 B = cross(N, T);
    vec3 worldN = normalize(T * nSample.x + B * nSample.y + N * nSample.z);

    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);

    float rough = clamp(mix(uRoughness, texRough, 0.65), 0.04, 0.96);
    float specScale = uSpecular;

    if (uIsSail < 0.5 && uEmissiveBoost < 0.01 && vWorldPos.y < uWaterlineY + 0.65) {
        float wet = smoothstep(uWaterlineY + 0.65, uWaterlineY - 0.12, vWorldPos.y);
        albedo *= mix(1.0, 0.64, wet);
        rough = mix(rough, 0.07, wet);
        specScale *= mix(1.0, 1.55, wet);
    }

    float hemi = worldN.y * 0.5 + 0.5;
    vec3 hemiAmbient = mix(uOceanDeep * 0.85, uAmbientColor * 1.42, hemi) * texAo;

    float NdotL = max(dot(worldN, L), 0.0);
    float wrapDiff = max(dot(worldN, L) * 0.72 + 0.28, 0.0);
    float shininess = mix(170.0, 12.0, rough);
    float specPow = pow(max(dot(worldN, H), 0.0), shininess);
    vec3 specTint = uIsSail > 0.5
        ? mix(albedo, vec3(0.92, 0.96, 1.0), 0.72)
        : mix(vec3(1.0), albedo, uMetallic);

    vec3 color = albedo * (hemiAmbient + uSunColor * NdotL * 0.95);
    color += specTint * uSunColor * specPow * specScale * 0.75;

    vec3 Lm = normalize(uMoonDir);
    float mDiff = max(dot(worldN, Lm), 0.0);
    vec3 Hm = normalize(Lm + V);
    float mSpec = pow(max(dot(worldN, Hm), 0.0), shininess * 0.8);
    color += albedo * uMoonColor * mDiff * 0.75 * texAo;
    color += specTint * uMoonColor * mSpec * specScale * 0.45;

    vec3 R = reflect(-V, worldN);
    vec3 envCol = sampleProceduralIBL(R, L);
    float NdotV = max(dot(worldN, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.8);
    float envWeight = (mix(0.06, 0.56, uMetallic) + fresnel * 0.34 + sheenMask * 0.16) * (1.0 - rough * 0.78) * texAo;
    color += mix(vec3(1.0), albedo, uMetallic * 0.8) * envCol * envWeight;

    if (uIsSail > 0.5) {
        float backLight = pow(max(dot(V, -L), 0.0), 2.2) * 0.46;
        float silverThreadSheen = pow(1.0 - NdotV, 2.0) * (0.20 + 0.18 * sheenMask);
        color += albedo * uSunColor * backLight;
        color += albedo * hemiAmbient * wrapDiff * 0.25;
        color += vec3(0.90, 0.95, 1.0) * silverThreadSheen;
    }

    vec3 toSil = uSilmarilWorldPos - vWorldPos;
    float silDist = length(toSil);
    vec3 silDir = toSil / max(silDist, 0.001);
    float silAtten = 1.0 / (1.0 + 0.035 * silDist + 0.0035 * silDist * silDist);
    float silDiff = max(dot(worldN, silDir), uIsSail > 0.5 ? 0.36 : 0.14);
    vec3 silLightCol = vec3(1.0, 0.97, 0.88) * uSilmarilGlow * 1.75;
    vec3 silH = normalize(silDir + V);
    float silSpec = pow(max(dot(worldN, silH), 0.0), shininess * 0.75);
    color += albedo * silLightCol * silDiff * silAtten * texAo;
    color += specTint * silLightCol * silSpec * silAtten * specScale * 0.65;

    color += mix(uSunColor, vec3(0.82, 0.92, 1.0), 0.55) * fresnel * (0.14 + 0.16 * uMetallic) * texAo;

    if (uEmissiveBoost > 0.01) {
        float coreGlow = 0.75 + 0.25 * NdotV;
        vec3 emCol = uEmissiveBoost > 2.5 ? vec3(1.0, 0.98, 0.92) : vec3(0.88, 0.95, 1.0);
        color += emCol * uEmissiveBoost * (uEmissiveBoost > 2.5 ? (0.45 + 0.55 * uSilmarilGlow) : 1.0) * coreGlow;
    }

    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = 1.0 - exp(-dist * (0.00055 + 0.0022 * uFogAmt));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.92));

    color = color / (1.0 + color * 0.25);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

export interface ShipRenderResult {
  hasShip: boolean;
  shipTex: WebGLTexture | null;
  waterlineV: number;
  reflectAlpha: number;
}

interface GpuSubMesh {
  subMesh: SubMesh;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  indexCount: number;
}

interface GpuOar {
  oar: OarPart;
  gpuMesh: GpuSubMesh;
}

interface GpuModel {
  meshes: GpuSubMesh[];
  oars: GpuOar[];
  silmarilLocal: [number, number, number];
}

interface GpuTexTriple {
  albedo: WebGLTexture;
  normal: WebGLTexture;
  roughAo: WebGLTexture;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function setIdentity(m: Float32Array): void {
  m.fill(0);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
}

function translateMat(m: Float32Array, x: number, y: number, z: number): void {
  m[12] += m[0] * x + m[4] * y + m[8] * z;
  m[13] += m[1] * x + m[5] * y + m[9] * z;
  m[14] += m[2] * x + m[6] * y + m[10] * z;
  m[15] += m[3] * x + m[7] * y + m[11] * z;
}

function rotateYMat(m: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  for (let i = 0; i < 4; i++) {
    const m0 = m[i];
    const m2 = m[8 + i];
    m[i] = m0 * c - m2 * s;
    m[8 + i] = m0 * s + m2 * c;
  }
}

function rotateZMat(m: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  for (let i = 0; i < 4; i++) {
    const m0 = m[i];
    const m1 = m[4 + i];
    m[i] = m0 * c + m1 * s;
    m[4 + i] = -m0 * s + m1 * c;
  }
}

function multiplyMat4(out: Float32Array, a: Float32Array, b: Float32Array): void {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b0 +
        a[4 + row] * b1 +
        a[8 + row] * b2 +
        a[12 + row] * b3;
    }
  }
}

export class VingilotRenderer {
  private readonly gl: WebGLRenderingContext;
  private program: WebGLProgram | null = null;
  private shipFbo: WebGLFramebuffer | null = null;
  private shipTex: WebGLTexture | null = null;
  private depthRb: WebGLRenderbuffer | null = null;
  private fboWidth = 0;
  private fboHeight = 0;

  private readonly uLoc: Record<string, WebGLUniformLocation | null> = {};
  private readonly models = new Map<ShipId, GpuModel>();
  private readonly materialTextures = new Map<MaterialType, GpuTexTriple>();
  private loadedTexQuality: ShipQuality | null = null;

  private readonly vpMat = new Float32Array(16);
  private readonly shipModelMat = new Float32Array(16);
  private readonly oarModelMat = new Float32Array(16);
  private readonly tmpMat = new Float32Array(16);

  constructor(gl: WebGLRenderingContext) {
    this.gl = gl;
    this.init();
  }

  private init(): void {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, SHIP_VERTEX_SHADER);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, SHIP_FRAGMENT_SHADER);
    const prog = gl.createProgram();
    if (!prog) throw new Error('Не удалось создать WebGL-программу для корабля');

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.bindAttribLocation(prog, 1, 'aNormal');
    gl.bindAttribLocation(prog, 2, 'aUV');
    gl.bindAttribLocation(prog, 3, 'aTangent');
    gl.bindAttribLocation(prog, 4, 'aClothWeight');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const err = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Сборка программы корабля: ${err}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = prog;

    const uniforms = [
      'uVP', 'uModel', 'uTime', 'uWindStrength', 'uIsSail',
      'uAlbedoMap', 'uNormalMap', 'uRoughAoMap',
      'uCameraPos', 'uSunDir', 'uSunColor', 'uMoonDir', 'uMoonColor',
      'uAmbientColor', 'uFogColor', 'uSkyZenith', 'uSkyHorizon', 'uOceanDeep',
      'uSilmarilWorldPos', 'uSilmarilGlow', 'uWaterlineY', 'uFogAmt',
      'uRoughness', 'uMetallic', 'uSpecular', 'uEmissiveBoost',
    ];
    for (const name of uniforms) {
      this.uLoc[name] = gl.getUniformLocation(prog, name);
    }

    this.shipFbo = gl.createFramebuffer();
    this.shipTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shipTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.depthRb = gl.createRenderbuffer();

    this.models.set('vingilot_large', this.uploadModel(buildVingilotLarge()));
    this.models.set('vingilot_mini', this.uploadModel(buildVingilotMini()));
  }

  private compileShader(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Не удалось создать шейдер корабля');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Шейдер корабля: ${info}`);
    }
    return sh;
  }

  private uploadModel(model: VingilotModel): GpuModel {
    return {
      meshes: model.subMeshes.map((sm) => this.uploadSubMesh(sm)),
      oars: model.oars.map((oar) => ({ oar, gpuMesh: this.uploadSubMesh(oar.subMesh) })),
      silmarilLocal: model.silmarilPos,
    };
  }

  private uploadSubMesh(subMesh: SubMesh): GpuSubMesh {
    const gl = this.gl;
    const vbo = gl.createBuffer();
    const ibo = gl.createBuffer();
    if (!vbo || !ibo) throw new Error('Не удалось выделить VBO/IBO корабля');

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, subMesh.vertices, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, subMesh.indices, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

    return { subMesh, vbo, ibo, indexCount: subMesh.indices.length };
  }

  private ensureTextures(quality: ShipQuality): void {
    if (this.loadedTexQuality === quality && this.materialTextures.size > 0) return;
    const gl = this.gl;
    this.loadedTexQuality = quality;

    for (const tex of this.materialTextures.values()) {
      gl.deleteTexture(tex.albedo);
      gl.deleteTexture(tex.normal);
      gl.deleteTexture(tex.roughAo);
    }
    this.materialTextures.clear();

    const maxTexSize = SHIP_QUALITY_SPECS[quality].textureMaxSize;
    const generated = generateAllShipTextures(maxTexSize);
    for (const mat of Object.values(MaterialType)) {
      const data = generated[mat];
      if (!data) continue;
      this.materialTextures.set(mat, {
        albedo: this.uploadTextureBytes(data.size, data.albedo),
        normal: this.uploadTextureBytes(data.size, data.normal),
        roughAo: this.uploadTextureBytes(data.size, data.roughAo),
      });
    }
  }

  private uploadTextureBytes(size: number, pixels: Uint8Array): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) throw new Error('Не удалось создать текстуру корабля');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  private ensureFboSize(width: number, height: number, quality: ShipQuality): void {
    const scale = SHIP_QUALITY_SPECS[quality].fboScale;
    const targetW = Math.max(2, Math.round(width * scale));
    const targetH = Math.max(2, Math.round(height * scale));
    if (targetW === this.fboWidth && targetH === this.fboHeight) return;

    const gl = this.gl;
    this.fboWidth = targetW;
    this.fboHeight = targetH;

    gl.bindTexture(gl.TEXTURE_2D, this.shipTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, targetW, targetH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, targetW, targetH);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shipFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shipTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depthRb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private buildSeaVpMatrix(
    width: number,
    height: number,
    camY: number,
    tiltX: number,
    tiltY: number,
    pit: number,
    rl: number,
  ): void {
    const outMat = this.vpMat;
    const k = 1.15;
    const normBase = computeNormScale(width, height);
    const scaleX = 2.0 * (normBase / Math.max(2, width));
    const scaleY = 2.0 * (normBase / Math.max(2, height));
    const cRl = Math.cos(rl);
    const sRl = Math.sin(rl);
    const txOff = -tiltX * 0.12;
    const tyOff = 0.10 - tiltY * 0.12 - Math.tan(pit) * 1.15;

    const near = 1.0;
    const far = 2000.0;
    const depthA = (far + near) / (far - near);
    const depthB = (-2.0 * far * near) / (far - near);

    outMat[0] = scaleX * cRl * k;
    outMat[1] = scaleY * (-sRl * k);
    outMat[2] = 0;
    outMat[3] = 0;

    outMat[4] = scaleX * sRl * k;
    outMat[5] = scaleY * (cRl * k);
    outMat[6] = 0;
    outMat[7] = 0;

    outMat[8] = scaleX * (cRl * txOff + sRl * tyOff);
    outMat[9] = scaleY * (-sRl * txOff + cRl * tyOff);
    outMat[10] = depthA;
    outMat[11] = 1.0;

    outMat[12] = scaleX * (-sRl * k * camY);
    outMat[13] = scaleY * (-cRl * k * camY);
    outMat[14] = depthB;
    outMat[15] = 0;
  }

  render(opts: {
    screenW: number;
    screenH: number;
    ship: ShipState | null;
    shipOn: boolean;
    shipQuality: ShipQuality;
    effectiveTiltX: number;
    effectiveTiltY: number;
    pit: number;
    rollWave: number;
    timeSec: number;
    wind: number;
    fog: number;
    ambientColor: [number, number, number];
    params: FrameParams;
  }): ShipRenderResult {
    const gl = this.gl;
    if (!this.program || !this.shipFbo || !this.shipTex) {
      return { hasShip: false, shipTex: null, waterlineV: 0.5, reflectAlpha: 0 };
    }

    this.ensureTextures(opts.shipQuality);
    this.ensureFboSize(opts.screenW, opts.screenH, opts.shipQuality);

    const { ship } = opts;
    if (!ship || !opts.shipOn || ship.z <= 14) {
      return { hasShip: false, shipTex: this.shipTex, waterlineV: 0.5, reflectAlpha: 0 };
    }

    const gpuModel = this.models.get(ship.shipId);
    if (!gpuModel) {
      return { hasShip: false, shipTex: this.shipTex, waterlineV: 0.5, reflectAlpha: 0 };
    }

    const sw3 = opts.wind * opts.wind * opts.wind;
    const camY = 4.5 + Math.sin(opts.timeSec * 0.6) * 0.7 * sw3;
    this.buildSeaVpMatrix(
      opts.screenW,
      opts.screenH,
      camY,
      opts.effectiveTiltX,
      opts.effectiveTiltY,
      opts.pit,
      opts.rollWave,
    );

    const scale = ship.shipId === 'vingilot_large' ? 2.95 : 2.85;
    const cosP = Math.cos(ship.psi);
    const sinP = Math.sin(ship.psi);
    const cosPt = Math.cos(ship.pitch);
    const sinPt = Math.sin(ship.pitch);
    const cosH = Math.cos(ship.heel);
    const sinH = Math.sin(ship.heel);

    const fX = sinP * cosPt;
    const fY = sinPt;
    const fZ = cosP * cosPt;

    const r0X = cosP;
    const r0Y = 0;
    const r0Z = -sinP;

    const u0X = fY * r0Z - fZ * r0Y;
    const u0Y = fZ * r0X - fX * r0Z;
    const u0Z = fX * r0Y - fY * r0X;

    const rX = r0X * cosH - u0X * sinH;
    const rY = r0Y * cosH - u0Y * sinH;
    const rZ = r0Z * cosH - u0Z * sinH;

    const uX = u0X * cosH + r0X * sinH;
    const uY = u0Y * cosH + r0Y * sinH;
    const uZ = u0Z * cosH + r0Z * sinH;

    const waterlineY = 0.04 + ship.bob;
    const originY = waterlineY - 0.14 * scale;

    const M = this.shipModelMat;
    M[0] = rX * scale; M[1] = rY * scale; M[2] = rZ * scale; M[3] = 0;
    M[4] = uX * scale; M[5] = uY * scale; M[6] = uZ * scale; M[7] = 0;
    M[8] = fX * scale; M[9] = fY * scale; M[10] = fZ * scale; M[11] = 0;
    M[12] = ship.x; M[13] = originY; M[14] = ship.z; M[15] = 1;

    const clipY = this.vpMat[1] * ship.x + this.vpMat[5] * waterlineY + this.vpMat[9] * ship.z + this.vpMat[13];
    const clipW = this.vpMat[3] * ship.x + this.vpMat[7] * waterlineY + this.vpMat[11] * ship.z + this.vpMat[15];
    const waterlineV = clipW > 0.1 ? clamp((clipY / clipW) * 0.5 + 0.5, 0.05, 0.92) : 0.5;

    const [sx, sy, sz] = gpuModel.silmarilLocal;
    const silWX = M[0] * sx + M[4] * sy + M[8] * sz + M[12];
    const silWY = M[1] * sx + M[5] * sy + M[9] * sz + M[13];
    const silWZ = M[2] * sx + M[6] * sy + M[10] * sz + M[14];

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shipFbo);
    gl.viewport(0, 0, this.fboWidth, this.fboHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.frontFace(gl.CW);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uLoc.uVP, false, this.vpMat);
    gl.uniform1f(this.uLoc.uTime, opts.timeSec);
    gl.uniform1f(this.uLoc.uWindStrength, clamp(opts.wind, 0, 1));
    gl.uniform3f(this.uLoc.uCameraPos, 0, camY, 0);

    const { params, ambientColor } = opts;
    gl.uniform3f(this.uLoc.uSunDir, params.sun[0], params.sun[1], params.sun[2]);
    gl.uniform3f(this.uLoc.uSunColor, params.sunL[0], params.sunL[1], params.sunL[2]);
    gl.uniform3f(this.uLoc.uMoonDir, params.moon[0], params.moon[1], params.moon[2]);

    const nightF = params.night2;
    const nightTone = clamp(1.0 + params.nightShade * 0.78, 0.24, 1.85);
    const ml = params.moonL;
    gl.uniform3f(
      this.uLoc.uMoonColor,
      (0.20 * ml + 0.04 * nightF) * nightTone,
      (0.27 * ml + 0.06 * nightF) * nightTone,
      (0.42 * ml + 0.12 * nightF) * nightTone,
    );
    gl.uniform3f(this.uLoc.uAmbientColor, ambientColor[0], ambientColor[1], ambientColor[2]);

    const spPal = params.sunsetPalette;
    const sunStr = params.sunsetStrength;
    const horizonR = clamp(ambientColor[0] * 1.45 + spPal.horizonGlow[0] * sunStr * 0.65, 0.02, 1.0);
    const horizonG = clamp(ambientColor[1] * 1.48 + spPal.horizonGlow[1] * sunStr * 0.55, 0.02, 1.0);
    const horizonB = clamp(ambientColor[2] * 1.55 + spPal.horizonGlow[2] * sunStr * 0.45, 0.04, 1.0);
    const zenithR = clamp(horizonR * 0.48 + spPal.zenithTint[0] * sunStr * 0.35, 0.01, 0.9);
    const zenithG = clamp(horizonG * 0.56 + spPal.zenithTint[1] * sunStr * 0.35, 0.02, 0.95);
    const zenithB = clamp(horizonB * 0.78 + spPal.zenithTint[2] * sunStr * 0.40, 0.05, 1.0);

    const fogR = clamp(horizonR * (1 - 0.15 * nightF), 0.03, 0.95);
    const fogG = clamp(horizonG * (1 - 0.15 * nightF), 0.04, 0.95);
    const fogB = clamp(horizonB * (1 - 0.10 * nightF), 0.07, 0.98);

    gl.uniform3f(this.uLoc.uFogColor, fogR, fogG, fogB);
    gl.uniform3f(this.uLoc.uSkyZenith, zenithR, zenithG, zenithB);
    gl.uniform3f(this.uLoc.uSkyHorizon, horizonR, horizonG, horizonB);
    gl.uniform3f(
      this.uLoc.uOceanDeep,
      0.025 + 0.04 * (1 - nightF),
      0.075 + 0.09 * (1 - nightF),
      0.145 + 0.13 * (1 - nightF),
    );
    gl.uniform3f(this.uLoc.uSilmarilWorldPos, silWX, silWY, silWZ);
    gl.uniform1f(this.uLoc.uSilmarilGlow, clamp(0.55 + 0.95 * nightF, 0.55, 1.5));
    gl.uniform1f(this.uLoc.uWaterlineY, waterlineY);
    gl.uniform1f(this.uLoc.uFogAmt, opts.fog);

    gl.uniform1i(this.uLoc.uAlbedoMap, 5);
    gl.uniform1i(this.uLoc.uNormalMap, 6);
    gl.uniform1i(this.uLoc.uRoughAoMap, 7);

    gl.uniformMatrix4fv(this.uLoc.uModel, false, this.shipModelMat);
    for (const gm of gpuModel.meshes) {
      this.drawSubMesh(gm);
    }

    const deploy = clamp(ship.oarDeploy, 0, 1);
    const phase = ship.oarPhase;
    for (const go of gpuModel.oars) {
      const oar = go.oar;
      const strokeAngle = phase + oar.index * 0.18;
      const rowSweepYaw = -oar.side * (Math.cos(strokeAngle) * 0.34) * deploy;
      const rowDipRoll = -oar.side * (Math.sin(strokeAngle) * 0.24) * deploy;
      const unshipLift = Math.max(0, Math.sin(deploy * Math.PI)) * 0.24;
      const stowT = 1 - deploy;
      const totalYaw = rowSweepYaw + oar.stowYawRad * stowT;
      const totalRoll = rowDipRoll + oar.side * (oar.stowRollRad * stowT + unshipLift);

      const ox = oar.pivot.x + oar.stowOffset.x * stowT;
      const oy = oar.pivot.y + oar.stowOffset.y * stowT;
      const oz = oar.pivot.z + oar.stowOffset.z * stowT;

      setIdentity(this.tmpMat);
      translateMat(this.tmpMat, ox, oy, oz);
      rotateYMat(this.tmpMat, totalYaw);
      rotateZMat(this.tmpMat, totalRoll);
      multiplyMat4(this.oarModelMat, this.shipModelMat, this.tmpMat);

      gl.uniformMatrix4fv(this.uLoc.uModel, false, this.oarModelMat);
      this.drawSubMesh(go.gpuMesh);
    }

    // Strict GL state restoration before fullscreen ocean & glass passes
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.disableVertexAttribArray(4);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.frontFace(gl.CCW);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const calmReflect = clamp(1.0 - opts.wind * 0.65, 0.28, 0.85) * (1.0 - opts.fog * 0.72);
    return {
      hasShip: true,
      shipTex: this.shipTex,
      waterlineV,
      reflectAlpha: calmReflect * 0.56,
    };
  }

  private drawSubMesh(gm: GpuSubMesh): void {
    const gl = this.gl;
    const spec = MATERIAL_SPECS[gm.subMesh.material];
    const tex = this.materialTextures.get(gm.subMesh.material);
    if (!tex) return;

    if (spec.doubleSided) {
      gl.disable(gl.CULL_FACE);
    } else {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
    }

    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, tex.albedo);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, tex.normal);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, tex.roughAo);

    gl.uniform1f(this.uLoc.uRoughness, spec.roughness);
    gl.uniform1f(this.uLoc.uMetallic, spec.metallic);
    gl.uniform1f(this.uLoc.uSpecular, spec.specular);
    gl.uniform1f(this.uLoc.uEmissiveBoost, spec.emissiveBoost);
    gl.uniform1f(this.uLoc.uIsSail, gm.subMesh.isSail ? 1 : 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, gm.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gm.ibo);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE_BYTES, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE_BYTES, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE_BYTES, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, STRIDE_BYTES, 32);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE_BYTES, 44);

    gl.drawElements(gl.TRIANGLES, gm.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  dispose(): void {
    const gl = this.gl;
    for (const model of this.models.values()) {
      for (const gm of model.meshes) {
        gl.deleteBuffer(gm.vbo);
        gl.deleteBuffer(gm.ibo);
      }
      for (const go of model.oars) {
        gl.deleteBuffer(go.gpuMesh.vbo);
        gl.deleteBuffer(go.gpuMesh.ibo);
      }
    }
    this.models.clear();

    for (const tex of this.materialTextures.values()) {
      gl.deleteTexture(tex.albedo);
      gl.deleteTexture(tex.normal);
      gl.deleteTexture(tex.roughAo);
    }
    this.materialTextures.clear();

    if (this.shipTex) gl.deleteTexture(this.shipTex);
    if (this.depthRb) gl.deleteRenderbuffer(this.depthRb);
    if (this.shipFbo) gl.deleteFramebuffer(this.shipFbo);
    if (this.program) gl.deleteProgram(this.program);

    this.shipTex = null;
    this.depthRb = null;
    this.shipFbo = null;
    this.program = null;
  }
}
