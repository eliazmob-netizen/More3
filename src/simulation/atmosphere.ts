import { resolveSunsetPalette } from './sunsets';
import type { FrameParams, LightModel, SeaState } from './types';

export const D = Math.PI / 180;
export const RE = 6371e3;
export const RA = 6471e3;
export const HR = 8e3;
export const HM = 1.2e3;
export const HO = 25e3;
export const OZONE_HALF_WIDTH = 15e3;

// Rayleigh scattering coefficients (m^-1)
export const BR: [number, number, number] = [5.8e-6, 13.5e-6, 33.1e-6];
// Mie scattering coefficient (m^-1)
export const BM = 21e-6;
// Ozone (Chappuis band) absorption coefficients (m^-1)
export const BO: [number, number, number] = [0.65e-6, 1.881e-6, 0.085e-6];

export const LW = 64;
export const LH = 32;

export function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

export function computeNormScale(width: number, height: number): number {
  const safeW = Math.max(2, width);
  const safeH = Math.max(2, height);
  const aspect = safeW / safeH;
  const t = clamp((aspect - 0.85) / 0.65, 0, 1);
  return safeH * (1 - t) + safeW * 0.7 * t;
}

export function computeSingleScreenLutHalfAz(width: number, height: number): number {
  const norm = computeNormScale(width, height);
  const halfUvX = (0.5 * Math.max(2, width)) / norm;
  return clamp(Math.atan(halfUvX / 1.15) + 0.36, 0.56, 1.6);
}

export function wrapDeg(a: number): number {
  return ((((a + 540) % 360) + 360) % 360) - 180;
}

export function formatHours(t: number): string {
  const m = ((Math.round(t * 60) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function hoursNow(utcOffsetSeconds: number | null, nowMs = Date.now()): number {
  if (utcOffsetSeconds !== null) {
    return ((((nowMs / 3_600_000 + utcOffsetSeconds / 3600) % 24) + 24) % 24);
  }
  const d = new Date(nowMs);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

export function doyNow(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86_400_000);
}

export function solar(h: number, lat: number, doy: number): { el: number; az: number } {
  const dec = 23.44 * D * Math.sin((2 * Math.PI * (doy - 81)) / 365);
  const ha = (h - 12) * 15 * D;
  const la = lat * D;
  const sinEl = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la));
  return { el, az };
}

export function sunTimes(lat: number, doy: number): { up: number; dn: number } {
  let up: number | null = null;
  let dn: number | null = null;
  for (let h = 0.05; h <= 24.0001; h += 0.05) {
    const e = solar(h, lat, doy).el;
    const pv = solar(h - 0.05, lat, doy).el;
    if (pv < 0 && e >= 0 && up === null) up = h;
    if (pv >= 0 && e < 0) dn = h;
  }
  return { up: up ?? 6.0, dn: dn ?? 20.0 };
}

export function findSunsetLighthouseHour(
  lat: number,
  doy: number,
  targetCamDeg = 263.0,
): number {
  const targetAz = (targetCamDeg - 180.0) * D;
  let bestH = 18.0;
  let bestScore = Number.MAX_VALUE;
  for (let h = 12.0; h <= 23.8; h += 0.05) {
    const sp = solar(h, lat, doy);
    const elDeg = sp.el / D;
    if (elDeg >= 1.5 && elDeg <= 14.0) {
      const azErr = Math.abs(wrapDeg((sp.az - targetAz) / D));
      const elPenalty = Math.abs(elDeg - 4.2) * 0.45;
      const score = azErr + elPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestH = h;
      }
    }
  }
  return bestH;
}

export function findTwilightSunsetMoonHour(
  lat: number,
  doy: number,
  targetCamDeg = 259.0,
): number {
  const targetAz = (targetCamDeg - 180.0) * D;
  let bestH = 20.5;
  let bestScore = Number.MAX_VALUE;
  for (let h = 14.0; h <= 23.95; h += 0.05) {
    const sp = solar(h, lat, doy);
    const elDeg = sp.el / D;
    if (elDeg >= -4.8 && elDeg <= 0.8) {
      const azErr = Math.abs(wrapDeg((sp.az - targetAz) / D));
      const elPenalty = Math.abs(elDeg - -2.2) * 1.4;
      const score = azErr + elPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestH = h;
      }
    }
  }
  return bestH;
}

export function findNightMoonLighthouseAlignment(
  lat: number,
  doy: number,
  nowMs = Date.now(),
): { hour: number; cam: number } {
  const ph = moonPhase(nowMs);
  const la = lat * D;
  const dm = 5.0 * D;
  const lhWorldAz = 268.0;
  let bestH = 23.0;
  let bestCam = 263.0;
  let bestScore = Number.MAX_VALUE;
  for (let h = 0; h < 24; h += 0.05) {
    const sp = solar(h, lat, doy);
    if (sp.el / D < -4.0) {
      const ha = (h - 12.0) * 15.0 * D - ph * 2.0 * Math.PI;
      const sE = Math.sin(la) * Math.sin(dm) + Math.cos(la) * Math.cos(dm) * Math.cos(ha);
      const mElDeg = Math.asin(clamp(sE, -1, 1)) / D;
      if (mElDeg > 5.0) {
        const mAz = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dm) * Math.cos(la));
        const mAzCompass = ((((mAz / D + 180) % 360) + 360) % 360);
        const diff = Math.abs(wrapDeg(mAzCompass - lhWorldAz));
        const score = diff + absDiff(mElDeg, 15.0) * 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestH = h;
          const midOffset = clamp(wrapDeg(mAzCompass - lhWorldAz) * 0.5, -8, 8);
          bestCam = ((((lhWorldAz + midOffset - 3.0) % 360) + 360) % 360);
        }
      }
    }
  }
  return { hour: bestH, cam: bestCam };
}

function absDiff(a: number, b: number): number {
  return Math.abs(a - b);
}

export function camVec(el: number, az: number, camAz: number): [number, number, number] {
  const a = az - camAz;
  const cosEl = Math.cos(el);
  return [Math.sin(a) * cosEl, Math.sin(el), Math.cos(a) * cosEl];
}

function raySphereFirstExit(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  r: number,
  outPair: [number, number],
): void {
  const b = ox * dx + oy * dy + oz * dz;
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const q = b * b - c;
  if (q < 0) {
    outPair[0] = 1e5;
    outPair[1] = -1e5;
  } else {
    const e = Math.sqrt(q);
    outPair[0] = -b - e;
    outPair[1] = -b + e;
  }
}

function ozoneDensity(h: number): number {
  return Math.max(0, 1 - Math.abs(h - HO) / OZONE_HALF_WIDTH);
}

function atmosInto(
  rdx: number,
  rdy: number,
  rdz: number,
  sdx: number,
  sdy: number,
  sdz: number,
  out: [number, number, number],
  pairTmp: [number, number],
): void {
  const roy = RE + 1.5;
  raySphereFirstExit(0, roy, 0, rdx, rdy, rdz, RA, pairTmp);
  let tmax = pairTmp[1];
  raySphereFirstExit(0, roy, 0, rdx, rdy, rdz, RE, pairTmp);
  if (pairTmp[0] > 0) tmax = Math.min(tmax, pairTmp[0]);
  const ds = tmax / 10;
  const mu = rdx * sdx + rdy * sdy + rdz * sdz;
  const g = 0.76;
  const phR = (3 / (16 * Math.PI)) * (1 + mu * mu);
  const phM =
    ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + mu * mu))) /
    ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));

  let sR0 = 0;
  let sR1 = 0;
  let sR2 = 0;
  let sM0 = 0;
  let sM1 = 0;
  let sM2 = 0;
  let oR = 0;
  let oM = 0;
  let oO = 0;
  let t = 0;

  for (let i = 0; i < 10; i++) {
    const midT = t + ds * 0.5;
    const px = rdx * midT;
    const py = roy + rdy * midT;
    const pz = rdz * midT;
    const h = Math.hypot(px, py, pz) - RE;
    const hr = Math.exp(-h / HR) * ds;
    const hm = Math.exp(-h / HM) * ds;
    const ho = ozoneDensity(h) * ds;
    oR += hr;
    oM += hm;
    oO += ho;

    raySphereFirstExit(px, py, pz, sdx, sdy, sdz, RA, pairTmp);
    const dl = pairTmp[1] / 5;
    let lR = 0;
    let lM = 0;
    let lO = 0;
    let ok = true;
    for (let j = 0; j < 5; j++) {
      const step = dl * (j + 0.5);
      const qx = px + sdx * step;
      const qy = py + sdy * step;
      const qz = pz + sdz * step;
      const hq = Math.hypot(qx, qy, qz) - RE;
      if (hq < 0) {
        ok = false;
        break;
      }
      lR += Math.exp(-hq / HR) * dl;
      lM += Math.exp(-hq / HM) * dl;
      lO += ozoneDensity(hq) * dl;
    }
    if (ok) {
      const sumR = oR + lR;
      const sumM = BM * 1.1 * (oM + lM);
      const sumO = oO + lO;
      const at0 = Math.exp(-(BR[0] * sumR + sumM + BO[0] * sumO));
      const at1 = Math.exp(-(BR[1] * sumR + sumM + BO[1] * sumO));
      const at2 = Math.exp(-(BR[2] * sumR + sumM + BO[2] * sumO));
      sR0 += at0 * hr;
      sR1 += at1 * hr;
      sR2 += at2 * hr;
      sM0 += at0 * hm;
      sM1 += at1 * hm;
      sM2 += at2 * hm;
    }
    t += ds;
  }

  out[0] = 14.0 * (sR0 * BR[0] * phR + sM0 * BM * phM);
  out[1] = 14.0 * (sR1 * BR[1] * phR + sM1 * BM * phM);
  out[2] = 14.0 * (sR2 * BR[2] * phR + sM2 * BM * phM);
}

export function trans(sd: [number, number, number]): [number, number, number] {
  if (sd[1] < -0.12) return [0, 0, 0];
  const roy = RE + 1.5;
  const pair: [number, number] = [0, 0];
  raySphereFirstExit(0, roy, 0, sd[0], sd[1], sd[2], RA, pair);
  const dl = pair[1] / 8;
  let oR = 0;
  let oM = 0;
  let oO = 0;
  for (let j = 0; j < 8; j++) {
    const step = dl * (j + 0.5);
    const qx = sd[0] * step;
    const qy = roy + sd[1] * step;
    const qz = sd[2] * step;
    const hq = Math.max(Math.hypot(qx, qy, qz) - RE, 0);
    oR += Math.exp(-hq / HR) * dl;
    oM += Math.exp(-hq / HM) * dl;
    oO += ozoneDensity(hq) * dl;
  }
  return [
    Math.exp(-(BR[0] * oR + BM * 1.1 * oM + BO[0] * oO)),
    Math.exp(-(BR[1] * oR + BM * 1.1 * oM + BO[1] * oO)),
    Math.exp(-(BR[2] * oR + BM * 1.1 * oM + BO[2] * oO)),
  ];
}

const nightBias: [number, number, number] = [0.00022, 0.00038, 0.00105];

export function bakeRow(
  sd: [number, number, number],
  ex: number,
  out: Uint8Array,
  j: number,
  halfAz = 1.6,
): void {
  // Enable daytime sky-blue horizon mist cleanly once sun rises above ~5 deg (even winter noon at 55N)
  const highDayW = clamp((sd[1] - 0.08) * 5.2, 0.0, 1.0);
  const v = (j + 0.5) / LH;
  const el = (v * v * Math.PI) / 2;
  const ec = el < 0.028 ? 0.028 + el * 0.45 : el;
  const cosEc = Math.cos(ec);
  const sinEc = Math.sin(ec);
  const expHorizon = Math.exp(-el * 5.2) * highDayW;
  const cTmp: [number, number, number] = [0, 0, 0];
  const pairTmp: [number, number] = [0, 0];
  const span = clamp(halfAz, 0.45, 1.6) * 2.0;

  for (let i = 0; i < LW; i++) {
    const az = ((i + 0.5) / LW - 0.5) * span;
    atmosInto(
      Math.sin(az) * cosEc,
      sinEc,
      Math.cos(az) * cosEc,
      sd[0],
      sd[1],
      sd[2],
      cTmp,
      pairTmp,
    );
    const o = (j * LW + i) * 4;
    const lum = Math.max(cTmp[0] * 0.3 + cTmp[1] * 0.59 + cTmp[2] * 0.11, 0.18 * highDayW);
    // Replace single-scattering olive-yellow horizon extinction with clean multiple-scattered pale azure sky mist
    const w = 0.88 * expHorizon;
    cTmp[0] = cTmp[0] * (1 - w) + lum * 0.78 * w;
    cTmp[1] = cTmp[1] * (1 - w) + lum * 0.94 * w;
    cTmp[2] = cTmp[2] * (1 - w) + lum * 1.24 * w;

    for (let k = 0; k < 3; k++) {
      const nb = nightBias[k];
      out[o + k] = Math.round(255 * clamp(Math.sqrt(Math.max(0, (cTmp[k] + nb) * ex) / 4.0), 0, 1));
    }
    out[o + 3] = 255;
  }
}

export function moonPhase(nowMs: number): number {
  const raw = (nowMs / 86_400_000 + 2_440_587.5 - 2_451_550.1) / 29.530588853;
  return ((raw % 1) + 1) % 1;
}

export function computeSunsetStrength(elDeg: number): number {
  const up = clamp((elDeg + 5.8) / 4.8, 0, 1);
  const dn = 1 - clamp((elDeg - 2.0) / 7.5, 0, 1);
  const s = up * dn;
  return s * s * (3 - 2 * s);
}

export function frameParams(
  s: SeaState,
  camEff: number,
  simHours: number,
  nowMs = Date.now(),
): FrameParams {
  const camAz = (camEff - 180) * D;
  const sp = solar(simHours, s.lat, s.doy);
  const sun = camVec(sp.el, sp.az, camAz);
  const elDeg = sp.el / D;
  const ex = 0.9 * Math.pow(10, clamp(-elDeg, 0, 10) * 0.2);
  const tr = trans(sun);
  const over = clamp(s.cloud * 0.8 + s.rain * 0.2 + s.fog * 0.2, 0, 1);
  const la = s.lat * D;

  let moon: [number, number, number];
  let ph: number;

  if (s.scenicMoon && !s.autoMode) {
    // Scenic August Moon (Vingilot night & twilight framing): positioned gracefully to the right of the lighthouse
    // (~273° world az, ~11.5° elev) so it stays separated from the setting sun (~255°) and fits inside narrow mobile viewports too.
    const moonWorldAzDeg = 273.5 + Math.sin((simHours - 23.0) * 0.25) * 2.0;
    const moonAz = (moonWorldAzDeg - 180.0) * D;
    const moonEl = (11.2 + 1.8 * Math.cos((simHours - 22.0) * 0.35)) * D;
    moon = camVec(moonEl, moonAz, camAz);
    // Waxing gibbous (~0.62) for gorgeous 3D crater relief + strong moonlight path
    ph = 0.62;
  } else {
    ph = moonPhase(nowMs);
    const ha = (simHours - 12) * 15 * D - ph * 2 * Math.PI;
    const dm = 5 * D;
    const sE = Math.sin(la) * Math.sin(dm) + Math.cos(la) * Math.cos(dm) * Math.cos(ha);
    const mEl = Math.asin(clamp(sE, -1, 1));
    const mAz = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dm) * Math.cos(la));
    moon = camVec(mEl, mAz, camAz);
  }

  // August Milky Way tilt: in scenic night mode use late-August latitude/starRot feel if desired
  const pole = camVec(la, Math.PI, camAz);
  const starRot = s.scenicMoon && !s.autoMode
    ? ((simHours * 15 + 230 * 0.9856) * D)
    : ((simHours * 15 + s.doy * 0.9856) * D);

  const sunsetStrength = computeSunsetStrength(elDeg);
  const sunsetPalette = resolveSunsetPalette(s.sunsetMode, s.activeSunsetId, s);

  const baseSunL: [number, number, number] = [
    tr[0] * 3.2 * ex * (1 - 0.86 * over),
    tr[1] * 3.2 * ex * (1 - 0.86 * over),
    tr[2] * 3.2 * ex * (1 - 0.86 * over),
  ];
  const sunLum = baseSunL[0] * 0.3 + baseSunL[1] * 0.59 + baseSunL[2] * 0.11;
  const sunL: [number, number, number] = [
    baseSunL[0] * (1 - sunsetStrength * 0.35) + sunsetPalette.horizonGlow[0] * Math.max(sunLum, 0.35) * sunsetStrength * 0.48,
    baseSunL[1] * (1 - sunsetStrength * 0.35) + sunsetPalette.horizonGlow[1] * Math.max(sunLum, 0.35) * sunsetStrength * 0.42,
    baseSunL[2] * (1 - sunsetStrength * 0.35) + sunsetPalette.horizonGlow[2] * Math.max(sunLum, 0.35) * sunsetStrength * 0.42,
  ];

  const sunD: [number, number, number] = [
    tr[0] * 55 * ex * (1 + 0.18 * sunsetStrength * sunsetPalette.horizonGlow[0]),
    tr[1] * 55 * ex * (1 - 0.10 * sunsetStrength + 0.12 * sunsetStrength * sunsetPalette.horizonGlow[1]),
    tr[2] * 55 * ex * (1 + 0.10 * sunsetStrength * sunsetPalette.horizonGlow[2]),
  ];

  // Stars & Milky Way emerge naturally during twilight (-1.5° .. -9.5°) and remain partially visible through cloud breaks
  const starTwilight = clamp((-elDeg - 1.2) / 7.8, 0, 1);
  const night = clamp((-elDeg - 2.0) / 9.5, 0, 1);
  const cloudClearFactor = clamp(1 - s.cloud * 0.72, 0.18, 1.0) * (1 - clamp(s.rain * 1.1, 0, 0.92));

  const bow =
    clamp((s.rain - 0.03) * 12, 0, 1) *
    (1 - clamp((s.rain - 0.45) * 5, 0, 1)) *
    clamp((elDeg - 2) / 4, 0, 1) *
    (1 - clamp((elDeg - 30) / 12, 0, 1)) *
    (1 - clamp((s.cloud - 0.6) * 3, 0, 1));

  const lh = ((((268 - camEff + 540) % 360) + 360) % 360 - 180) * D;
  const lhFixedB = ((((138 - camEff - 90 + 540) % 360) + 360) % 360 - 180) * D;
  const ship = ((((nowMs / 1000) * 0.25 - camEff + 540) % 360 + 360) % 360 - 180) * D;

  // Moon fades in cleanly during late twilight & night (never a glaring white ball above the bright sunset sun)
  const moonElevVis = clamp((moon[1] + 0.06) / 0.18, 0, 1);
  const moonTwilight = clamp((-elDeg + 0.6) / 4.2, 0, 1);
  const moonLum = (0.04 + 1.38 * Math.max(night, moonTwilight * 0.58)) * moonTwilight * moonElevVis * (1 - 0.55 * s.rain);

  return {
    bow,
    lh,
    lhMode: s.lhMode,
    lhFixedB,
    ship,
    night2: clamp((-elDeg + 0.5) / 5.5, 0, 1),
    nightShade: clamp(s.nightShade, -1, 1),
    obj: [s.lhOn ? 1 : 0, s.shipOn ? 1 : 0, s.birdsOn ? 1 : 0],
    bolt: s.bolt,
    sun,
    sunL,
    sunD,
    moon,
    moonPh: ph,
    moonL: moonLum,
    exp: ex,
    pole,
    starRot,
    star: starTwilight * cloudClearFactor,
    elDeg,
    over,
    wdir: (90 - (s.windDir - camEff)) * D,
    cloud: s.cloud,
    cloudLow: s.cloudLow,
    cloudMid: s.cloudMid,
    cloudHigh: s.cloudHigh,
    wind: s.wind,
    rain: s.rain,
    fog: s.fog,
    flash: s.flash,
    sunsetStrength,
    sunsetPalette,
  };
}

export function skyAmbient(lut: Uint8Array): [number, number, number] {
  const o = ((LH - 1) * LW + Math.floor(LW / 2)) * 4;
  return [
    Math.pow(lut[o] / 255, 2) * 4,
    Math.pow(lut[o + 1] / 255, 2) * 4,
    Math.pow(lut[o + 2] / 255, 2) * 4,
  ];
}

export function makeLight(p: FrameParams, amb: [number, number, number], lut: Uint8Array): LightModel {
  const avg = (amb[0] + amb[1] + amb[2]) / 3;
  const d = clamp((avg - 0.004) / 0.056, 0, 1);
  const o = (2 * 64 + 32) * 4;
  const disp = (v: number) => Math.pow(clamp(v, 0, 1), 1 / 2.2);
  const hazeColor: [number, number, number] = [
    disp(Math.pow(lut[o] / 255, 2) * 4),
    disp(Math.pow(lut[o + 1] / 255, 2) * 4),
    disp(Math.pow(lut[o + 2] / 255, 2) * 4),
  ];
  return {
    dayF: d * d * (3 - 2 * d),
    night: p.night2,
    sun: p.sun,
    amb,
    sunL: p.sunL,
    hazeColor,
    sunsetWarm: p.sunsetPalette.cloudWarm,
    sunsetStrength: p.sunsetStrength,
  };
}

export function makeNrm(): Uint8Array {
  const n = 256;
  const h = new Float32Array(n * n);
  let s = 5;
  const rs = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let q = 0; q < 5; q++) {
    const g = 4 << q;
    const gr = new Float32Array(g * g);
    for (let i = 0; i < gr.length; i++) gr[i] = rs();
    const am = Math.pow(0.55, q);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * g;
        const fy = (y / n) * g;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const tx = fx - ix;
        const ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const x1 = (ix + 1) % g;
        const y1 = (iy + 1) % g;
        const a = gr[iy * g + ix];
        const b = gr[iy * g + x1];
        const cc = gr[y1 * g + ix];
        const d = gr[y1 * g + x1];
        h[y * n + x] += am * (a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy);
      }
    }
  }

  let mn = 1e9;
  let mx = -1e9;
  for (let i = 0; i < h.length; i++) {
    if (h[i] < mn) mn = h[i];
    if (h[i] > mx) mx = h[i];
  }
  const span = mx - mn || 1;
  for (let i = 0; i < h.length; i++) h[i] = (h[i] - mn) / span;

  const gx = new Float32Array(n * n);
  const gy = new Float32Array(n * n);
  let m = 1e-6;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      gx[i] = h[y * n + ((x + 1) & 255)] - h[y * n + ((x + 255) & 255)];
      gy[i] = h[((y + 1) & 255) * n + x] - h[((y + 255) & 255) * n + x];
      m = Math.max(m, Math.abs(gx[i]), Math.abs(gy[i]));
    }
  }
  const out = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    out[i * 4] = Math.round(128 + 127 * clamp(gx[i] / (m * 0.5), -1, 1));
    out[i * 4 + 1] = Math.round(128 + 127 * clamp(gy[i] / (m * 0.5), -1, 1));
    out[i * 4 + 2] = Math.round(h[i] * 255);
    out[i * 4 + 3] = Math.round(h[((((i >> 8) + 97) & 255) << 8) | ((i + 31) & 255)] * 255);
  }
  return out;
}
