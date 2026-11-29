export const VERTEX_SHADER = `
attribute vec2 a;
void main() {
  gl_Position = vec4(a, 0.0, 1.0);
}
`;

export const SCENE_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes, uTilt;
uniform float uTime, uCloud, uWind, uRain, uFog, uFlash, uMoonPh, uMoonL, uStar, uWDir, uStarRot, uBow, uBolt, uNight, uVivid, uSunsetStr;
uniform float uNightShade, uNormBase, uLutHalfAz, uSingleScreen, uViewBoundX;
uniform vec3 uObj, uLook, uLH, uCloudLayers;
uniform vec3 uSun, uSunL, uSunD, uMoon, uAmb, uPole;
uniform vec3 uSunsetGlow, uSunsetZenith, uSunsetCloudWarm, uSunsetCloudCool, uSunsetWaterGlint;
uniform sampler2D uSky, uNrm;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}

vec3 lut(vec3 d) {
  float halfAz = max(uLutHalfAz, 0.35);
  float az = clamp(atan(d.x, d.z), -halfAz, halfAz);
  float el = asin(clamp(d.y, 0.0, 1.0));
  vec2 sz = vec2(64.0, 32.0);
  vec2 tc = vec2(0.5 + az / (2.0 * halfAz), sqrt(el / 1.5707963)) * sz - 0.5;
  vec2 i = floor(tc), fr = tc - i;
  fr = fr * fr * fr * (fr * (fr * 6.0 - 15.0) + 10.0);
  vec3 c = texture2D(uSky, (i + fr + 0.5) / sz).rgb + (hash(gl_FragCoord.xy * 1.31) - 0.5) / 170.0;
  return c * c * 4.0;
}

vec3 rotAxis(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

vec3 starField(vec3 rd) {
  vec3 q = rotAxis(rd, uPole, uStarRot);
  vec3 total = vec3(0.0);

  // Layer 1: Hero August stars with stellar temperatures & crisp visibility
  {
    vec3 g = q * 58.0;
    vec3 id = floor(g);
    vec3 f = fract(g) - 0.5;
    float h = hash3(id);
    vec3 o = vec3(hash3(id + 1.7), hash3(id + 3.1), hash3(id + 5.3)) - 0.5;
    float dd = length(f - o * 0.65);
    float px = 58.0 * 1.85 / max(uNormBase, 2.0);
    float b = smoothstep(max(0.16, px), 0.0, dd) * step(0.964, h) * (0.45 + 0.85 * hash3(id + 9.1));
    float tw = 0.78 + 0.22 * sin(uTime * (2.4 + 1.8 * fract(h * 37.0)) + h * 60.0);
    float temp = hash3(id + 13.7);
    vec3 col = mix(vec3(1.0, 0.82, 0.62), mix(vec3(0.96, 0.98, 1.0), vec3(0.72, 0.86, 1.0), smoothstep(0.45, 0.95, temp)), smoothstep(0.1, 0.65, temp));
    total += col * b * tw * 1.35;
  }

  // Layer 2: Dense fine August star dust
  {
    vec3 g = q * 116.0;
    vec3 id = floor(g);
    vec3 f = fract(g) - 0.5;
    float h = hash3(id + 29.1);
    vec3 o = vec3(hash3(id + 2.3), hash3(id + 4.7), hash3(id + 7.9)) - 0.5;
    float dd = length(f - o * 0.62);
    float px = 116.0 * 1.55 / max(uNormBase, 2.0);
    float b = smoothstep(max(0.18, px), 0.0, dd) * step(0.945, h) * (0.30 + 0.55 * hash3(id + 11.3));
    total += vec3(0.86, 0.92, 1.0) * b * 0.72;
  }

  return total * smoothstep(0.0, 0.14, rd.y);
}

vec3 milky(vec3 rd) {
  vec3 q = rotAxis(rd, uPole, uStarRot);
  float galCoord = dot(q, normalize(vec3(0.44, 0.18, 0.88)));
  float band = exp(-pow(galCoord * 4.2, 2.0));
  float wide = exp(-pow(galCoord * 2.1, 2.0));
  vec2 muv = vec2(atan(q.x, q.z) * 2.4 + q.y * 1.8, galCoord * 6.0);
  float cloudTex = fbm(muv * 1.9);
  float fineTex = fbm(muv * 4.8 + vec2(3.7, 1.9));
  // Dark cosmic dust rift down the center of the August Milky Way
  float rift = exp(-pow((galCoord + (cloudTex - 0.5) * 0.09) * 16.0, 2.0));
  float coreMask = clamp(0.45 + 0.75 * exp(-pow(q.y - 0.15, 2.0) * 3.0), 0.0, 1.2);
  vec3 coreCol = vec3(0.92, 0.80, 0.66);
  vec3 armCol = vec3(0.48, 0.62, 0.96);
  vec3 col = mix(armCol, coreCol, band * 0.65 * coreMask);
  float lum = (band * (0.42 + 0.75 * cloudTex) + wide * 0.22 * fineTex) * (1.0 - 0.52 * rift);
  return col * lum * 0.72 * smoothstep(0.0, 0.16, rd.y);
}

float meteor(vec3 rd) {
  float period = 6.5;
  float cyc = floor(uTime / period);
  float ph = fract(uTime / period);
  if (ph > 0.16) return 0.0;
  float t = ph / 0.16;
  float r1 = hash(vec2(cyc, 1.7));
  float r2 = hash(vec2(cyc, 5.3));
  vec2 start = vec2((r1 - 0.5) * 0.95, 0.24 + r2 * 0.28);
  vec2 dir = normalize(vec2(r1 > 0.5 ? -0.82 : 0.82, -0.52));
  vec2 p = rd.xy / max(rd.z, 0.25);
  vec2 head = start + dir * (t * 0.34);
  vec2 rel = p - head;
  float along = dot(rel, -dir);
  float perp = abs(dot(rel, vec2(-dir.y, dir.x)));
  float len = 0.085;
  float streak = smoothstep(0.0028, 0.0, perp) * smoothstep(0.0, 0.015, along) * (1.0 - smoothstep(0.02, len, along));
  float env = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.55, 1.0, t));
  return streak * env * step(0.12, rd.y) * step(0.2, rd.z) * 1.4;
}

vec3 skyBase(vec3 rd) {
  vec3 c = lut(rd);
  if (uVivid > 0.5) {
    float bl = dot(c, vec3(0.30, 0.59, 0.11));
    c = mix(vec3(bl), c, 1.24);
  }

  // Natural deep midnight indigo gradient at night, adjustable with uNightShade (darker <-> lighter)
  if (uNight > 0.01) {
    float nightTone = clamp(1.0 + uNightShade * 0.78, 0.24, 1.85);
    float h = clamp(rd.y, 0.0, 1.0);
    vec3 nightZenith = vec3(0.012, 0.024, 0.062) * nightTone;
    vec3 nightHorizon = vec3(0.036, 0.062, 0.128) * nightTone * (1.0 + 0.35 * uCloud);
    vec3 nightSky = mix(nightHorizon, nightZenith, smoothstep(0.0, 0.55, h));
    // Subtle silver-blue lunar atmospheric scatter near the Moon
    float moonCos = max(dot(rd, uMoon), 0.0);
    nightSky += vec3(0.06, 0.09, 0.16) * (0.65 + 0.35 * nightTone) * pow(moonCos, 3.0) * uMoonL * (0.6 + 0.4 * uCloud);
    c = max(c * mix(1.0, nightTone, 0.45 * uNight), nightSky * uNight * (1.0 - 0.35 * uSunsetStr));
  }

  if (uSunsetStr > 0.01) {
    float lum = max(dot(c, vec3(0.30, 0.59, 0.11)), 0.08);
    float sDir = dot(normalize(vec3(rd.x, 0.0, rd.z) + vec3(0.0, 0.0, 1e-4)), normalize(vec3(uSun.x, 0.0, uSun.z) + vec3(0.0, 0.0, 1e-4)));
    float towardSun = pow(clamp(sDir * 0.5 + 0.5, 0.0, 1.0), 1.6);
    float antiSun = pow(clamp(-sDir * 0.5 + 0.5, 0.0, 1.0), 1.8);
    float lowBand = exp(-max(rd.y, 0.0) * 6.5);
    float midBand = exp(-pow((max(rd.y, 0.0) - 0.11) * 7.5, 2.0));
    float highBand = smoothstep(0.12, 0.68, max(rd.y, 0.0));

    float clearK = (1.0 - 0.55 * uRain) * (1.0 - 0.45 * uFog);
    vec3 warmHaze = uSunsetGlow * (0.42 + 0.95 * pow(towardSun, 1.4)) * max(lum * 1.6, 0.24);
    vec3 venusBelt = mix(uSunsetGlow, uSunsetZenith, 0.48) * vec3(1.12, 0.85, 1.08) * max(lum * 1.1, 0.14);
    vec3 zenithCol = uSunsetZenith * max(lum * 1.15, 0.11);

    c = mix(c, warmHaze, uSunsetStr * lowBand * (0.34 + 0.36 * towardSun) * clearK);
    c = mix(c, venusBelt, uSunsetStr * midBand * antiSun * 0.32 * clearK);
    c = mix(c, zenithCol, uSunsetStr * highBand * 0.38);

    float sunCos = max(dot(rd, uSun), 0.0);
    float aureole = pow(sunCos, 16.0) * 0.14 + pow(sunCos, 85.0) * 0.24;
    c += uSunsetGlow * aureole * uSunsetStr * (1.0 - 0.65 * uCloud) * clearK;
  }

  float dayW = clamp((uSun.y + 0.04) / 0.18, 0.0, 1.0);
  // Crisp daytime azure-silver atmospheric mist near horizon so noon sky is clean blue, never muddy olive-yellow
  if (dayW > 0.01 && uSunsetStr < 0.85) {
    float h = clamp(rd.y, 0.0, 1.0);
    float hzBand = exp(-h * 7.5);
    float skyLum = max(dot(c, vec3(0.30, 0.59, 0.11)), 0.16);
    vec3 pureDayHz = vec3(0.56, 0.76, 0.98) * max(skyLum * 1.12, 0.24);
    float cleanK = dayW * (1.0 - uSunsetStr) * (1.0 - 0.35 * uCloud);
    c = mix(c, pureDayHz, hzBand * 0.72 * cleanK);
  }

  float ov = clamp((max(uCloud, uCloudLayers.y) - 0.32) * 1.25, 0.0, 1.0) * dayW * (1.0 - 0.45 * uSunsetStr);
  if (ov > 0.01) {
    float lum = max(dot(c, vec3(0.30, 0.59, 0.11)), dot(uAmb, vec3(0.33)) * 1.6 + 0.14);
    vec3 tint = mix(vec3(0.86, 0.91, 0.96), vec3(0.80, 0.89, 1.0), uVivid);
    vec3 coolOv = tint * lum * (0.82 + 0.36 * smoothstep(0.0, 0.65, rd.y));
    coolOv *= 1.0 - 0.40 * uRain;
    c = mix(c, coolOv, ov * 0.75);
  }
  return c;
}

vec4 clouds(vec3 rd) {
  float m = smoothstep(0.0, 0.065, rd.y);
  vec2 p = rd.xz / (rd.y + 0.18) * 0.55 + vec2(uTime * 0.010 * (0.4 + uWind), uTime * 0.004);
  float f1 = fbm(p * 1.4);
  float f2 = fbm(p * 3.3 + 3.1);

  float midCov = max(uCloud * 0.88, uCloudLayers.y);
  float lowCov = max(uCloud * 0.75, uCloudLayers.x);
  float thrMid = 0.74 - midCov * 0.66;
  float thrLow = 0.78 - lowCov * 0.62;
  float dMid = f1 * 0.68 + f2 * 0.32;
  float dLow = f1 * 0.52 + f2 * 0.48;
  float aMid = smoothstep(thrMid, thrMid + 0.18, dMid);
  float aLow = smoothstep(thrLow, thrLow + 0.15, dLow);
  float a = clamp(max(aMid, aLow * 1.05), 0.0, 1.0) * m;

  // At night (unless heavy rain/storm), carve natural wispy breaks so Moon & stars shine dramatically between clouds
  if (uNight > 0.05) {
    float breakNoise = fbm(p * 0.95 + vec2(7.3, 2.1));
    float clearRift = smoothstep(0.34, 0.76, breakNoise) * (1.0 - smoothstep(0.45, 0.95, uRain));
    a *= 1.0 - 0.52 * uNight * clearRift;
  }

  float d2 = fbm((p + uSun.xz * 0.06) * 1.4);
  float lit = clamp(0.64 + (f1 - d2) * 4.6, 0.0, 1.0);
  if (uVivid > 0.5) { lit = smoothstep(0.08, 0.94, lit); }
  float thick = clamp(max((dMid - thrMid) * 2.2, (dLow - thrLow) * 2.8), 0.0, 1.0);

  float dayW = clamp((uSun.y + 0.03) / 0.20, 0.0, 1.0);
  float sunLum = dot(uSunL, vec3(0.30, 0.59, 0.11));
  vec3 neutralSun = vec3(0.96, 0.98, 1.0) * max(sunLum, 0.35 * dayW);
  float sunsetWarmth = smoothstep(0.40, 0.02, uSun.y) * (1.0 - smoothstep(0.55, 0.92, uCloud));
  vec3 cloudSun = mix(neutralSun, uSunL, sunsetWarmth);

  float ambLum = dot(uAmb, vec3(0.30, 0.59, 0.11));
  vec3 coolSlate = mix(vec3(0.78, 0.83, 0.90), vec3(0.66, 0.76, 0.92), uVivid);
  vec3 neutralAmb = mix(uAmb, coolSlate * max(ambLum, 0.18 * dayW), dayW * clamp(uCloud * 1.35, 0.0, 1.0));
  vec3 under = neutralAmb * (0.95 - 0.26 * thick - 0.12 * lowCov * smoothstep(0.2, 0.9, rd.y));
  vec3 topCol = mix(neutralAmb * 1.08, cloudSun, 0.75) * lit * (1.0 - 0.42 * thick);
  if (uVivid > 0.5) {
    topCol = mix(topCol, vec3(1.0, 0.99, 0.97) * max(dot(topCol, vec3(0.33)), 0.32 * dayW), 0.28 * dayW);
    topCol *= 1.12;
  }
  vec3 col = mix(under, topCol, 0.42 + 0.58 * lit);

  if (uSunsetStr > 0.01) {
    float sunCos = max(dot(rd, uSun), 0.0);
    float edgeMask = smoothstep(0.05, 0.55, a) * (1.0 - 0.65 * thick);
    float lowAngle = smoothstep(0.45, 0.02, rd.y);
    float rimGlow = clamp(lit * 0.65 + pow(sunCos, 3.5) * 0.75 + edgeMask * 0.45, 0.0, 1.35);
    float bottomLight = lowAngle * (0.55 + 0.45 * pow(sunCos, 1.5)) * (1.0 - 0.52 * thick);
    float lightPower = max(sunLum, 0.32) * (1.0 - 0.48 * uRain);

    vec3 warmLit = uSunsetCloudWarm * (0.65 + 0.85 * rimGlow) * lightPower * (0.75 + 0.45 * bottomLight);
    vec3 coolShadow = uSunsetCloudCool * max(ambLum * 1.4, 0.16) * (0.75 + 0.35 * (1.0 - thick));
    vec3 sunsetCloud = mix(coolShadow, warmLit, clamp(lit * 0.55 + bottomLight * 0.55 + pow(sunCos, 4.0) * 0.50, 0.0, 1.0));

    float mieEdge = pow(sunCos, 8.0) * edgeMask * (1.0 - thick * 0.6) * (1.0 - 0.5 * uRain);
    sunsetCloud += uSunsetCloudWarm * mieEdge * 0.95;

    col = mix(col, sunsetCloud, clamp(uSunsetStr * 0.92, 0.0, 1.0));
  }

  // Beautiful Night Clouds: velvet indigo shadows + silver-blue moonlight rims + lighthouse glow
  if (uNight > 0.02) {
    float nightTone = clamp(1.0 + uNightShade * 0.78, 0.24, 1.85);
    float dMoon = fbm((p + uMoon.xz * 0.05) * 1.4);
    float moonLit = clamp(0.55 + (f1 - dMoon) * 4.4, 0.0, 1.0);
    float moonCos = max(dot(rd, uMoon), 0.0);
    float thinEdge = (1.0 - thick * 0.72) * smoothstep(0.04, 0.45, a);
    float silverRim = pow(moonCos, 4.5) * thinEdge * 0.85 + pow(moonCos, 18.0) * (1.0 - 0.45 * thick) * 1.05;
    vec3 nightBase = mix(vec3(0.018, 0.032, 0.072), vec3(0.052, 0.088, 0.165), moonLit * (1.0 - 0.45 * thick)) * nightTone;
    vec3 silverGlow = vec3(0.68, 0.82, 1.0) * (0.72 + 0.28 * nightTone) * (0.14 * moonLit + silverRim) * max(uMoonL, 0.25);
    vec3 nightCloud = nightBase + silverGlow;

    // Warm lighthouse atmospheric beam tint on low clouds near lighthouse
    if (uObj.x > 0.5) {
      float ax = atan(rd.x, rd.z);
      float du = abs(ax - uLH.x);
      float beamSweep = uLH.y > 0.5 ? pow(max(sin(uTime * (uLH.y < 1.5 ? 0.25 : 0.7)), 0.0), 4.0) : 0.6;
      float lhHalo = exp(-du * du * 42.0) * smoothstep(0.32, 0.02, rd.y) * (0.25 + 0.75 * beamSweep);
      nightCloud += vec3(1.0, 0.78, 0.42) * lhHalo * 0.18 * (1.0 - 0.5 * thick);
    }

    col = mix(col, nightCloud, clamp(uNight * (1.0 - 0.35 * uSunsetStr), 0.0, 1.0));
  }

  col *= 1.0 - 0.44 * uRain;
  return vec4(col, a);
}

vec3 sky(vec3 rd, bool disk) {
  vec3 c = skyBase(rd);
  float up = step(0.0, rd.y);

  // Stars, August Milky Way & Perseids behind clouds
  if (uStar > 0.01 && rd.y > 0.0) {
    c += starField(rd) * uStar * 1.45;
    c += milky(rd) * uStar * 1.15;
    if (uStar > 0.30) {
      c += vec3(0.95, 0.97, 1.0) * meteor(rd) * uStar;
    }
  }

  // Photorealistic luminous Moon with lunar maria, crater relief, earthshine & atmospheric corona
  vec3 moonContrib = vec3(0.0);
  if (uMoon.y > -0.12) {
    float R = 0.048;
    vec3 t1 = normalize(cross(vec3(0.0, 1.0, 0.0), uMoon));
    vec3 t2 = cross(uMoon, t1);
    vec2 l = vec2(dot(rd, t1), dot(rd, t2)) / R;
    float r2 = dot(l, l);
    if (dot(rd, uMoon) > 0.0) {
      float a = 6.2831853 * uMoonPh;
      if (r2 < 1.0) {
        vec3 n = vec3(l.x, l.y, sqrt(1.0 - r2));
        float lam = dot(n, vec3(sin(a), 0.08, -cos(a)));
        float maria = fbm(l * 2.3 + vec2(1.8, 4.2));
        float craters = fbm(l * 8.5 + vec2(6.1, 2.3));
        float micro = fbm(l * 20.0);
        float alb = (0.46 + 0.42 * smoothstep(0.28, 0.72, maria)) * (0.82 + 0.18 * craters) * (0.9 + 0.1 * micro);
        float litFace = smoothstep(-0.08, 0.28, lam);
        float earthshine = 0.075;
        float limb = smoothstep(1.0, 0.92, sqrt(r2));
        moonContrib += vec3(1.0, 0.97, 0.90) * ((litFace * 2.6 + earthshine) * alb) * uMoonL * limb;
      }
      // Crisp inner bloom + wide silver-blue atmospheric corona
      moonContrib += vec3(0.72, 0.84, 1.0) * uMoonL * (0.28 * exp(-r2 * 0.22) + 0.085 * exp(-r2 * 0.032));
    }
  }

  vec4 cl = clouds(rd);
  // Clouds partially veil stars & moon, but thin cloud edges let moonlight glow softly through
  c = mix(c, cl.rgb, cl.a);
  float moonVeil = 1.0 - cl.a * 0.82;
  c += moonContrib * (moonVeil + cl.a * 0.12 * smoothstep(0.0, 0.5, uMoonL)) * up;

  // High wispy cirrus clouds catching late sunset or moonlight
  float highK = clamp(0.35 + uCloudLayers.z * 1.1, 0.0, 1.2);
  float ci = fbm(vec2(rd.x * 2.2, rd.z * 8.5) / (rd.y + 0.35) + uTime * 0.01) * smoothstep(0.04, 0.48, rd.y) * highK * 0.55;
  float dayW = clamp((uSun.y + 0.03) / 0.20, 0.0, 1.0);
  vec3 ciDay = mix(uAmb * 1.25 + uSunL * 0.22, vec3(0.94, 0.96, 1.0) * max(dot(uAmb, vec3(0.33)) * 1.5 + 0.25, 0.35), dayW * clamp(uCloudLayers.z + uCloud * 0.5, 0.0, 1.0));
  vec3 ciNight = vec3(0.32, 0.44, 0.68) * max(uMoonL * 0.35, 0.08);
  vec3 ciCol = mix(mix(ciDay, ciNight, uNight * 0.85), uSunsetCloudWarm * max(dot(uAmb, vec3(0.33)) * 1.6 + 0.32, 0.38), uSunsetStr * 0.85);
  c = mix(c, ciCol, clamp((ci - 0.16) * 1.35, 0.0, 0.46) * (1.0 - cl.a * 0.6));

  if (disk) {
    float sunDot = dot(rd, uSun);
    float edgeOut = mix(0.99986, 0.99974, uSunsetStr);
    float edgeIn = mix(0.99993, 0.99985, uSunsetStr);
    float s = smoothstep(edgeOut, edgeIn, sunDot);
    // Solar limb darkening: warm amber-orange rim grading into bright molten-gold core
    float limb = smoothstep(edgeOut, 0.99997, sunDot);
    vec3 sunsetSunCore = mix(uSunsetGlow * vec3(1.25, 0.68, 0.24), vec3(1.0, 0.95, 0.78), limb);
    vec3 pureSun = mix(uSunD * 0.09, sunsetSunCore * 2.9, uSunsetStr);
    float corona = pow(max(sunDot, 0.0), 220.0) * 0.55 + pow(max(sunDot, 0.0), 34.0) * 0.14 * uSunsetStr;
    vec3 diskCol = pureSun * s + mix(uSunL, uSunsetGlow, uSunsetStr * 0.8) * corona * (1.0 - 0.55 * uRain);
    float sunVis = (1.0 - cl.a * 0.76) * up;
    c = mix(c, c + diskCol, sunVis);
  }

  {
    float sa = dot(rd, uSun);
    if (sa > 0.35 && uSun.y > -0.04) {
      vec3 t1 = normalize(cross(vec3(0.0, 1.0, 0.0), uSun));
      vec3 t2 = cross(uSun, t1);
      float an = atan(dot(rd, t2), dot(rd, t1));
      float ray = fbm(vec2(an * 6.0, uTime * 0.02)) * fbm(vec2(an * 13.0 + 4.0, uTime * 0.03));
      float k = pow(max(sa, 0.0), 7.0) * smoothstep(0.2, 0.75, uCloud) * (1.0 - 0.35 * uCloud) * smoothstep(-0.04, 0.2, uSun.y) * (1.0 - smoothstep(0.55, 0.9, uSun.y));
      vec3 rayCol = mix(uSunL, uSunsetGlow * 1.2, uSunsetStr * 0.65);
      c += rayCol * ray * k * 0.55 * (0.4 + 0.6 * (1.0 - cl.a));
    }
  }

  if (uBow > 0.01) {
    float ang = acos(clamp(dot(rd, -uSun), -1.0, 1.0)) * 57.2958;
    for (int i = 0; i < 2; i++) {
      float c0 = i == 0 ? 41.0 : 51.5;
      float x = (ang - (c0 - 1.6)) / 3.2;
      if (x > 0.0 && x < 1.0) {
        float hue = i == 0 ? 0.76 * (1.0 - x) : 0.76 * x;
        vec3 rb = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        float w = smoothstep(0.0, 0.2, x) * smoothstep(1.0, 0.8, x);
        c += rb * w * uBow * (i == 0 ? 0.9 : 0.35) * (uAmb.g * 3.0 + 0.05) * (1.0 - cl.a) * up;
      }
    }
  }

  c += vec3(0.55, 0.6, 0.8) * uFlash * (0.35 + 0.65 * smoothstep(0.0, 0.6, rd.y)) * 1.2 * up;
  if (uFlash > 0.3) {
    float x0 = (uBolt - 0.5) * 0.9;
    float yy = rd.y / max(rd.z, 0.2);
    float ax = rd.x / max(rd.z, 0.2);
    float path = x0 + (fbm(vec2(yy * 22.0, uBolt * 9.0)) - 0.5) * 0.16 + (fbm(vec2(yy * 70.0, uBolt * 5.0)) - 0.5) * 0.04;
    c += vec3(0.7, 0.75, 1.0) * smoothstep(0.012, 0.0, abs(ax - path)) * step(0.0, yy) * (1.0 - smoothstep(0.2, 0.5, yy)) * uFlash * 1.8;
  }
  return c;
}

vec4 objects(vec3 rd, out vec3 glow) {
  glow = vec3(0.0);
  if (uObj.x <= 0.5) return vec4(0.0);
  if (uSingleScreen > 0.5 && abs(uLH.x) > uViewBoundX + 0.32) {
    return vec4(0.0);
  }
  float ax = atan(rd.x, rd.z), ay = asin(clamp(rd.y, -1.0, 1.0));
  float pa = 1.3 / (max(uNormBase, 2.0) * 1.15);
  vec3 col = vec3(0.0);
  float al = 0.0;
  float la = atan(uSun.x, uSun.z);
  vec3 hzc = skyBase(normalize(vec3(rd.x, 0.012, max(abs(rd.z), 0.1))));
  {
    float u = ax - uLH.x;
    if (abs(u) < 0.22 && ay < 0.16 && ay > -0.03) {
      float by = -0.0025, h = 0.07, w0 = 0.0072, w1 = 0.0048;
      float ux = abs(u) / 0.05;
      float isl = by + 0.0085 * pow(max(1.0 - ux * ux, 0.0), 1.6) * (0.85 + 0.3 * noise(vec2(u * 160.0, 2.0)));
      float ti = (ay - (by + 0.007)) / h;
      float tw = mix(w0, w1, clamp(ti, 0.0, 1.0));
      float nx = clamp(u / max(tw, 1e-4), -1.0, 1.0);
      float lam = clamp(nx * sin(la - uLH.x) + sqrt(1.0 - nx * nx) * cos(la - uLH.x) * 0.7 + 0.15, 0.0, 1.0);
      vec3 lit = uAmb * 2.2 + mix(uSunL, uSunsetGlow * 1.1, uSunsetStr * 0.45) * lam * 0.55 + vec3(0.04, 0.07, 0.13) * uNight;
      float aI = smoothstep(-pa, pa, isl - ay) * smoothstep(-pa, pa, ay + 0.0018) * step(abs(u), 0.05);
      col = vec3(0.11, 0.1, 0.085) * (uAmb * 2.4 + uSunL * 0.45 * (0.3 + 0.7 * lam) + vec3(0.06, 0.09, 0.14) * uNight);
      al = aI;
      float inT = smoothstep(-pa, pa, tw - abs(u)) * step(-0.02, ti) * step(ti, 1.0);
      float band = step(0.42, ti) * step(ti, 0.58);
      vec3 tc = mix(vec3(0.9, 0.88, 0.84), vec3(0.75, 0.12, 0.1), band) * lit * (0.6 + 0.4 * (1.0 - abs(nx) * 0.5));
      col = mix(col, tc, inT);
      al = max(al, inT);
      float inG = smoothstep(-pa, pa, 0.0075 - abs(u)) * step(0.97, ti) * step(ti, 1.02);
      col = mix(col, vec3(0.05) * lit, inG);
      al = max(al, inG);
      float inL = smoothstep(-pa, pa, 0.0036 - abs(u)) * step(1.02, ti) * step(ti, 1.12);
      col = mix(col, mix(vec3(0.04, 0.05, 0.07) * lit, vec3(1.0, 0.82, 0.45) * (2.0 + uNight * 30.0), uNight), inL);
      al = max(al, inL);
      float ry = ti - 1.12;
      float inR = smoothstep(-pa, pa, 0.0058 * (1.0 - ry / 0.09) - abs(u)) * step(0.0, ry) * step(ry, 0.09);
      col = mix(col, vec3(0.55, 0.08, 0.07) * lit, inR);
      al = max(al, inR);
      col = mix(col, hzc * (1.0 + 0.3 * uFog), 0.36);
    }
    if (uNight > 0.01) {
      float u2 = ax - uLH.x, ayl = -0.0025 + 0.007 + 0.07 * 1.07, dy = ay - ayl;
      glow += vec3(1.0, 0.8, 0.5) * exp(-(u2 * u2 + dy * dy) / (0.0085 * 0.0085)) * uNight * 5.0;
      if (uLH.y > 0.5) {
        float spd = uLH.y < 1.5 ? 0.25 : 0.7;
        for (int i = 0; i < 2; i++) {
          float b = uTime * spd + float(i) * 3.14159;
          float d = cos(b), sn = sin(b);
          float along = u2 / (d * 0.7 + (d < 0.0 ? -0.03 : 0.03));
          float vis = smoothstep(-0.4, 0.2, sn) * step(0.0, along) * step(along, 1.2);
          float wd = 0.004 + 0.012 * along * along;
          glow += vec3(1.0, 0.9, 0.65) * vis * exp(-pow(dy / wd, 2.0)) * (1.0 - along * 0.8) * uNight * 1.35;
        }
        float fl = pow(max(sin(uTime * spd), 0.0), 24.0) + pow(max(-sin(uTime * spd), 0.0), 24.0);
        glow += vec3(1.0, 0.85, 0.6) * exp(-(u2 * u2 + dy * dy) / (0.03 * 0.03)) * fl * uNight * 4.0;
      } else {
        float b = uLH.z;
        float d = cos(b), sn = sin(b);
        float along = u2 / (d * 0.7 + (d < 0.0 ? -0.03 : 0.03));
        float vis = smoothstep(-0.4, 0.2, sn) * step(0.0, along) * step(along, 1.2);
        float wd = 0.004 + 0.012 * along * along;
        glow += vec3(1.0, 0.9, 0.65) * vis * exp(-pow(dy / wd, 2.0)) * (1.0 - along * 0.8) * uNight * 1.45;
        float fl = pow(max(sn, 0.0), 24.0);
        glow += vec3(1.0, 0.85, 0.6) * exp(-(u2 * u2 + dy * dy) / (0.03 * 0.03)) * fl * uNight * 4.0;
      }
    }
  }
  return vec4(col, al);
}

float swell(vec2 p, out vec2 gr) {
  float h = 0.0;
  gr = vec2(0.0);
  float S = 0.04 + 0.24 * uWind;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float k = 0.2 * pow(1.5, fi);
    float ang = uWDir + sin(fi * 5.31) * 0.85;
    vec2 d = vec2(cos(ang), sin(ang));
    float a = S * pow(0.88, fi) / k * 1.1;
    float th = k * dot(d, p) + sqrt(9.8 * k) * uTime * (0.45 + 0.55 * uWind) + fi * 1.7;
    float e = exp(sin(th) - 1.0);
    h += a * (e - 0.4658);
    gr += d * a * e * cos(th) * k;
  }
  return h;
}

vec3 sea(vec3 ro, vec3 rd) {
  float t = ro.y / (-rd.y);
  vec2 gr;
  if (t < 500.0) {
    int maxSteps = (uSingleScreen > 0.5 && t > 90.0) ? 2 : 3;
    for (int i = 0; i < 3; i++) {
      if (i >= maxSteps) break;
      vec3 p = ro + rd * t;
      float h = swell(p.xz, gr);
      t += (p.y - h) / (-rd.y) * 0.9;
    }
  }
  t = clamp(t, 0.0, 6000.0);
  vec3 p = ro + rd * t;
  float h0 = swell(p.xz, gr);
  float fade = exp(-t * 0.012);
  float mv = 0.5 + uWind;
  vec4 n1 = texture2D(uNrm, p.xz * 0.11 + vec2(uTime * 0.011, uTime * 0.007) * mv);
  vec4 n2 = texture2D(uNrm, p.xz * 0.33 + vec2(-uTime * 0.02, uTime * 0.014) * mv);
  float A = uWind * 0.8 + 0.06;
  vec2 dn = ((n1.rg * 2.0 - 1.0) * 0.7 + (n2.rg * 2.0 - 1.0) * 0.5) * A * 0.35 * (0.3 + 0.7 * fade);
  vec3 n = normalize(vec3(-gr.x + dn.x, 1.0, -gr.y + dn.y));
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), clamp(t / 400.0, 0.0, 0.85)));

  vec3 r = reflect(rd, n);
  r.y = abs(r.y);
  float F = 0.02 + 0.98 * pow(clamp(1.0 - dot(n, -rd), 0.0, 1.0), 5.0);

  // Reflect complete sky, clouds, sunset glow & night stars/moon
  vec3 refl = sky(r, false);
  vec3 gl2;
  vec4 ob2 = objects(r, gl2);
  refl = mix(refl, ob2.rgb, ob2.a) + gl2;

  // Solar & sunset glitter path across ocean wave facets
  float cloudOcc = 1.0 - uCloud * 0.70;
  float sunRefl = max(dot(r, uSun), 0.0);
  float sharpGlint = pow(sunRefl, 760.0);
  float mediumPath = pow(sunRefl, 54.0);
  float broadSheen = pow(sunRefl, 10.0) * uSunsetStr;
  vec3 glintCol = mix(uSunL, uSunsetWaterGlint, uSunsetStr * 0.78);
  refl += uSunD * 0.014 * sharpGlint * cloudOcc;
  refl += glintCol * (0.28 * mediumPath + 0.22 * broadSheen) * cloudOcc * (1.0 - 0.55 * uRain);

  // Lunar glitter path ("лунная дорожка") across ocean wave facets!
  if (uMoonL > 0.02 && uMoon.y > -0.08) {
    float moonRefl = max(dot(r, uMoon), 0.0);
    float mSharp = pow(moonRefl, 620.0);
    float mPath = pow(moonRefl, 48.0);
    float mBroad = pow(moonRefl, 10.0);
    float mVis = uMoonL * (1.0 - uCloud * 0.56) * (1.0 - 0.55 * uRain);
    vec3 moonSparkleCol = vec3(0.84, 0.92, 1.0);
    refl += moonSparkleCol * (1.55 * mSharp + 0.58 * mPath + 0.20 * mBroad) * mVis;
  }

  // Deep ocean body & subsurface scattering (richer midnight indigo at night, adjusted by uNightShade)
  float nightTone = clamp(1.0 + uNightShade * 0.78, 0.24, 1.85);
  float sss = clamp(h0 * 0.7 + 0.45, 0.0, 1.0);
  vec3 deepWater = mix(vec3(0.01, 0.05, 0.075), vec3(0.006, 0.075, 0.14), uVivid);
  vec3 glowWater = mix(vec3(0.04, 0.16, 0.13), vec3(0.035, 0.25, 0.22), uVivid);
  vec3 nightAmbient = vec3(0.015, 0.032, 0.068) * nightTone * uNight * (0.65 + 0.35 * uMoonL);
  vec3 body = (deepWater + glowWater * sss) * (uAmb * 2.4 * (1.0 - 0.4 * uCloud - 0.35 * uRain) + uSunL * max(dot(n, uSun), 0.0) * 0.35 + nightAmbient);

  vec3 col = mix(body, refl, F);

  vec2 wd = vec2(cos(uWDir), sin(uWDir));
  float fs = texture2D(uNrm, vec2(dot(p.xz, wd) * 0.09 - uTime * 0.07, dot(p.xz, vec2(-wd.y, wd.x)) * 0.36)).b;
  float crest = smoothstep(0.50, 1.0, h0 * 1.25 + fs * 0.8 - 0.25 + uWind * 0.2);
  float ftex = smoothstep(0.45, 0.75, n1.b) * smoothstep(0.35, 0.7, n2.a);
  float foam = clamp(crest * smoothstep(0.45, 0.9, uWind) * (0.25 + 1.1 * ftex) * (1.0 - clamp(t / 600.0, 0.0, 1.0)), 0.0, 1.0);
  float dayW2 = clamp((uSun.y + 0.03) / 0.20, 0.0, 1.0);
  float sunsetWarm2 = smoothstep(0.38, 0.02, uSun.y) * (1.0 - smoothstep(0.45, 0.85, uCloud));
  vec3 seaSun = mix(vec3(0.95, 0.97, 1.0) * dot(uSunL, vec3(0.30, 0.59, 0.11)), mix(uSunL, uSunsetWaterGlint, uSunsetStr * 0.65), sunsetWarm2);
  vec3 nightFoam = vec3(0.24, 0.34, 0.50) * nightTone * uNight * (0.4 + 0.6 * uMoonL);
  vec3 foamC = (uAmb * 1.8 + mix(uSunL, seaSun, dayW2) * (0.25 + 0.5 * max(dot(n, uSun), 0.0)) + nightFoam) * 0.8;
  col = mix(col, foamC, foam * 0.8);

  float spray = foam * smoothstep(0.5, 1.0, uWind);
  col += foamC * step(1.0 - spray * 0.07, hash(floor(gl_FragCoord.xy * 0.6) + floor(uTime * 28.0))) * 0.9;
  col = mix(col, foamC * 0.9, smoothstep(0.6, 1.0, uWind) * 0.18 * exp(-t * 0.004));

  float fg = 1.0 - exp(-t * (0.0007 + uFog * 0.014 + uRain * 0.003));
  vec3 horizonFogCol = skyBase(normalize(vec3(rd.x, 0.012, rd.z))) * (1.0 + uFog * 0.42);
  col = mix(col, horizonFogCol, fg);
  return col;
}

float rainL(vec2 uv) {
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float N = 42.0 + fi * 38.0;
    vec2 q = vec2(uv.x + uv.y * 0.28 * (0.3 + uWind), uv.y);
    float col = floor(q.x * N);
    float rnd = hash(vec2(col, fi * 7.3 + 1.0));
    float lx = abs(fract(q.x * N) - 0.5);
    float y = fract(q.y * (1.1 + fi * 0.45) + uTime * (1.3 + fi * 0.55) * (0.7 + rnd) + rnd * 9.0);
    float len = 0.10 + 0.12 * rnd;
    float st = smoothstep(1.0 - len, 1.0, y) * (1.0 - smoothstep(0.985, 1.0, y));
    s += smoothstep(0.13, 0.05, lx) * st * step(0.42, rnd) * (0.55 - 0.16 * fi);
  }
  return s;
}

vec3 filmicTone(vec3 x) {
  vec3 acesCurve = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  float peak = max(x.r, max(x.g, x.b));
  float compPeak = (peak * (1.95 * peak + 0.07)) / (peak * (1.88 * peak + 0.62) + 0.11);
  vec3 hueKept = x * (compPeak / max(peak, 1e-4));
  float coreDesat = smoothstep(1.1, 4.2, peak) * 0.26;
  vec3 warmCore = vec3(compPeak) * vec3(1.0, 0.94, 0.82);
  vec3 sunsetCurve = clamp(mix(hueKept, warmCore, coreDesat), 0.0, 1.0);
  return mix(acesCurve, sunsetCurve, 0.55 + 0.45 * uSunsetStr);
}

void main() {
  float normBase = max(uNormBase, 2.0);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / normBase;
  float sw = uWind * uWind * uWind;
  vec3 ro = vec3(0.0, 4.5 + sin(uTime * 0.6) * 0.7 * sw, 0.0);
  float rl = sin(uTime * 0.45) * 0.04 * sw + uLook.y;
  vec2 uv2 = vec2(uv.x * cos(rl) - uv.y * sin(rl), uv.x * sin(rl) + uv.y * cos(rl));
  vec3 rd = normalize(vec3(uv2.x + uTilt.x * 0.12, uv2.y + uTilt.y * 0.12 - 0.10 + tan(uLook.x) * 1.15, 1.15));

  vec3 c = rd.y >= 0.0 ? sky(rd, true) : sea(ro, rd);
  {
    vec3 g1;
    vec4 ob = objects(rd, g1);
    c = mix(c, ob.rgb, ob.a) + g1;
  }
  c *= 1.0 - 0.4 * uRain * smoothstep(0.45, 1.0, uWind);
  c = filmicTone(c);
  c = pow(c, vec3(1.0 / 2.2));
  c += vec3(0.8, 0.85, 0.95) * rainL(uv) * uRain * 0.55;

  if (uVivid > 0.5) {
    float vl = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(vl), c, 1.22);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
  } else {
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.20);
  }

  c += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.018;
  vec2 vigUv = gl_FragCoord.xy / uRes - 0.5;
  c *= 1.0 - 0.22 * smoothstep(0.45, 0.85, length(vigUv));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

export const GLASS_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uScene, uOv, uShip;
uniform vec2 uRes, uSceneRes;
uniform vec4 uShipReflect;
uniform float uTime, uRain, uFog, uDrops;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 bicubic(vec2 uv) {
  vec2 tc = uv * uSceneRes, tc1 = floor(tc - 0.5) + 0.5, f = tc - tc1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, o12 = w2 / w12;
  vec2 t0 = (tc1 - 1.0) / uSceneRes, t3 = (tc1 + 2.0) / uSceneRes, t12 = (tc1 + o12) / uSceneRes;
  vec3 c = texture2D(uScene, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y)
         + texture2D(uScene, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y)
         + texture2D(uScene, t12).rgb * (w12.x * w12.y)
         + texture2D(uScene, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y)
         + texture2D(uScene, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
  return max(c / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
}

vec4 dropShape(vec2 p, vec2 c, vec2 rad, float seed, out float caus) {
  vec2 q = (p - c) / rad;
  float an = atan(q.y, q.x);
  float wob = 1.0 + 0.1 * sin(3.0 * an + seed * 6.0) + 0.06 * sin(5.0 * an + seed * 11.0);
  float r = length(q) / wob;
  float inside = smoothstep(1.0, 0.88, r);
  vec2 off = -q * rad * (1.5 + 0.9 * r * r) * inside;
  float hl = smoothstep(0.3, 0.0, length(q - vec2(-0.38, 0.42))) * inside;
  float edge = smoothstep(0.5, 1.0, r) * inside;
  caus = smoothstep(0.5, 0.95, r) * smoothstep(-0.2, 0.9, -q.y / (length(q) + 0.001)) * inside;
  return vec4(off, hl, edge);
}

void layerStatic(vec2 uv, float sc, float seed, float prob, out vec2 off, out float hl, out float edge, out float caus) {
  float asp = uRes.x / uRes.y;
  vec2 st = vec2(uv.x * asp, uv.y) * sc;
  vec2 id = floor(st), f = fract(st);
  float h = hash(id + seed), h2 = hash(id + seed + 11.3), h3 = hash(id + seed + 23.7);
  float life = fract(uTime * (0.008 + 0.012 * h2) + h3);
  float vis = smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.8, life) * step(h, prob);
  vec2 c = vec2(0.25 + 0.5 * h2, 0.25 + 0.5 * h3);
  float rr = 0.08 + 0.22 * h * h / (prob + 0.01);
  rr = min(rr, 0.3);
  vec2 rad = vec2(rr, rr * (1.1 + 0.25 * h2));
  vec4 d = dropShape(f, c, rad, h + seed, caus);
  caus *= vis;
  off = d.xy * vis / vec2(sc * asp, sc);
  hl = d.z * vis;
  edge = d.w * vis;
}

void layerSlide(vec2 uv, float sc, float seed, float prob, out vec2 off, out float hl, out float edge, out float caus, out float trail) {
  float asp = uRes.x / uRes.y;
  vec2 st = vec2(uv.x * asp, uv.y * 0.55) * sc;
  vec2 id = floor(st), f = fract(st);
  float h = hash(id + seed), h2 = hash(id + seed + 11.3), h3 = hash(id + seed + 23.7);
  off = vec2(0.0);
  hl = edge = caus = trail = 0.0;
  float on = step(h, prob);
  if (on < 0.5) return;
  float ph = uTime * (0.045 + 0.05 * h2) + h3;
  float y = fract(ph + 0.05 * sin(ph * 21.0 + h * 9.0));
  float head = 1.0 - y;
  float xh = 0.5 + (h2 - 0.5) * 0.4 + 0.03 * sin(f.y * 8.0 + h3 * 6.0);
  float L = 1.1;
  float above = f.y - head;
  float tw = 0.02 * (1.0 - 0.5 * clamp(above / L, 0.0, 1.0));
  float tl = smoothstep(tw, tw * 0.3, abs(f.x - xh)) * step(0.0, above) * step(above, L) * (1.0 - above / L);
  trail = tl;
  off += vec2((f.x - xh) / tw * 0.0016, 0.0) * tl;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float by = head + 0.16 + fi * 0.17;
    float bh = hash(id + seed + fi * 7.7);
    if (bh > 0.35 && by < head + L) {
      float rr = 0.03 + 0.015 * (1.0 - fi * 0.2);
      float cc;
      vec4 d = dropShape(f, vec2(xh + (bh - 0.5) * 0.03, by), vec2(rr, rr * 1.15), bh, cc);
      off += d.xy / vec2(sc * asp, sc * 0.55);
      hl += d.z;
      edge = max(edge, d.w);
      caus += cc;
    }
  }
  float rr = 0.06 + 0.05 * h2;
  float cc;
  vec4 d = dropShape(f, vec2(xh, head), vec2(rr, rr * 1.55), h, cc);
  off += d.xy / vec2(sc * asp, sc * 0.55);
  hl += d.z;
  edge = max(edge, d.w);
  caus += cc;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 off = vec2(0.0);
  float hl = 0.0, edge = 0.0, caus = 0.0, tr = 0.0;
  if (uDrops > 0.5 && uRain > 0.03) {
    vec2 o;
    float a, b, c, t;
    layerSlide(uv, 8.0, 3.1, uRain * 0.8 + 0.06, o, a, b, c, t);
    off += o; hl += a; edge = max(edge, b); caus += c; tr = max(tr, t);
    layerStatic(uv, 9.0, 17.0, uRain * 0.8 + 0.04, o, a, b, c);
    off += o; hl += a; edge = max(edge, b); caus += c;
    layerStatic(uv, 17.0, 41.0, uRain * 0.85 + 0.05, o, a, b, c);
    off += o * 0.9; hl += a; edge = max(edge, b); caus += c;
    layerStatic(uv, 52.0, 71.0, uRain * 0.7 + uFog * 0.3, o, a, b, c);
    off += o * 0.5; hl += a * 0.5; edge = max(edge, b * 0.6);
  }
  vec2 suv = clamp(uv + off, 0.001, 0.999);
  vec3 c = bicubic(suv);
  c += (c - texture2D(uScene, suv).rgb) * 0.55;
  if (uShipReflect.w > 0.5) {
    float wl = uShipReflect.x;
    if (suv.y < wl) {
      float dy = wl - suv.y;
      float ripple = uShipReflect.z * (sin(suv.y * 135.0 + uTime * 3.6) + 0.55 * cos(suv.x * 70.0 - uTime * 2.3));
      vec2 ruv = vec2(clamp(suv.x + ripple, 0.001, 0.999), clamp(wl + dy * (0.94 + 0.12 * sin(suv.y * 45.0 + uTime * 2.1)), 0.001, 0.999));
      vec4 rCol = texture2D(uShip, ruv);
      float atten = exp(-dy * 11.5) * uShipReflect.y;
      c = mix(c, rCol.rgb * 0.88, rCol.a * atten);
    }
    vec4 shipCol = texture2D(uShip, suv);
    c = c * (1.0 - shipCol.a) + clamp(shipCol.rgb, 0.0, shipCol.a);
  }
  {
    vec4 ov = texture2D(uOv, vec2(suv.x, 1.0 - suv.y));
    c = mix(c, ov.rgb, ov.a);
  }
  float lum = dot(c, vec3(0.33));
  c *= 1.0 - edge * 0.42;
  c += vec3(0.9, 0.95, 1.0) * caus * 0.22 * (0.35 + lum);
  c += vec3(1.0) * hl * 0.55;
  c = mix(c, c * 1.2 + 0.03, tr * 0.8);
  c = mix(c, vec3(dot(c, vec3(0.33))) * 1.04 + 0.01, uFog * 0.22);
  c += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.3) - 1.0) / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
