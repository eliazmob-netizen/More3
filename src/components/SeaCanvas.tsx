import { useEffect, useRef, useState } from 'react';
import {
  bakeRow,
  clamp,
  computeNormScale,
  computeSingleScreenLutHalfAz,
  doyNow,
  frameParams,
  hoursNow,
  LH,
  LW,
  makeLight,
  makeNrm,
  skyAmbient,
  wrapDeg,
} from '../simulation/atmosphere';
import {
  createGull,
  renderOverlay,
  rotateGullWorld,
  rotateShipWorld,
  spawnShip,
  stepGull,
  stepShip,
} from '../simulation/overlay';
import { GLASS_FRAGMENT_SHADER, SCENE_FRAGMENT_SHADER, VERTEX_SHADER } from '../simulation/shaders';
import {
  SHIP_CATALOG,
  type FpsStats,
  type FrameParams,
  type GullState,
  type LightModel,
  type SeaState,
  type ShipId,
  type ShipRotationMode,
  type ShipState,
  type SunsetPalette,
} from '../simulation/types';
import { VingilotRenderer } from '../simulation/vingilotRenderer';

interface SeaCanvasProps {
  seaState: SeaState;
  exploreLook: { yaw: number; pitch: number };
  timeRevision: number;
  spawnShipRequest: number;
  onDragLook: (dxDeg: number, dyDeg: number) => void;
  onDoubleTapReset: () => void;
  onTelemetry: (stats: FpsStats, elDeg: number, simHours: number, palette: SunsetPalette) => void;
}

export function SeaCanvas({
  seaState,
  exploreLook,
  timeRevision,
  spawnShipRequest,
  onDragLook,
  onDoubleTapReset,
  onTelemetry,
}: SeaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [glError, setGlError] = useState<string | null>(null);

  const stateRef = useRef(seaState);
  stateRef.current = seaState;
  const exploreRef = useRef(exploreLook);
  exploreRef.current = exploreLook;
  const timeRevRef = useRef(timeRevision);
  const spawnRef = useRef(spawnShipRequest);
  const callbacksRef = useRef({ onDragLook, onDoubleTapReset, onTelemetry });
  callbacksRef.current = { onDragLook, onDoubleTapReset, onTelemetry };

  const tiltTargetRef = useRef({ tx: 0, ty: 0 });
  const gyroRef = useRef({ yawG: 0, pitG: 0, roll: 0, head0: null as number | null });

  useEffect(() => {
    const handleOri = (e: DeviceOrientationEvent) => {
      const s = stateRef.current;
      if (e.gamma == null || e.beta == null) return;
      if (!s.gyroMode) {
        tiltTargetRef.current.tx = clamp(e.gamma / 35, -1, 1);
        tiltTargetRef.current.ty = clamp((e.beta - 50) / 35, -1, 1);
        return;
      }
      if (e.alpha == null) return;
      const D = Math.PI / 180;
      const a = e.alpha * D;
      const b = e.beta * D;
      const g = e.gamma * D;
      const E = -Math.sin(g) * Math.cos(a) - Math.cos(g) * Math.sin(b) * Math.sin(a);
      const N = -Math.sin(g) * Math.sin(a) + Math.cos(g) * Math.sin(b) * Math.cos(a);
      const Up = -Math.cos(g) * Math.cos(b);
      const hd = Math.atan2(E, N) / D;
      if (gyroRef.current.head0 === null) gyroRef.current.head0 = hd;
      const tg = wrapDeg(hd - gyroRef.current.head0);
      gyroRef.current.yawG += wrapDeg(tg - gyroRef.current.yawG) * 0.18;
      gyroRef.current.pitG += (clamp(Math.asin(clamp(Up, -1, 1)) / D, -35, 35) - gyroRef.current.pitG) * 0.18;
      gyroRef.current.roll += ((Math.abs(b) > 0.7 ? -e.gamma : 0) - gyroRef.current.roll) * 0.18;
    };

    window.addEventListener('deviceorientation', handleOri);
    return () => window.removeEventListener('deviceorientation', handleOri);
  }, []);

  useEffect(() => {
    if (!seaState.gyroMode) {
      gyroRef.current = { yawG: 0, pitG: 0, roll: 0, head0: null };
    }
  }, [seaState.gyroMode]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    let gl: WebGLRenderingContext | null = null;
    let p1: WebGLProgram | null = null;
    let p2: WebGLProgram | null = null;
    let lutTex: WebGLTexture | null = null;
    let fbTex: WebGLTexture | null = null;
    let ovTex: WebGLTexture | null = null;
    let nrmTex: WebGLTexture | null = null;
    let fbo: WebGLFramebuffer | null = null;
    let vbo: WebGLBuffer | null = null;
    let u1: Record<string, WebGLUniformLocation | null> = {};
    let u2: Record<string, WebGLUniformLocation | null> = {};

    let shipRenderer: VingilotRenderer | null = null;
    let ready = false;
    let lost = false;
    let rafId = 0;
    let sw = 2;
    let sh = 2;
    const isMobile = /Mobi|Android/i.test(navigator.userAgent);
    let qs = isMobile ? 0.68 : 0.88;
    let cap = 60;
    let bench = 0;
    let ema = 16.6;
    let smoothedDs = 1 / 60;
    let smoothTimeSec = 0;
    let fr = 0;
    let lastF = 0;
    let lutT = -9999;
    let stT = -9999;
    let lastCamEff = -999;
    let lastOvCam: number | null = null;
    let lastTimeRev = timeRevRef.current;
    let lastQualityMode = stateRef.current.qualityMode;
    let lastSelectedShipId = stateRef.current.selectedShipId;
    let lastShipRotationMode = stateRef.current.shipRotationMode;
    let lastSpawnSeen = spawnRef.current;
    let simHours = stateRef.current.t;
    let flash = 0;
    let bolt = 0.5;
    const tilt = { x: 0, y: 0 };

    const lutBuf = new Uint8Array(LW * LH * 4);
    const bk = {
      buf: new Uint8Array(LW * LH * 4),
      row: LH,
      p: null as FrameParams | null,
      sun: null as [number, number, number] | null,
      ex: 1,
      halfAz: 1.6,
      amb: [0.1, 0.1, 0.1] as [number, number, number],
    };
    let activeHalfAz = 1.6;
    let curParams: FrameParams | null = null;
    let lightModel: LightModel | null = null;

    const pickShipId = (mode: ShipRotationMode, selectedId: ShipId): ShipId => {
      if (mode === 'random_all') {
        return SHIP_CATALOG[Math.floor(Math.random() * SHIP_CATALOG.length)].id;
      }
      return selectedId;
    };

    const ovCanvas = document.createElement('canvas');
    const ovCtx = ovCanvas.getContext('2d');
    const birds: GullState[] = Array.from({ length: 6 }, () => createGull());
    let ship: ShipState | null = stateRef.current.shipOn
      ? spawnShip(
          true,
          stateRef.current.fastShip,
          pickShipId(stateRef.current.shipRotationMode, stateRef.current.selectedShipId),
          stateRef.current.wind,
        )
      : null;
    let nextAutoShipMs = performance.now() + 35_000;
    let ovClearedEmpty = false;

    const applyQuality = (qm: SeaState['qualityMode']) => {
      cap = qm === 'eco' ? 30 : 120;
      qs = qm === 'max' ? 1.0 : qm === 'eco' ? 0.5 : isMobile ? 0.68 : 0.88;
      bench = qm === 'auto' ? 0 : 9;
      ema = qm === 'eco' ? 33.3 : 16.6;
    };

    const resizeSceneBuffers = () => {
      if (!cv) return;
      sw = Math.max(2, Math.round(cv.width * qs));
      sh = Math.max(2, Math.round(cv.height * qs));
      ovCanvas.width = cv.width;
      ovCanvas.height = cv.height;
      if (ready && gl && fbTex && fbo) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fbTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    };

    const resizeCanvas = () => {
      if (!cv) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cv.width = Math.max(2, Math.round(window.innerWidth * dpr));
      cv.height = Math.max(2, Math.round(window.innerHeight * dpr));
      resizeSceneBuffers();
    };

    const bakeStart = (p: FrameParams, halfAz: number) => {
      bk.p = p;
      bk.row = 0;
      bk.sun = [...p.sun] as [number, number, number];
      bk.ex = p.exp;
      bk.halfAz = halfAz;
    };

    const bakeSlice = (budgetMs: number) => {
      if (bk.row >= LH || !bk.p || !gl || !lutTex) return;
      const t0 = performance.now();
      while (bk.row < LH && performance.now() - t0 < budgetMs) {
        bakeRow(bk.p.sun, bk.p.exp, bk.buf, bk.row, bk.halfAz);
        bk.row++;
      }
      if (bk.row >= LH) {
        lutBuf.set(bk.buf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, lutTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, LW, LH, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutBuf);
        const amb = skyAmbient(lutBuf);
        bk.amb = [amb[0] * 0.9, amb[1] * 0.9, amb[2] * 0.9];
      }
    };

    const updateSceneParams = (now: number, fullBake: boolean, camEff: number, targetHalfAz: number) => {
      const s = { ...stateRef.current, doy: doyNow(), flash, bolt };
      const p = frameParams(s, camEff, simHours, Date.now());
      const prevSun = bk.sun;
      const needBake =
        !prevSun ||
        Math.hypot(p.sun[0] - prevSun[0], p.sun[1] - prevSun[1], p.sun[2] - prevSun[2]) > 0.003 ||
        Math.abs(p.exp / bk.ex - 1) > 0.04 ||
        Math.abs(targetHalfAz - bk.halfAz) > 0.05;
      if (fullBake) {
        bakeStart(p, targetHalfAz);
        bakeSlice(1e9);
      } else if (needBake && bk.row >= LH) {
        bakeStart(p, targetHalfAz);
      }
      const a = bk.amb;
      const l = (a[0] + a[1] + a[2]) / 3;
      const o = p.over;
      const amb: [number, number, number] = [
        (a[0] * (1 - o * 0.7) + l * o * 0.7) * (1 - 0.35 * o),
        (a[1] * (1 - o * 0.7) + l * o * 0.7) * (1 - 0.35 * o),
        (a[2] * (1 - o * 0.7) + l * o * 0.7) * (1 - 0.35 * o),
      ];
      curParams = p;
      lightModel = makeLight(p, amb, lutBuf);
      if (now - stT > 400) {
        stT = now;
        callbacksRef.current.onTelemetry(
          {
            fps: Math.round(1000 / Math.max(1, ema)),
            sceneWidth: sw,
            sceneHeight: sh,
            screenWidth: cv.width,
            screenHeight: cv.height,
          },
          p.elDeg,
          simHours,
          p.sunsetPalette,
        );
      }
    };

    const initGL = () => {
      try {
        gl = cv.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });
        if (!gl) {
          throw new Error('WebGL недоступен в этом браузере');
        }
        const ctx = gl;
        const compile = (type: number, src: string) => {
          const shObj = ctx.createShader(type);
          if (!shObj) throw new Error('Не удалось создать шейдер');
          ctx.shaderSource(shObj, src);
          ctx.compileShader(shObj);
          if (!ctx.getShaderParameter(shObj, ctx.COMPILE_STATUS)) {
            throw new Error(`Шейдер: ${ctx.getShaderInfoLog(shObj)}`);
          }
          return shObj;
        };
        const buildProgram = (fsSrc: string) => {
          const prog = ctx.createProgram();
          if (!prog) throw new Error('Не удалось создать WebGL-программу');
          const vs = compile(ctx.VERTEX_SHADER, VERTEX_SHADER);
          const fs = compile(ctx.FRAGMENT_SHADER, fsSrc);
          ctx.attachShader(prog, vs);
          ctx.attachShader(prog, fs);
          ctx.bindAttribLocation(prog, 0, 'a');
          ctx.linkProgram(prog);
          if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
            throw new Error(`Сборка программы: ${ctx.getProgramInfoLog(prog)}`);
          }
          ctx.deleteShader(vs);
          ctx.deleteShader(fs);
          return prog;
        };

        p1 = buildProgram(SCENE_FRAGMENT_SHADER);
        p2 = buildProgram(GLASS_FRAGMENT_SHADER);

        vbo = ctx.createBuffer();
        ctx.bindBuffer(ctx.ARRAY_BUFFER, vbo);
        ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), ctx.STATIC_DRAW);
        ctx.enableVertexAttribArray(0);
        ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0);

        u1 = {};
        [
          'uRes', 'uTilt', 'uTime', 'uCloud', 'uWind', 'uRain', 'uFog', 'uFlash',
          'uMoonPh', 'uMoonL', 'uStar', 'uWDir', 'uStarRot', 'uBow', 'uBolt', 'uNight',
          'uNightShade', 'uNormBase', 'uLutHalfAz', 'uSingleScreen', 'uViewBoundX',
          'uVivid', 'uSunsetStr', 'uObj', 'uLook', 'uLH', 'uCloudLayers', 'uNrm',
          'uSun', 'uSunL', 'uSunD', 'uMoon', 'uAmb', 'uPole',
          'uSunsetGlow', 'uSunsetZenith', 'uSunsetCloudWarm', 'uSunsetCloudCool', 'uSunsetWaterGlint', 'uSky',
        ].forEach((n) => {
          u1[n] = ctx.getUniformLocation(p1!, n);
        });

        u2 = {};
        ['uScene', 'uOv', 'uShip', 'uRes', 'uSceneRes', 'uShipReflect', 'uTime', 'uRain', 'uFog', 'uDrops'].forEach((n) => {
          u2[n] = ctx.getUniformLocation(p2!, n);
        });

        const setupTex = (unit: number) => {
          const tex = ctx.createTexture();
          ctx.activeTexture(unit);
          ctx.bindTexture(ctx.TEXTURE_2D, tex);
          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
          return tex;
        };

        lutTex = setupTex(ctx.TEXTURE0);
        fbTex = setupTex(ctx.TEXTURE1);
        fbo = ctx.createFramebuffer();
        ovTex = setupTex(ctx.TEXTURE2);
        nrmTex = ctx.createTexture();
        ctx.activeTexture(ctx.TEXTURE3);
        ctx.bindTexture(ctx.TEXTURE_2D, nrmTex);
        ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, 256, 256, 0, ctx.RGBA, ctx.UNSIGNED_BYTE, makeNrm());
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.REPEAT);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.REPEAT);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
        ctx.generateMipmap(ctx.TEXTURE_2D);
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR);

        const an = ctx.getExtension('EXT_texture_filter_anisotropic');
        if (an) {
          ctx.texParameterf(
            ctx.TEXTURE_2D,
            an.TEXTURE_MAX_ANISOTROPY_EXT,
            Math.min(4, ctx.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
          );
        }

        shipRenderer = new VingilotRenderer(ctx);

        ctx.useProgram(p1);
        ctx.uniform1i(u1.uSky, 0);
        ctx.uniform1i(u1.uNrm, 3);
        ctx.useProgram(p2);
        ctx.uniform1i(u2.uScene, 1);
        ctx.uniform1i(u2.uOv, 2);
        ctx.uniform1i(u2.uShip, 3);

        ready = true;
        setGlError(null);
        applyQuality(stateRef.current.qualityMode);
        resizeCanvas();
        const camEff = (((stateRef.current.cam + gyroRef.current.yawG + exploreRef.current.yaw) % 360) + 360) % 360;
        const singleOpt =
          stateRef.current.scrollMode === 'fixed' &&
          !stateRef.current.gyroMode &&
          Math.abs(wrapDeg(exploreRef.current.yaw)) < 2.0;
        activeHalfAz = singleOpt ? computeSingleScreenLutHalfAz(cv.width, cv.height) : 1.6;
        updateSceneParams(performance.now(), true, camEff, activeHalfAz);
        return true;
      } catch (err) {
        ready = false;
        setGlError(err instanceof Error ? err.message : 'Ошибка WebGL');
        return false;
      }
    };

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (!ready || lost || !gl || !p1 || !p2 || !fbo || !vbo) return;
      const s = stateRef.current;
      if (s.qualityMode === 'eco' && lastF && now - lastF < 31) return;
      const dtMs = lastF ? now - lastF : 16.6;
      lastF = now;
      const rawDs = clamp(dtMs, 1, 100) / 1000;
      smoothedDs = smoothedDs * 0.78 + rawDs * 0.22;
      smoothTimeSec += smoothedDs;
      const ds = smoothedDs;

      if (timeRevRef.current !== lastTimeRev) {
        lastTimeRev = timeRevRef.current;
        simHours = s.t;
        lutT = -9999;
      }
      if (s.qualityMode !== lastQualityMode) {
        lastQualityMode = s.qualityMode;
        applyQuality(s.qualityMode);
        resizeSceneBuffers();
      }
      if (s.fastDay) {
        simHours = (simHours + (ds * 24) / 60) % 24;
      } else if (s.realTime) {
        simHours = hoursNow(s.utcOffsetSeconds);
      } else {
        simHours = s.t;
      }

      const camEff = (((s.cam + gyroRef.current.yawG + exploreRef.current.yaw) % 360) + 360) % 360;
      const singleScreenActive =
        s.scrollMode === 'fixed' && !s.gyroMode && Math.abs(wrapDeg(exploreRef.current.yaw)) < 2.0;
      activeHalfAz = singleScreenActive ? computeSingleScreenLutHalfAz(cv.width, cv.height) : 1.6;

      if (Math.abs(wrapDeg(camEff - lastCamEff)) > 0.5 || Math.abs(activeHalfAz - bk.halfAz) > 0.05) {
        lastCamEff = camEff;
        lutT = -9999;
      }
      const lutIntervalMs = singleScreenActive && !s.fastDay ? 280 : 120;
      if (now - lutT > lutIntervalMs) {
        lutT = now;
        updateSceneParams(now, false, camEff, activeHalfAz);
      }
      bakeSlice(3);

      if (s.storm > 0.5 && flash < 0.05 && Math.random() < dtMs / 6000) {
        flash = 1;
        bolt = Math.random();
      }
      flash = Math.max(0, flash - dtMs / 180);

      const tiltAlpha = 1 - Math.exp(-ds * 4.2);
      tilt.x += (tiltTargetRef.current.tx - tilt.x) * tiltAlpha;
      tilt.y += (tiltTargetRef.current.ty - tilt.y) * tiltAlpha;

      const p = curParams;
      if (!p) return;

      if (spawnRef.current !== lastSpawnSeen) {
        lastSpawnSeen = spawnRef.current;
        ship = spawnShip(true, s.fastShip, pickShipId(s.shipRotationMode, s.selectedShipId), s.wind);
      }
      if (s.selectedShipId !== lastSelectedShipId || s.shipRotationMode !== lastShipRotationMode) {
        lastSelectedShipId = s.selectedShipId;
        lastShipRotationMode = s.shipRotationMode;
        if (s.shipRotationMode === 'single' && ship && ship.shipId !== s.selectedShipId) {
          ship.shipId = s.selectedShipId;
          ship.splashes = [];
        }
      }

      if (lastOvCam === null) {
        lastOvCam = camEff;
      } else {
        const dY = (wrapDeg(camEff - lastOvCam) * Math.PI) / 180;
        lastOvCam = camEff;
        if (dY !== 0) {
          birds.forEach((b) => rotateGullWorld(b, dY));
          if (ship) rotateShipWorld(ship, dY);
        }
      }

      for (let i = 0; i < birds.length; i++) {
        stepGull(birds[i], ds);
        if (birds[i].z < 7 || Math.hypot(birds[i].x, birds[i].z) > 170) {
          birds[i] = createGull();
        }
      }

      const timeSec = smoothTimeSec;

      if (ship) {
        ship.fast = s.fastShip;
        stepShip(ship, ds, timeSec, s.wind, s.windDir, camEff);
        if (ship.z < 16 || ship.z > 1600 || Math.abs(ship.x) > 1600) {
          ship = null;
          nextAutoShipMs = now + 35_000 + Math.random() * 60_000;
        }
      } else if (s.shipOn && now > nextAutoShipMs) {
        ship = spawnShip(false, s.fastShip, pickShipId(s.shipRotationMode, s.selectedShipId), s.wind);
      }

      const effTx = s.gyroMode ? 0 : tilt.x;
      const effTy = s.gyroMode ? 0 : tilt.y;
      const pit = (clamp(gyroRef.current.pitG + s.camPitch + exploreRef.current.pitch, -35, 35) * Math.PI) / 180;
      const rollWave =
        Math.sin(timeSec * 0.45) * 0.04 * s.wind * s.wind * s.wind +
        (gyroRef.current.roll * Math.PI) / 180;

      const hasOvObjects = (ship !== null && s.shipOn && ship.z > 14) || s.birdsOn;
      if ((hasOvObjects || !ovClearedEmpty) && ovCtx && ovTex) {
        ovClearedEmpty = !hasOvObjects;
        if (hasOvObjects && lightModel) {
          renderOverlay(
            ovCtx,
            ovCanvas.width,
            ovCanvas.height,
            { tx: effTx, ty: effTy, pit, rl: rollWave },
            lightModel,
            ship,
            s.shipOn,
            s.windDir,
            s.wind,
            camEff,
            timeSec,
            birds,
            s.birdsOn,
          );
        } else {
          ovCtx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);
        }
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, ovTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ovCanvas);
      }

      const workStart = performance.now();

      // Pre-Pass: Render 3D Vingilot vessel & animated oars to ship FBO
      const shipRes = shipRenderer
        ? shipRenderer.render({
            screenW: cv.width,
            screenH: cv.height,
            ship,
            shipOn: s.shipOn,
            shipQuality: s.shipQuality,
            effectiveTiltX: effTx,
            effectiveTiltY: effTy,
            pit,
            rollWave,
            timeSec,
            wind: s.wind,
            fog: s.fog,
            ambientColor: lightModel?.amb ?? [0.1, 0.1, 0.1],
            params: p,
          })
        : { hasShip: false, shipTex: null, waterlineV: 0.5, reflectAlpha: 0 };

      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // Pass 1: Scene to FBO
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, sw, sh);
      gl.useProgram(p1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, lutTex);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, nrmTex);

      const sceneNormBase = computeNormScale(sw, sh);
      const halfViewTanX = (0.5 * sw) / Math.max(2, sceneNormBase) / 1.15;
      gl.uniform2f(u1.uRes, sw, sh);
      gl.uniform2f(u1.uTilt, effTx, effTy);
      gl.uniform1f(u1.uTime, timeSec);
      gl.uniform1f(u1.uCloud, s.cloud);
      gl.uniform1f(u1.uWind, s.wind);
      gl.uniform1f(u1.uRain, s.rain);
      gl.uniform1f(u1.uFog, s.fog);
      gl.uniform1f(u1.uFlash, flash);
      gl.uniform1f(u1.uMoonPh, p.moonPh);
      gl.uniform1f(u1.uMoonL, p.moonL);
      gl.uniform1f(u1.uStar, p.star);
      gl.uniform1f(u1.uWDir, p.wdir);
      gl.uniform1f(u1.uStarRot, p.starRot);
      gl.uniform1f(u1.uBow, p.bow);
      gl.uniform1f(u1.uBolt, bolt);
      gl.uniform1f(u1.uNight, p.night2);
      gl.uniform1f(u1.uNightShade, p.nightShade);
      gl.uniform1f(u1.uNormBase, sceneNormBase);
      gl.uniform1f(u1.uLutHalfAz, bk.halfAz);
      gl.uniform1f(u1.uSingleScreen, singleScreenActive ? 1 : 0);
      gl.uniform1f(u1.uViewBoundX, halfViewTanX + 0.16);
      gl.uniform1f(u1.uVivid, s.colorProfile === 'vivid' ? 1 : 0);
      gl.uniform1f(u1.uSunsetStr, p.sunsetStrength);
      gl.uniform3fv(u1.uObj, p.obj);
      gl.uniform3f(u1.uLook, pit, (gyroRef.current.roll * Math.PI) / 180, 0);
      gl.uniform3f(u1.uLH, p.lh, p.lhMode === 'fixed' ? 0 : p.lhMode === 'slow' ? 1 : 2, p.lhFixedB);
      gl.uniform3f(u1.uCloudLayers, p.cloudLow, p.cloudMid, p.cloudHigh);
      gl.uniform3fv(u1.uSun, p.sun);
      gl.uniform3fv(u1.uSunL, p.sunL);
      gl.uniform3fv(u1.uSunD, p.sunD);
      gl.uniform3fv(u1.uMoon, p.moon);
      gl.uniform3fv(u1.uAmb, lightModel?.amb ?? [0.1, 0.1, 0.1]);
      gl.uniform3fv(u1.uPole, p.pole);
      gl.uniform3fv(u1.uSunsetGlow, p.sunsetPalette.horizonGlow);
      gl.uniform3fv(u1.uSunsetZenith, p.sunsetPalette.zenithTint);
      gl.uniform3fv(u1.uSunsetCloudWarm, p.sunsetPalette.cloudWarm);
      gl.uniform3fv(u1.uSunsetCloudCool, p.sunsetPalette.cloudCool);
      gl.uniform3fv(u1.uSunsetWaterGlint, p.sunsetPalette.waterGlint);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Pass 2: Upscale, sharpen, composite 3D ship + water reflection + native-DPI overlay & droplets
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(p2);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fbTex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, ovTex);
      if (shipRes.hasShip && shipRes.shipTex) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, shipRes.shipTex);
      }
      gl.uniform1i(u2.uScene, 1);
      gl.uniform1i(u2.uOv, 2);
      gl.uniform1i(u2.uShip, 3);
      gl.uniform2f(u2.uRes, cv.width, cv.height);
      gl.uniform2f(u2.uSceneRes, sw, sh);
      gl.uniform4f(
        u2.uShipReflect,
        shipRes.waterlineV,
        shipRes.reflectAlpha,
        0.002 + s.wind * 0.0045,
        shipRes.hasShip ? 1 : 0,
      );
      gl.uniform1f(u2.uTime, timeSec);
      gl.uniform1f(u2.uRain, s.rain);
      gl.uniform1f(u2.uFog, s.fog);
      gl.uniform1f(u2.uDrops, s.dropsOn ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const workMs = performance.now() - workStart;
      ema = ema * 0.9 + Math.max(dtMs, workMs) * 0.1;
      fr++;

      if (s.qualityMode === 'auto' && fr > 20 && ((bench < 4 && fr % 24 === 0) || fr % 240 === 0)) {
        const budget = 18.0;
        if (workMs > budget && qs > 0.42) {
          qs = Math.max(0.4, qs - 0.07);
          resizeSceneBuffers();
          bench++;
        } else if (bench < 4) {
          bench = 9;
        }
      }
    };

    const handleLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      ready = false;
    };
    const handleRestored = () => {
      lost = false;
      initGL();
    };

    cv.addEventListener('webglcontextlost', handleLost);
    cv.addEventListener('webglcontextrestored', handleRestored);
    window.addEventListener('resize', resizeCanvas);

    if (initGL()) {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      cv.removeEventListener('webglcontextlost', handleLost);
      cv.removeEventListener('webglcontextrestored', handleRestored);
      window.removeEventListener('resize', resizeCanvas);
      shipRenderer?.dispose();
    };
  }, []);

  useEffect(() => {
    timeRevRef.current = timeRevision;
  }, [timeRevision]);

  useEffect(() => {
    spawnRef.current = spawnShipRequest;
  }, [spawnShipRequest]);

  const dragRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06101c]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragRef.current) {
            const dx = e.clientX - dragRef.current.x;
            const dy = e.clientY - dragRef.current.y;
            dragRef.current = { x: e.clientX, y: e.clientY };
            callbacksRef.current.onDragLook(dx, dy);
          } else if (!stateRef.current.gyroMode) {
            tiltTargetRef.current.tx = (e.clientX / window.innerWidth - 0.5) * 1.4;
            tiltTargetRef.current.ty = (e.clientY / window.innerHeight - 0.5) * 1.4;
          }
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onDoubleClick={() => {
          callbacksRef.current.onDoubleTapReset();
        }}
      />

      {glError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#2f3b5c] via-[#7a4b58] to-[#0e2236] p-6 text-center">
          <div className="max-w-md space-y-2 text-slate-100">
            <p className="text-base font-semibold">Не удалось запустить 3D-сцену WebGL</p>
            <p className="text-sm text-slate-300">{glError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
