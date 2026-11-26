import { clamp } from './atmosphere';
import type { GullState, LightModel, ShipState } from './types';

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

export function spawnShip(near: boolean, fast: boolean): ShipState {
  const dir = near ? 1 : Math.random() < 0.5 ? -1 : 1;
  const x0 = near ? -64 : -dir * (180 + Math.random() * 80);
  const z0 = near ? 102 : 220 + Math.random() * 100;
  const xt = near ? 56 : dir * (40 + Math.random() * 65);
  const zt = near ? 54 : 74 + Math.random() * 55;
  return {
    x: x0,
    z: z0,
    psi: Math.atan2(xt - x0, zt - z0),
    fast,
    bob: 0,
    pitch: 0,
    heel: 0,
    curve: near ? -0.021 : dir * 0.015,
    wake: [],
    wakeT: 0,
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
}

export function stepShip(
  s: ShipState,
  dt: number,
  nowSec: number,
  wind: number,
  windDir = 48,
  camEff = 259,
): void {
  const speed = s.fast ? 12.5 : 3.6;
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

  const targetBob = hCenter * 0.90;
  const targetPitch = clamp(Math.atan2(hBow - hStern, 15.0) * 1.2, -0.20, 0.20);
  const waveRoll = clamp(Math.atan2(hPort - hStbd, 5.2) * 0.9, -0.18, 0.18);
  const targetHeel = 0.04 + wind * 0.11 + waveRoll;

  const smooth = Math.min(1, dt * 4.5);
  s.bob += (targetBob - s.bob) * smooth;
  s.pitch += (targetPitch - s.pitch) * smooth;
  s.heel += (targetHeel - s.heel) * smooth;

  s.x += sinP * speed * dt;
  s.z += cosP * speed * dt;

  s.wakeT += dt;
  if (s.wakeT > (s.fast ? 0.08 : 0.16)) {
    s.wakeT = 0;
    s.wake.push({ x: s.x - sinP * 8.6, z: s.z - cosP * 8.6, age: 0 });
    if (s.wake.length > 44) s.wake.shift();
  }
  for (const w of s.wake) w.age += dt;
}

export function renderOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  view: { tx: number; ty: number; pit: number; rl: number },
  L: LightModel,
  ship: ShipState | null,
  shipOn: boolean,
  windDir: number,
  wind: number,
  camEff: number,
  timeSec: number,
  birds: GullState[],
  birdsOn: boolean,
): void {
  ctx.clearRect(0, 0, W, H);
  const cRl = Math.cos(view.rl);
  const sRl = Math.sin(view.rl);
  const proj = (x: number, y: number, z: number): [number, number, number] => {
    const safeZ = Math.max(z, 2);
    const u = (1.15 * x) / safeZ - view.tx * 0.12;
    const v = (1.15 * y) / safeZ + 0.1 - view.ty * 0.12 - Math.tan(view.pit) * 1.15;
    return [W / 2 + (u * cRl + v * sRl) * H, H / 2 - (-u * sRl + v * cRl) * H, (1.15 / safeZ) * H];
  };

  if (ship && shipOn && ship.z > 14) {
    drawShip(ctx, proj, ship, L, windDir, wind, camEff, timeSec);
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

/**
 * Clean, realistic white & light-toned classic sailboat with interior deck cabin,
 * subtle crew figures (Galadriel slowly waving farewell, Gandalf, Elrond, Frodo),
 * and a smoothly animated billowing square Elven sail with the Star of Eärendil.
 */
function drawShip(
  g: CanvasRenderingContext2D,
  proj: (x: number, y: number, z: number) => [number, number, number],
  S: ShipState,
  L: LightModel,
  windDir: number,
  wind: number,
  camEff: number,
  timeSec: number,
): void {
  const B = basis(S.psi, S.pitch, S.heel);
  const P: Vec3 = [S.x, -4.45 + S.bob, S.z];
  const pt = (f: number, u: number, r: number): Vec3 =>
    V3.add(P, V3.add(V3.add(V3.mul(B.F, f), V3.mul(B.U, u)), V3.mul(B.R, r)));
  const sh = (w: Vec3) => proj(w[0], w[1], w[2]);
  const hz = clamp((S.z - 65) / 850, 0, 0.78);
  const wA = ((90 - (windDir - camEff)) * Math.PI) / 180;
  const Wd: Vec3 = [Math.cos(wA), 0, Math.sin(wA)];
  const bell = V3.dot(Wd, B.R) >= 0 ? 1 : -1;
  const nearSide = V3.dot(B.R, V3.sub([0, 0, 0], P)) > 0 ? 1 : -1;
  const scP = sh(pt(0, 0, 0))[2];

  // 1. Smooth natural wake ribbon & bow spray
  if (S.wake.length > 2) {
    const fc = applyHaze(L, shadeColor(L, [0.90, 0.94, 0.98], 0.65), hz);
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 1; i < S.wake.length; i++) {
      const a = S.wake[i - 1];
      const b = S.wake[i];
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
    const bowTip = sh(pt(9.6, -0.04, 0));
    const bowWakeL = sh(pt(3.0, -0.08, -2.6));
    const bowWakeR = sh(pt(3.0, -0.08, 2.6));
    g.strokeStyle = css(fc, 0.26);
    g.lineWidth = Math.max(1, 0.22 * scP);
    g.beginPath();
    g.moveTo(bowWakeL[0], bowWakeL[1]);
    g.lineTo(bowTip[0], bowTip[1]);
    g.lineTo(bowWakeR[0], bowWakeR[1]);
    g.stroke();
    g.restore();
  }

  // 2. Soft wave-broken water reflection
  {
    const reflCol = applyHaze(L, shadeColor(L, [0.92, 0.90, 0.87], 0.5), hz);
    for (let i = 0; i < 5; i++) {
      const uDepth = -0.55 - i * 1.25;
      const sway = Math.sin(timeSec * 2.4 + i * 1.3) * 0.55;
      const leftR = sh(pt(-5.2 + sway, uDepth, 0));
      const rightR = sh(pt(5.8 + sway, uDepth, 0));
      g.strokeStyle = css(reflCol, (1 - i / 5) * 0.11);
      g.lineWidth = Math.max(1, 0.34 * scP);
      g.beginPath();
      g.moveTo(leftR[0], leftR[1]);
      g.lineTo(rightR[0], rightR[1]);
      g.stroke();
    }
  }

  // Soft white & light-toned palette
  const sideLight = clamp(0.40 + 0.60 * Math.max(0, V3.dot(V3.mul(B.R, nearSide), L.sun)), 0.20, 1);
  const whiteTop = applyHaze(L, shadeColor(L, [0.95, 0.95, 0.93], sideLight), hz);
  const whiteMid = applyHaze(L, shadeColor(L, [0.85, 0.86, 0.86], sideLight * 0.82), hz);
  const whiteShade = applyHaze(L, shadeColor(L, [0.64, 0.67, 0.72], 0.55), hz);
  const deckOak = applyHaze(L, shadeColor(L, [0.80, 0.73, 0.62], 0.72), hz);
  const teakTrim = applyHaze(L, shadeColor(L, [0.64, 0.51, 0.37], sideLight), hz);

  // 3. Clean Classic White Clipper Hull & Pale-Oak Deck
  const bow = sh(pt(9.6, 1.55, 0));
  const bowW = sh(pt(7.6, -0.30, 0));
  const sprit = sh(pt(13.2, 2.30, 0));
  const stern = sh(pt(-8.4, 1.50, 0));
  const sternW = sh(pt(-7.5, -0.30, 0));
  const sideM = sh(pt(0.4, 1.12, nearSide * 2.25));
  const sideW = sh(pt(0.4, -0.35, nearSide * 1.85));
  const farM = sh(pt(0.4, 1.12, -nearSide * 2.25));

  // Smooth curved white hull
  const hg = g.createLinearGradient(sideM[0], sideM[1], sideW[0], sideW[1]);
  hg.addColorStop(0, css(whiteTop));
  hg.addColorStop(0.6, css(whiteMid));
  hg.addColorStop(1, css(whiteShade));
  g.fillStyle = hg;
  g.beginPath();
  g.moveTo(stern[0], stern[1]);
  g.quadraticCurveTo(sideM[0], sideM[1], bow[0], bow[1]);
  g.lineTo(bowW[0], bowW[1]);
  g.quadraticCurveTo(sideW[0], sideW[1], sternW[0], sternW[1]);
  g.closePath();
  g.fill();

  // Subtle boot-top stripe & teak sheer rail
  const railA = sh(pt(-8.2, 1.44, nearSide * 0.1));
  const railM = sh(pt(0.4, 1.07, nearSide * 2.22));
  const railB = sh(pt(9.3, 1.48, nearSide * 0.1));
  g.strokeStyle = css(teakTrim, 0.85);
  g.lineWidth = Math.max(0.8, 0.12 * scP);
  g.beginPath();
  g.moveTo(railA[0], railA[1]);
  g.quadraticCurveTo(railM[0], railM[1], railB[0], railB[1]);
  g.stroke();

  // Open light-oak deck
  g.fillStyle = css(deckOak);
  g.beginPath();
  g.moveTo(stern[0], stern[1]);
  g.quadraticCurveTo(sideM[0], sideM[1], bow[0], bow[1]);
  g.quadraticCurveTo(farM[0], farM[1], stern[0], stern[1]);
  g.closePath();
  g.fill();

  // 4. Clean Low-Profile White Deck Cabin ("внутри на палубе помещения")
  {
    const cF1 = -5.6;
    const cF2 = -1.4;
    const cSide = nearSide * 1.25;
    const w00 = sh(pt(cF1, 1.28, cSide));
    const w10 = sh(pt(cF2, 1.22, cSide));
    const w11 = sh(pt(cF2, 2.35, cSide * 0.88));
    const w01 = sh(pt(cF1, 2.45, cSide * 0.88));
    const roofPeakA = sh(pt(cF1 + 0.2, 2.72, 0));
    const roofPeakB = sh(pt(cF2 - 0.2, 2.62, 0));
    const roofFarA = sh(pt(cF1, 2.42, -cSide * 0.85));
    const roofFarB = sh(pt(cF2, 2.32, -cSide * 0.85));

    // Cabin side
    g.fillStyle = css(whiteMid);
    g.beginPath();
    g.moveTo(w00[0], w00[1]);
    g.lineTo(w10[0], w10[1]);
    g.lineTo(w11[0], w11[1]);
    g.lineTo(w01[0], w01[1]);
    g.closePath();
    g.fill();

    // Smooth white coachroof
    g.fillStyle = css(whiteTop);
    g.beginPath();
    g.moveTo(w01[0], w01[1]);
    g.quadraticCurveTo(roofPeakA[0], roofPeakA[1], roofFarA[0], roofFarA[1]);
    g.lineTo(roofFarB[0], roofFarB[1]);
    g.quadraticCurveTo(roofPeakB[0], roofPeakB[1], w11[0], w11[1]);
    g.closePath();
    g.fill();

    // Subtle cabin portholes (softly warm-lit at dusk & night)
    const portGlow = L.night > 0.08 ? clamp(0.45 + 0.5 * L.night, 0.45, 0.95) : 0.45;
    const portCol: Vec3 = L.night > 0.08 ? [1.0, 0.84, 0.48] : [0.22, 0.30, 0.40];
    for (let i = 0; i < 3; i++) {
      const pPos = sh(pt(cF1 + 0.85 + i * 1.25, 1.85, cSide * 0.93));
      const pRad = Math.max(0.9, 0.22 * scP);
      g.fillStyle = css(portCol, portGlow);
      g.beginPath();
      g.arc(pPos[0], pPos[1], pRad, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = css(teakTrim, 0.7);
      g.lineWidth = Math.max(0.4, 0.05 * scP);
      g.stroke();
    }

    // Forward cabin bulkhead & doorway
    const fL = sh(pt(cF2, 1.22, cSide));
    const fR = sh(pt(cF2, 1.22, -cSide * 0.88));
    const fTR = sh(pt(cF2, 2.32, -cSide * 0.85));
    const fTL = sh(pt(cF2, 2.35, cSide * 0.88));
    g.fillStyle = css(whiteShade);
    g.beginPath();
    g.moveTo(fL[0], fL[1]);
    g.lineTo(fR[0], fR[1]);
    g.lineTo(fTR[0], fTR[1]);
    g.quadraticCurveTo(roofPeakB[0], roofPeakB[1], fTL[0], fTL[1]);
    g.closePath();
    g.fill();
  }

  // 5. Subtle Crew & Fellowship Figures on Deck (Galadriel slowly waving, Frodo, Gandalf, Elrond)
  const charVis = clamp((225 - S.z) / 85, 0, 1);
  if (charVis > 0.04) {
    drawFellowshipFigures(g, pt, sh, B, L, hz, scP, timeSec, nearSide, charVis);
  }

  // 6. Slender Bowsprit, White Mast, Angled Yardarm & Rigging Stays
  g.strokeStyle = css(teakTrim);
  g.lineWidth = Math.max(1.0, 0.16 * scP);
  g.beginPath();
  g.moveTo(bow[0], bow[1]);
  g.lineTo(sprit[0], sprit[1]);
  g.stroke();

  const mastX = 0.0;
  const mastBase = sh(pt(mastX, 1.2, 0));
  const mastTop = sh(pt(mastX, 18.8, 0));
  const yardY = 15.2;
  const yardSpan = 5.6;
  const yardYaw = 0.56 * bell;
  const yardDir = V3.norm(V3.add(V3.mul(B.R, Math.cos(yardYaw)), V3.mul(B.F, Math.sin(yardYaw))));
  const sailNormal = V3.norm(V3.sub(V3.mul(B.F, Math.cos(yardYaw)), V3.mul(B.R, Math.sin(yardYaw))));
  const yardRoot = pt(mastX, yardY, 0);
  const yardL = sh(V3.add(yardRoot, V3.add(V3.mul(yardDir, -yardSpan), V3.mul(B.U, -0.25))));
  const yardR = sh(V3.add(yardRoot, V3.add(V3.mul(yardDir, yardSpan), V3.mul(B.U, 0.25))));

  g.strokeStyle = css(whiteMid, 0.52);
  g.lineWidth = Math.max(0.5, 0.055 * scP);
  g.beginPath();
  g.moveTo(mastTop[0], mastTop[1]);
  g.lineTo(sprit[0], sprit[1]);
  g.moveTo(mastTop[0], mastTop[1]);
  g.lineTo(stern[0], stern[1]);
  g.moveTo(mastTop[0], mastTop[1]);
  g.lineTo(yardL[0], yardL[1]);
  g.moveTo(mastTop[0], mastTop[1]);
  g.lineTo(yardR[0], yardR[1]);
  g.stroke();

  g.strokeStyle = css(teakTrim);
  g.lineWidth = Math.max(1.2, 0.22 * scP);
  g.beginPath();
  g.moveTo(mastBase[0], mastBase[1]);
  g.lineTo(mastTop[0], mastTop[1]);
  g.moveTo(yardL[0], yardL[1]);
  g.lineTo(yardR[0], yardR[1]);
  g.stroke();

  // Fluttering pennant at masthead
  {
    const penCol = applyHaze(L, shadeColor(L, [0.95, 0.96, 0.99], 0.82), hz);
    const pPts: [number, number, number][] = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const wave = Math.sin(timeSec * 4.5 - t * 4.5) * (0.18 + wind * 0.42) * t;
      pPts.push(sh(pt(mastX - t * 3.6, 18.75 + wave * 0.4 - t * 0.25, bell * (0.2 * t + wave))));
    }
    g.strokeStyle = css(penCol, 0.9);
    g.lineWidth = Math.max(0.9, 0.18 * scP);
    g.beginPath();
    g.moveTo(pPts[0][0], pPts[0][1]);
    for (let i = 1; i < pPts.length; i++) g.lineTo(pPts[i][0], pPts[i][1]);
    g.stroke();
  }

  // 7. Smooth Continuously Animated Billowing Sail (ZERO wireframe grid lines!) + Star of Eärendil
  {
    const gust = 0.86 + 0.18 * Math.sin(timeSec * 1.45) + 0.08 * Math.sin(timeSec * 2.8);
    const bellyMax = (2.45 + wind * 2.15) * gust;

    const sail3D = (u: number, v: number): Vec3 => {
      const span = 1.0 + 0.06 * v;
      const archFoot = (1 - u * u) * 1.25 * v * v;
      const dropU = yardY + u * 0.25 * (1 - v) - v * 10.6 + archFoot;
      const ripple =
        Math.sin(timeSec * 2.6 - u * 2.8 - v * 2.4) * (0.15 + wind * 0.35) * v * (0.35 + 0.65 * Math.sin(Math.PI * ((u + 1) * 0.5)));
      const bellyProfile =
        Math.sin(Math.PI * clamp(0.08 + 0.84 * ((u + 1) * 0.5), 0, 1)) *
        Math.pow(Math.sin(Math.PI * clamp(0.06 + 0.86 * v, 0, 1)), 0.78);
      const outDist = bellyMax * bellyProfile + ripple;
      const baseAlongYard = V3.add(pt(mastX, dropU, 0), V3.mul(yardDir, u * yardSpan * span));
      return V3.add(baseAlongYard, V3.mul(sailNormal, outDist));
    };

    const sailN = V3.norm(V3.add(sailNormal, V3.mul(B.R, 0.2)));
    const sailLam = Math.abs(V3.dot(sailN, L.sun)) * 0.65 + 0.35;
    const sunThrough =
      Math.pow(Math.max(0, V3.dot(V3.norm(P), L.sun)), 2) * (0.30 + 0.40 * L.sunsetStrength);
    const sailLit = applyHaze(L, shadeColor(L, [0.97, 0.95, 0.90], sailLam + sunThrough), hz);
    const sailBellyHighlight = applyHaze(L, shadeColor(L, [0.99, 0.97, 0.93], Math.min(1.25, sailLam + 0.22 + sunThrough)), hz);
    const sailShadow = applyHaze(L, shadeColor(L, [0.74, 0.74, 0.75], sailLam * 0.72), hz);

    // Build smooth 10-step boundary curve around all 4 edges (zero faceted polygons!)
    const topPts: [number, number, number][] = [];
    const rightPts: [number, number, number][] = [];
    const botPts: [number, number, number][] = [];
    const leftPts: [number, number, number][] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) topPts.push(sh(sail3D(-1 + (2 * i) / steps, 0)));
    for (let i = 1; i <= steps; i++) rightPts.push(sh(sail3D(1, i / steps)));
    for (let i = steps - 1; i >= 0; i--) botPts.push(sh(sail3D(-1 + (2 * i) / steps, 1)));
    for (let i = steps - 1; i >= 1; i--) leftPts.push(sh(sail3D(-1, i / steps)));

    const crestP = sh(sail3D(0.0, 0.55));
    const cornerTL = topPts[0];
    const cornerBR = rightPts[rightPts.length - 1];
    const sGr = g.createLinearGradient(cornerTL[0], cornerTL[1], cornerBR[0], cornerBR[1]);
    sGr.addColorStop(0, css(sailLit));
    sGr.addColorStop(0.42 + 0.06 * Math.sin(timeSec * 2.2), css(sailBellyHighlight));
    sGr.addColorStop(1, css(sailShadow));

    g.fillStyle = sGr;
    g.beginPath();
    g.moveTo(topPts[0][0], topPts[0][1]);
    for (let i = 1; i < topPts.length; i++) g.lineTo(topPts[i][0], topPts[i][1]);
    for (const p of rightPts) g.lineTo(p[0], p[1]);
    for (const p of botPts) g.lineTo(p[0], p[1]);
    for (const p of leftPts) g.lineTo(p[0], p[1]);
    g.closePath();
    g.fill();

    // Soft wind-fold shadow along belly curve (smooth radial shading that moves as sail breathes)
    const foldRad = Math.max(4, Math.hypot(cornerBR[0] - cornerTL[0], cornerBR[1] - cornerTL[1]) * 0.45);
    const foldG = g.createRadialGradient(crestP[0], crestP[1], foldRad * 0.1, crestP[0], crestP[1], foldRad);
    foldG.addColorStop(0, css(sailBellyHighlight, 0.25));
    foldG.addColorStop(1, css(sailShadow, 0));
    g.fillStyle = foldG;
    g.fill();

    // Blue Diamond & 8-Pointed Star of Eärendil Emblem synced with animated sail center
    const emBlue = applyHaze(L, shadeColor(L, [0.15, 0.36, 0.72], sailLam * 0.9), hz);
    const emSky = applyHaze(L, shadeColor(L, [0.30, 0.56, 0.86], sailLam), hz);
    const starWhite = applyHaze(L, shadeColor(L, [0.98, 0.97, 0.93], Math.max(0.7, sailLam)), hz);
    const starGold = applyHaze(L, shadeColor(L, [0.94, 0.82, 0.46], Math.max(0.7, sailLam)), hz);

    const uc = 0.08;
    const vc = 0.44;
    const eC = sh(sail3D(uc, vc));
    const eU = sh(sail3D(uc, vc - 0.28));
    const eD = sh(sail3D(uc, vc + 0.28));
    const eL = sh(sail3D(uc - 0.34, vc));
    const eR = sh(sail3D(uc + 0.34, vc));

    g.fillStyle = css(emBlue, 0.92);
    g.beginPath();
    g.moveTo(eU[0], eU[1]);
    g.lineTo(eR[0], eR[1]);
    g.lineTo(eD[0], eD[1]);
    g.lineTo(eL[0], eL[1]);
    g.closePath();
    g.fill();

    const axX: [number, number] = [(eR[0] - eL[0]) * 0.5, (eR[1] - eL[1]) * 0.5];
    const axY: [number, number] = [(eU[0] - eD[0]) * 0.5, (eU[1] - eD[1]) * 0.5];
    const medSpan = Math.hypot(axX[0], axX[1]);
    if (medSpan > 2.2) {
      g.fillStyle = css(emSky, 0.94);
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const px = eC[0] + axX[0] * 0.52 * Math.cos(ang) + axY[0] * 0.56 * Math.sin(ang);
        const py = eC[1] + axX[1] * 0.52 * Math.cos(ang) + axY[1] * 0.56 * Math.sin(ang);
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();

      g.fillStyle = css(starWhite, 0.96);
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        const rad = k % 2 === 0 ? (k % 4 === 0 ? 0.48 : 0.40) : 0.13;
        const px = eC[0] + axX[0] * rad * Math.cos(ang) + axY[0] * rad * 1.06 * Math.sin(ang);
        const py = eC[1] + axX[1] * rad * Math.cos(ang) + axY[1] * rad * 1.06 * Math.sin(ang);
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();

      g.fillStyle = css(starGold, 0.96);
      g.beginPath();
      g.arc(eC[0], eC[1], Math.max(0.7, medSpan * 0.10), 0, Math.PI * 2);
      g.fill();
    }
  }

  // 8. Soft subtle masthead & cabin lantern at night
  if (L.night > 0.12) {
    const sternLantern = sh(pt(-8.2, 2.1, 0));
    const rad = Math.max(1.6, 0.5 * scP);
    const rg = g.createRadialGradient(sternLantern[0], sternLantern[1], 0, sternLantern[0], sternLantern[1], rad * 2.6);
    rg.addColorStop(0, `rgba(255,228,162,${0.82 * L.night})`);
    rg.addColorStop(0.45, `rgba(255,188,105,${0.25 * L.night})`);
    rg.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(sternLantern[0], sternLantern[1], rad * 2.6, 0, Math.PI * 2);
    g.fill();
  }
}

function drawFellowshipFigures(
  g: CanvasRenderingContext2D,
  pt: (f: number, u: number, r: number) => Vec3,
  sh: (w: Vec3) => [number, number, number],
  B: { F: Vec3; R: Vec3; U: Vec3 },
  L: LightModel,
  hz: number,
  scP: number,
  timeSec: number,
  nearSide: number,
  visAlpha: number,
): void {
  const railR = nearSide * 1.05;
  const figBaseU = 1.25;
  const sunF = clamp(0.45 + 0.55 * Math.max(0, V3.dot(B.U, L.sun)), 0.3, 1);

  const drawPerson = (
    fPos: number,
    uOffset: number,
    rPos: number,
    height: number,
    shoulderW: number,
    robeCol: Vec3,
    hairCol: Vec3,
    opts?: {
      waveArm?: boolean;
      wizardHat?: boolean;
      staff?: boolean;
    },
  ) => {
    const baseU = figBaseU + uOffset;
    const shL = sh(pt(fPos - shoulderW, baseU + height * 0.78, rPos));
    const shR = sh(pt(fPos + shoulderW, baseU + height * 0.78, rPos));
    const neck = sh(pt(fPos, baseU + height * 0.85, rPos));
    const head = sh(pt(fPos, baseU + height * 0.93, rPos));
    const hemL = sh(pt(fPos - shoulderW * 1.28, baseU, rPos));
    const hemR = sh(pt(fPos + shoulderW * 1.28, baseU, rPos));

    const col = applyHaze(L, shadeColor(L, robeCol, sunF), hz);
    const colDark = applyHaze(L, shadeColor(L, robeCol, sunF * 0.62), hz);
    const hCol = applyHaze(L, shadeColor(L, hairCol, sunF), hz);

    const rg = g.createLinearGradient(shR[0], shR[1], hemL[0], hemL[1]);
    rg.addColorStop(0, css(col, visAlpha));
    rg.addColorStop(1, css(colDark, visAlpha));
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(hemL[0], hemL[1]);
    g.lineTo(shL[0], shL[1]);
    g.lineTo(neck[0], neck[1]);
    g.lineTo(shR[0], shR[1]);
    g.lineTo(hemR[0], hemR[1]);
    g.closePath();
    g.fill();

    const headR = Math.max(0.8, height * 0.068 * scP);
    g.fillStyle = css(hCol, visAlpha);
    g.beginPath();
    g.arc(head[0], head[1], headR, 0, Math.PI * 2);
    g.fill();

    if (opts?.waveArm) {
      const wavePhase = Math.sin(timeSec * 1.15);
      const elbow = sh(pt(fPos + shoulderW * 1.35, baseU + height * 0.92 + wavePhase * 0.07, rPos + nearSide * 0.14));
      const hand = sh(pt(fPos + shoulderW * 1.15 + wavePhase * 0.22, baseU + height * 1.16 + wavePhase * 0.05, rPos + nearSide * 0.22));
      g.strokeStyle = css(col, visAlpha);
      g.lineWidth = Math.max(0.8, 0.10 * scP);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(shR[0], shR[1]);
      g.lineTo(elbow[0], elbow[1]);
      g.lineTo(hand[0], hand[1]);
      g.stroke();
    }

    if (opts?.wizardHat) {
      const brimL = sh(pt(fPos - shoulderW * 1.0, baseU + height * 0.96, rPos));
      const brimR = sh(pt(fPos + shoulderW * 1.0, baseU + height * 0.96, rPos));
      const tip = sh(pt(fPos - shoulderW * 0.2, baseU + height * 1.25, rPos));
      g.fillStyle = css(col, visAlpha);
      g.beginPath();
      g.moveTo(brimL[0], brimL[1]);
      g.lineTo(tip[0], tip[1]);
      g.lineTo(brimR[0], brimR[1]);
      g.closePath();
      g.fill();
    }

    if (opts?.staff) {
      const stB = sh(pt(fPos + shoulderW * 1.2, baseU, rPos + nearSide * 0.08));
      const stT = sh(pt(fPos + shoulderW * 1.4, baseU + height * 1.12, rPos + nearSide * 0.10));
      const staffCol = applyHaze(L, shadeColor(L, [0.82, 0.78, 0.66], 0.7), hz);
      g.strokeStyle = css(staffCol, visAlpha);
      g.lineWidth = Math.max(0.7, 0.07 * scP);
      g.beginPath();
      g.moveTo(stB[0], stB[1]);
      g.lineTo(stT[0], stT[1]);
      g.stroke();
    }
  };

  // Galadriel on foredeck, slowly waving farewell
  drawPerson(4.8, 0.08, railR * 0.85, 1.72, 0.20, [0.97, 0.97, 0.99], [0.95, 0.82, 0.46], {
    waveArm: true,
  });

  // Frodo beside Galadriel & Gandalf
  drawPerson(3.85, 0.06, railR * 0.80, 1.12, 0.15, [0.34, 0.42, 0.28], [0.24, 0.18, 0.13]);

  // Gandalf near the foredeck rail
  drawPerson(2.8, 0.05, railR * 0.76, 1.82, 0.23, [0.80, 0.82, 0.85], [0.92, 0.93, 0.95], {
    wizardHat: true,
    staff: true,
  });

  // Elrond aft behind the deck cabin
  drawPerson(-6.8, 0.12, railR * 0.75, 1.74, 0.20, [0.20, 0.32, 0.56], [0.20, 0.19, 0.24]);
}
