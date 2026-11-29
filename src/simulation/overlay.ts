import { clamp, computeNormScale } from './atmosphere';
import type { GullState, LightModel, ShipId, ShipState } from './types';

type Vec3 = [number, number, number];

const V3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  norm: (a: Vec3): Vec3 => {
    const m = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / m, a[1] / m, a[2] / m];
  },
  lerp: (a: Vec3, b: Vec3, t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ],
};

function wrapRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function basis(psi: number, th: number, ph: number): { F: Vec3; R: Vec3; U: Vec3 } {
  const F: Vec3 = [Math.sin(psi) * Math.cos(th), Math.sin(th), Math.cos(psi) * Math.cos(th)];
  const R0: Vec3 = [Math.cos(psi), 0, -Math.sin(psi)];
  const U0 = V3.cross(F, R0);
  return {
    F,
    R: V3.add(V3.mul(R0, Math.cos(ph)), V3.mul(U0, -Math.sin(ph))),
    U: V3.add(V3.mul(U0, Math.cos(ph)), V3.mul(R0, Math.sin(ph))),
  };
}

function css(c: Vec3, a = 1): string {
  const r = Math.round(clamp(c[0], 0, 1) * 255);
  const g = Math.round(clamp(c[1], 0, 1) * 255);
  const b = Math.round(clamp(c[2], 0, 1) * 255);
  return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`;
}

function shadeColor(L: LightModel, albedo: Vec3, f: number): Vec3 {
  // Smoothly blend solar direct light with sky/sunset ambient so sunset colors stay natural & painterly
  const sunTint: Vec3 = [
    L.sunL[0] * (1 - L.sunsetStrength * 0.45) + L.sunsetWarm[0] * L.sunsetStrength * 0.36,
    L.sunL[1] * (1 - L.sunsetStrength * 0.45) + L.sunsetWarm[1] * L.sunsetStrength * 0.30,
    L.sunL[2] * (1 - L.sunsetStrength * 0.45) + L.sunsetWarm[2] * L.sunsetStrength * 0.28,
  ];
  const ambBoost = 2.0 + 0.5 * L.sunsetStrength;
  const moonFill: Vec3 = [0.08 * L.night, 0.12 * L.night, 0.21 * L.night];
  const lin: Vec3 = [
    albedo[0] * (L.amb[0] * ambBoost + sunTint[0] * f * 0.45 + moonFill[0] * (0.5 + 0.5 * f)),
    albedo[1] * (L.amb[1] * ambBoost + sunTint[1] * f * 0.45 + moonFill[1] * (0.5 + 0.5 * f)),
    albedo[2] * (L.amb[2] * ambBoost + sunTint[2] * f * 0.45 + moonFill[2] * (0.5 + 0.5 * f)),
  ];
  const disp = (x: number) => Math.pow((x * (2.2 * x + 0.04)) / (x * (2.15 * x + 0.58) + 0.14), 1 / 2.2);
  return [disp(Math.max(0, lin[0])), disp(Math.max(0, lin[1])), disp(Math.max(0, lin[2]))];
}

function applyHaze(L: LightModel, c: Vec3, k: number): Vec3 {
  return [
    c[0] + (L.hazeColor[0] - c[0]) * k,
    c[1] + (L.hazeColor[1] - c[1]) * k,
    c[2] + (L.hazeColor[2] - c[2]) * k,
  ];
}

function sampleSwellHeight(x: number, z: number, timeSec: number, wind: number, wdirRad: number): number {
  let h = 0;
  const S = 0.04 + 0.24 * wind;
  const speedScale = 0.45 + 0.55 * wind;
  for (let i = 0; i < 4; i++) {
    const k = 0.2 * Math.pow(1.5, i);
    const ang = wdirRad + Math.sin(i * 5.31) * 0.85;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const a = ((S * Math.pow(0.88, i)) / k) * 1.1;
    const th = k * (dx * x + dz * z) + Math.sqrt(9.8 * k) * timeSec * speedScale + i * 1.7;
    const e = Math.exp(Math.sin(th) - 1.0);
    h += a * (e - 0.4658);
  }
  return h;
}

export function createGull(): GullState {
  const z = 22 + Math.random() * 50;
  const g: GullState = {
    x: (Math.random() * 2 - 1) * z * 0.7,
    y: -2 + Math.random() * (0.3 * z + 2),
    z,
    psi: Math.random() * 6.28,
    th: 0,
    ph: 0,
    v: 8,
    fl: Math.random() * 6.28,
    A: 1,
    mode: 'flap',
    mt: 1 + Math.random() * 3,
    tx: 0,
    ty: 0,
    tz: 0,
    sc: 0.88 + Math.random() * 0.3,
    turn: 0,
    circ: Math.random() < 0.5 ? 1 : -1,
  };
  pickGullTarget(g);
  return g;
}

function pickGullTarget(b: GullState): void {
  const z = 20 + Math.random() * 70;
  b.tz = z;
  b.tx = (Math.random() * 2 - 1) * z * 0.8;
  b.ty = -2 + Math.random() * (0.3 * z + 2);
}

export function rotateGullWorld(b: GullState, d: number): void {
  const c = Math.cos(d);
  const s = Math.sin(d);
  const nx = b.x * c - b.z * s;
  const nz = b.x * s + b.z * c;
  b.x = nx;
  b.z = nz;
  const ntx = b.tx * c - b.tz * s;
  const ntz = b.tx * s + b.tz * c;
  b.tx = ntx;
  b.tz = ntz;
  b.psi = wrapRad(b.psi - d);
}

export function stepGull(b: GullState, dt: number): void {
  b.mt -= dt;
  if (b.mt <= 0) {
    if (b.mode === 'flap') {
      b.mode = Math.random() < 0.62 ? 'glide' : 'soar';
      b.mt = 3.5 + Math.random() * 4.5;
      b.circ = Math.random() < 0.5 ? 1 : -1;
    } else {
      b.mode = 'flap';
      b.mt = 2.2 + Math.random() * 2.8;
    }
  }
  const dx = b.tx - b.x;
  const dz = b.tz - b.z;
  if (Math.hypot(dx, dz) < 12 || b.z < 14) pickGullTarget(b);
  let da = wrapRad(Math.atan2(dx, dz) - b.psi);
  if (b.mode === 'soar') da = 0.32 * b.circ;
  const turn = clamp(da * 0.85, -0.52, 0.52);
  b.turn += (turn - b.turn) * Math.min(1, dt * 1.4);
  b.psi = wrapRad(b.psi + b.turn * dt);
  const vt = b.mode === 'flap' ? 8.8 : b.mode === 'glide' ? 7.8 : 6.6;
  b.v += (vt - b.v) * Math.min(1, dt * 0.6);
  const climb = clamp((b.ty - b.y) * 0.12, -3, 3) + (b.mode === 'soar' ? 0.45 : b.mode === 'flap' ? 0.28 : -0.48);
  b.th += (clamp(climb / b.v, -0.3, 0.3) - b.th) * dt * 1.4;
  b.x += Math.sin(b.psi) * b.v * dt * Math.cos(b.th);
  b.z += Math.cos(b.psi) * b.v * dt * Math.cos(b.th);
  b.y = Math.max(-3.6, b.y + Math.sin(b.th) * b.v * dt);
  b.ph += (clamp(b.turn * 1.15, -0.85, 0.85) - b.ph) * Math.min(1, dt * 2.2);
  const f = b.mode === 'flap' ? 2.8 + 0.45 * Math.sin(b.fl * 0.13 + b.sc * 7) : 0;
  b.fl += f * Math.PI * 2 * dt;
  b.A += ((b.mode === 'flap' ? 1 : 0) - b.A) * Math.min(1, dt * 2.5);
}

export function spawnShip(
  near: boolean,
  fast: boolean,
  shipId: ShipId = 'vingilot_large',
  wind = 0.22,
): ShipState {
  const dir = near ? 1 : Math.random() < 0.5 ? -1 : 1;
  const x0 = near ? -14 : -dir * (180 + Math.random() * 80);
  const z0 = near ? 86 : 220 + Math.random() * 100;
  const xt = near ? 44 : dir * (40 + Math.random() * 65);
  const zt = near ? 58 : 74 + Math.random() * 55;
  return {
    x: x0,
    z: z0,
    psi: Math.atan2(xt - x0, zt - z0),
    shipId,
    fast,
    bob: 0,
    pitch: 0,
    heel: 0,
    oarDeploy: wind < 0.18 ? 1 : 0,
    oarPhase: 0,
    curve: near ? -0.014 : dir * 0.015,
    wake: [],
    splashes: [],
    wakeT: 0,
    splashCooldown: 0,
  };
}

export function rotateShipWorld(s: ShipState, d: number): void {
  const c = Math.cos(d);
  const sn = Math.sin(d);
  const nx = s.x * c - s.z * sn;
  const nz = s.x * sn + s.z * c;
  s.x = nx;
  s.z = nz;
  s.psi = wrapRad(s.psi - d);
  for (const w of s.wake) {
    const wx = w.x * c - w.z * sn;
    const wz = w.x * sn + w.z * c;
    w.x = wx;
    w.z = wz;
  }
  for (const sp of s.splashes) {
    const sx = sp.x * c - sp.z * sn;
    const sz = sp.x * sn + sp.z * c;
    sp.x = sx;
    sp.z = sz;
  }
}

export function stepShip(
  s: ShipState,
  dt: number,
  nowSec: number,
  wind: number,
  windDir = 48,
  camEff = 259,
): void {
  // Nautical rule: under light wind or calm (< 18%), deploy oars & row; under steady wind, unship & stow inboard.
  const calmWind = wind < 0.18;
  const targetDeploy = calmWind ? 1 : 0;
  s.oarDeploy += (targetDeploy - s.oarDeploy) * Math.min(1, dt * 1.35);

  if (s.oarDeploy > 0.04) {
    const strokeSpeed = (s.fast ? 4.2 : 2.25) * (0.65 + 0.35 * s.oarDeploy);
    const prevSin = Math.sin(s.oarPhase);
    s.oarPhase = (s.oarPhase + strokeSpeed * dt) % (Math.PI * 2);
    const curSin = Math.sin(s.oarPhase);
    if (s.splashCooldown > 0) s.splashCooldown -= dt;
    if (calmWind && s.oarDeploy > 0.72 && prevSin <= 0.72 && curSin > 0.72 && s.splashCooldown <= 0) {
      s.splashCooldown = 0.65;
      const sinP = Math.sin(s.psi);
      const cosP = Math.cos(s.psi);
      const pairCount = s.shipId === 'vingilot_large' ? 3 : 1;
      for (let pIdx = 0; pIdx < pairCount; pIdx++) {
        const along = pairCount === 1 ? 0.5 : -3.0 + pIdx * 3.0;
        const lat = s.shipId === 'vingilot_large' ? 5.2 : 4.2;
        for (const side of [-1, 1]) {
          s.splashes.push({
            x: s.x + sinP * along + cosP * (side * lat),
            z: s.z + cosP * along - sinP * (side * lat),
            age: 0,
          });
        }
      }
      while (s.splashes.length > 28) s.splashes.shift();
    }
  }

  const sailSpeed = s.fast ? 12.5 : 3.6;
  const rowSpeed = s.fast ? 9.5 : 2.45;
  const windBlend = clamp((wind - 0.08) / 0.14, 0, 1);
  const speed = sailSpeed * windBlend + rowSpeed * (1 - windBlend) * (0.4 + 0.6 * s.oarDeploy);

  const wander = Math.sin(nowSec * 0.14) * 0.016;
  s.psi = wrapRad(s.psi + (s.curve + wander) * dt);

  const wdirRad = ((90 - (windDir - camEff)) * Math.PI) / 180;
  const sinP = Math.sin(s.psi);
  const cosP = Math.cos(s.psi);

  const hCenter = sampleSwellHeight(s.x, s.z, nowSec, wind, wdirRad);
  const hBow = sampleSwellHeight(s.x + sinP * 7.5, s.z + cosP * 7.5, nowSec, wind, wdirRad);
  const hStern = sampleSwellHeight(s.x - sinP * 7.5, s.z - cosP * 7.5, nowSec, wind, wdirRad);
  const hPort = sampleSwellHeight(s.x - cosP * 2.6, s.z + sinP * 2.6, nowSec, wind, wdirRad);
  const hStbd = sampleSwellHeight(s.x + cosP * 2.6, s.z - sinP * 2.6, nowSec, wind, wdirRad);

  const targetBob = hCenter * 0.9;
  const targetPitch = clamp(Math.atan2(hBow - hStern, 15.0) * 1.2, -0.2, 0.2);
  const waveRoll = clamp(Math.atan2(hPort - hStbd, 5.2) * 0.9, -0.18, 0.18);
  const targetHeel = (0.04 + wind * 0.11) * windBlend + waveRoll;

  const smooth = Math.min(1, dt * 4.5);
  s.bob += (targetBob - s.bob) * smooth;
  s.pitch += (targetPitch - s.pitch) * smooth;
  s.heel += (targetHeel - s.heel) * smooth;

  s.x += sinP * speed * dt;
  s.z += cosP * speed * dt;

  s.wakeT += dt;
  if (s.wakeT > (s.fast ? 0.08 : 0.16)) {
    s.wakeT = 0;
    const sternOff = s.shipId === 'vingilot_large' ? 7.8 : 5.4;
    s.wake.push({ x: s.x - sinP * sternOff, z: s.z - cosP * sternOff, age: 0 });
    if (s.wake.length > 44) s.wake.shift();
  }
  for (const w of s.wake) w.age += dt;
  for (let i = s.splashes.length - 1; i >= 0; i--) {
    s.splashes[i].age += dt;
    if (s.splashes[i].age > 2.4) s.splashes.splice(i, 1);
  }
}

export function renderOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  view: { tx: number; ty: number; pit: number; rl: number },
  L: LightModel,
  ship: ShipState | null,
  shipOn: boolean,
  _windDir: number,
  _wind: number,
  _camEff: number,
  _timeSec: number,
  birds: GullState[],
  birdsOn: boolean,
): void {
  ctx.clearRect(0, 0, W, H);
  const cRl = Math.cos(view.rl);
  const sRl = Math.sin(view.rl);
  const normBase = computeNormScale(W, H);
  const proj = (x: number, y: number, z: number): [number, number, number] => {
    const safeZ = Math.max(z, 2);
    const u = (1.15 * x) / safeZ - view.tx * 0.12;
    const v = (1.15 * y) / safeZ + 0.1 - view.ty * 0.12 - Math.tan(view.pit) * 1.15;
    return [W / 2 + (u * cRl + v * sRl) * normBase, H / 2 - (-u * sRl + v * cRl) * normBase, (1.15 / safeZ) * normBase];
  };

  if (ship && shipOn && ship.z > 14) {
    drawShipWakeAndSplashes(ctx, proj, ship, L);
  }
  if (birdsOn) {
    const sorted = birds.filter((b) => b.z > 9).sort((a, b) => b.z - a.z);
    for (const b of sorted) {
      drawGull(ctx, proj, b, L);
    }
  }
}

function drawGull(
  g: CanvasRenderingContext2D,
  proj: (x: number, y: number, z: number) => [number, number, number],
  b: GullState,
  L: LightModel,
): void {
  if (L.dayF < 0.02) return;
  const B = basis(b.psi, b.th, b.ph);
  const sc = b.sc;
  const P: Vec3 = [b.x, b.y, b.z];
  const A = b.A;
  const s = Math.sin(b.fl);
  const pt = (f: number, u: number, r: number): Vec3 =>
    V3.add(P, V3.add(V3.add(V3.mul(B.F, f * sc), V3.mul(B.U, u * sc)), V3.mul(B.R, r * sc)));
  const sh = (w: Vec3) => proj(w[0], w[1], w[2]);
  const hz = Math.min(0.5, b.z / 380);
  const bob = -0.035 * A * s;

  const wing = (side: number) => {
    const al = (1 - A) * 0.26 + A * (0.14 + 0.78 * s);
    const ah = (1 - A) * -0.1 + A * (0.12 + 1.0 * Math.sin(b.fl - 0.9));
    const sw1 = 0.28 + 0.1 * (1 - A);
    const sw2 = 0.55 - 0.25 * A * Math.max(0, s);
    const lh = 0.27 * (1 - 0.2 * A * Math.max(0, -s));
    const d1: Vec3 = [-Math.sin(sw1) * Math.cos(al), Math.sin(al), side * Math.cos(sw1) * Math.cos(al)];
    const d2: Vec3 = [-Math.sin(sw2) * Math.cos(ah), Math.sin(ah), side * Math.cos(sw2) * Math.cos(ah)];
    const S0: Vec3 = [0.06, 0.03 + bob, side * 0.05];
    const W0 = V3.add(S0, V3.mul(d1, 0.38));
    const T0 = V3.add(W0, V3.mul(d2, lh));
    const Sb: Vec3 = [S0[0] - 0.25, S0[1] - 0.012 - 0.04 * A * s, S0[2]];
    const Wb: Vec3 = [W0[0] - 0.17, W0[1] - 0.02 - 0.05 * A * s, W0[2]];
    const Tb: Vec3 = [T0[0] - 0.055, T0[1] - 0.01, T0[2]];
    const Mw = V3.lerp(S0, W0, 0.5);
    Mw[1] += 0.012;
    const nl = V3.norm([0, side * d1[2], -side * d1[1]]);
    const nW = V3.add(V3.add(V3.mul(B.U, nl[1]), V3.mul(B.R, nl[2])), V3.mul(B.F, nl[0]));
    const pts = [S0, Mw, W0, T0, Tb, Wb, Sb].map((p) => pt(p[0], p[1], p[2]));
    const c = V3.lerp(pts[0], pts[3], 0.5);
    return { pts, n: nW, depth: c[2], S: pts[0], T: pts[3] };
  };

  const wr = wing(1);
  const wl = wing(-1);
  const drawWing = (w: ReturnType<typeof wing>) => {
    const sp = w.pts.map(sh);
    const vis = V3.dot(w.n, V3.sub([0, 0, 0], w.pts[2])) > 0;
    const lam = Math.max(0, V3.dot(vis ? w.n : V3.mul(w.n, -1), L.sun));
    const base = vis ? shadeColor(L, [0.52, 0.57, 0.63], 0.35 + 0.65 * lam) : shadeColor(L, [0.95, 0.96, 0.97], 0.45 + 0.4 * lam);
    const dark = shadeColor(L, [0.05, 0.05, 0.06], 0.5);
    const a = sp[0];
    const t = sp[3];
    const gr = g.createLinearGradient(a[0], a[1], t[0], t[1]);
    gr.addColorStop(0, css(applyHaze(L, base, hz)));
    gr.addColorStop(0.62, css(applyHaze(L, base, hz)));
    gr.addColorStop(0.74, css(applyHaze(L, dark, hz)));
    gr.addColorStop(1, css(applyHaze(L, dark, hz)));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(sp[0][0], sp[0][1]);
    g.quadraticCurveTo(sp[1][0], sp[1][1], sp[2][0], sp[2][1]);
    g.lineTo(sp[3][0], sp[3][1]);
    g.lineTo(sp[4][0], sp[4][1]);
    g.quadraticCurveTo(sp[5][0], sp[5][1], sp[6][0], sp[6][1]);
    g.closePath();
    g.fill();
  };

  const drawBody = () => {
    const nose = sh(pt(0.24, 0.045 + bob, 0));
    const hd = sh(pt(0.15, 0.052 + bob, 0));
    const ch = sh(pt(0.05, -0.05 + bob, 0));
    const bk = sh(pt(0.02, 0.048 + bob, 0));
    const tl = sh(pt(-0.29, 0.015 + bob, 0));
    const wB = sh(pt(-0.27, 0.02 + bob, 0.055));
    const wB2 = sh(pt(-0.27, 0.02 + bob, -0.055));
    const scP = nose[2];

    const lam = clamp(0.4 + 0.6 * Math.max(0, V3.dot(B.U, L.sun)), 0, 1);
    const bodyCol = applyHaze(L, shadeColor(L, [0.95, 0.96, 0.98], lam), hz);
    const backCol = applyHaze(L, shadeColor(L, [0.56, 0.61, 0.67], lam), hz);
    const gr = g.createLinearGradient(bk[0], bk[1], ch[0], ch[1]);
    gr.addColorStop(0, css(backCol));
    gr.addColorStop(0.45, css(bodyCol));
    gr.addColorStop(1, css(bodyCol));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(tl[0], tl[1]);
    g.quadraticCurveTo(bk[0], bk[1], hd[0], hd[1]);
    g.quadraticCurveTo(ch[0], ch[1], tl[0], tl[1]);
    g.closePath();
    g.fill();

    g.fillStyle = css(bodyCol);
    g.beginPath();
    g.moveTo(tl[0], tl[1]);
    g.lineTo(wB[0], wB[1]);
    g.lineTo(wB2[0], wB2[1]);
    g.closePath();
    g.fill();

    g.strokeStyle = css(applyHaze(L, shadeColor(L, [0.95, 0.76, 0.14], 0.7), hz));
    g.lineWidth = Math.max(0.8, 0.018 * scP);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hd[0], hd[1]);
    g.lineTo(nose[0], nose[1]);
    g.stroke();
  };

  if (wr.depth > wl.depth) {
    drawWing(wr);
    drawBody();
    drawWing(wl);
  } else {
    drawWing(wl);
    drawBody();
    drawWing(wr);
  }
}

function drawShipWakeAndSplashes(
  g: CanvasRenderingContext2D,
  proj: (x: number, y: number, z: number) => [number, number, number],
  s: ShipState,
  L: LightModel,
): void {
  const B = basis(s.psi, s.pitch, s.heel);
  const pOrigin: Vec3 = [s.x, -4.45 + s.bob, s.z];
  const pt = (f: number, u: number, r: number): Vec3 =>
    V3.add(pOrigin, V3.add(V3.add(V3.mul(B.F, f), V3.mul(B.U, u)), V3.mul(B.R, r)));
  const sh = (w: Vec3) => proj(w[0], w[1], w[2]);
  const hz = clamp((s.z - 65) / 850, 0, 0.78);
  const scP = sh(pt(0, 0, 0))[2];
  const fc = applyHaze(L, shadeColor(L, [0.90, 0.94, 0.98], 0.65), hz);

  if (s.wake.length > 2) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 1; i < s.wake.length; i++) {
      const a = s.wake[i - 1];
      const b = s.wake[i];
      const life = Math.max(0, 1 - b.age / 9.5);
      const al = life * life * 0.22;
      if (al < 0.008) continue;
      const p1 = proj(a.x, -4.48, a.z);
      const p2 = proj(b.x, -4.48, b.z);
      g.strokeStyle = css(fc, al);
      g.lineWidth = Math.max(0.8, (0.5 + b.age * 0.26) * p2[2]);
      g.beginPath();
      g.moveTo(p1[0], p1[1]);
      g.lineTo(p2[0], p2[1]);
      g.stroke();
    }
    const bowF = s.shipId === 'vingilot_large' ? 8.8 : 6.0;
    const sideF = s.shipId === 'vingilot_large' ? 2.5 : 1.8;
    const sideR = s.shipId === 'vingilot_large' ? 2.4 : 1.9;
    const bowTip = sh(pt(bowF, -0.04, 0));
    const bowWakeL = sh(pt(sideF, -0.08, -sideR));
    const bowWakeR = sh(pt(sideF, -0.08, sideR));
    g.strokeStyle = css(fc, 0.24);
    g.lineWidth = Math.max(1, 0.2 * scP);
    g.beginPath();
    g.moveTo(bowWakeL[0], bowWakeL[1]);
    g.lineTo(bowTip[0], bowTip[1]);
    g.lineTo(bowWakeR[0], bowWakeR[1]);
    g.stroke();
    g.restore();
  }

  if (s.splashes.length > 0) {
    g.save();
    for (const sp of s.splashes) {
      const t = sp.age / 2.4;
      if (t >= 1) continue;
      const pC = proj(sp.x, -4.48 + s.bob * 0.6, sp.z);
      const radX = Math.max(1.2, (0.35 + t * 1.45) * pC[2]);
      const radY = Math.max(0.5, radX * 0.36);
      const alpha = (1 - t) * (1 - t) * 0.34;
      if (alpha < 0.01) continue;
      g.strokeStyle = css(fc, alpha);
      g.lineWidth = Math.max(0.7, 0.09 * pC[2]);
      g.beginPath();
      g.ellipse(pC[0], pC[1], radX, radY, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
}
