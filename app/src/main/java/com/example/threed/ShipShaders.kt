package com.example.threed

/**
 * Strict OpenGL ES 2.0 / GLSL ES 1.00 shaders for rendering the 3D Vingilot vessels
 * directly aligned with the ocean shader camera and lit by the live sea-and-sky atmosphere.
 */
object ShipShaders {

    const val VERTEX_SHADER = """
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

    // uModel columns carry uniform scale along ship axes; normalizing gives exact world normal/tangent
    vNormal = normalize((uModel * vec4(norm, 0.0)).xyz);
    vTangent = normalize((uModel * vec4(aTangent, 0.0)).xyz);
    vUV = aUV;
    gl_Position = uVP * worldPos;
}
"""

    const val FRAGMENT_SHADER = """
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
    // Discard keel below instantaneous water trough so vessel rides realistically inside the wave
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

    // Wet Nimbrethil hull planking near the sea waterline
    if (uIsSail < 0.5 && uEmissiveBoost < 0.01 && vWorldPos.y < uWaterlineY + 0.65) {
        float wet = smoothstep(uWaterlineY + 0.65, uWaterlineY - 0.12, vWorldPos.y);
        albedo *= mix(1.0, 0.64, wet);
        rough = mix(rough, 0.07, wet);
        specScale *= mix(1.0, 1.55, wet);
    }

    // Hemisphere ambient + sun directional + moon fill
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

    // Secondary moonlight directional fill at night/dusk
    vec3 Lm = normalize(uMoonDir);
    float mDiff = max(dot(worldN, Lm), 0.0);
    vec3 Hm = normalize(Lm + V);
    float mSpec = pow(max(dot(worldN, Hm), 0.0), shininess * 0.8);
    color += albedo * uMoonColor * mDiff * 0.75 * texAo;
    color += specTint * uMoonColor * mSpec * specScale * 0.45;

    // Procedural Sky / Sea IBL environment reflections
    vec3 R = reflect(-V, worldN);
    vec3 envCol = sampleProceduralIBL(R, L);
    float NdotV = max(dot(worldN, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.8);
    float envWeight = (mix(0.06, 0.56, uMetallic) + fresnel * 0.34 + sheenMask * 0.16) * (1.0 - rough * 0.78) * texAo;
    color += mix(vec3(1.0), albedo, uMetallic * 0.8) * envCol * envWeight;

    // Silver-linen sail backlighting & sheen
    if (uIsSail > 0.5) {
        float backLight = pow(max(dot(V, -L), 0.0), 2.2) * 0.46;
        float silverThreadSheen = pow(1.0 - NdotV, 2.0) * (0.20 + 0.18 * sheenMask);
        color += albedo * uSunColor * backLight;
        color += albedo * hemiAmbient * wrapDiff * 0.25;
        color += vec3(0.90, 0.95, 1.0) * silverThreadSheen;
    }

    // Masthead Silmaril radiant starlight point light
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

    // Fresnel rim highlight
    color += mix(uSunColor, vec3(0.82, 0.92, 1.0), 0.55) * fresnel * (0.14 + 0.16 * uMetallic) * texAo;

    // Emissive Silmaril & lantern cores
    if (uEmissiveBoost > 0.01) {
        float coreGlow = 0.75 + 0.25 * NdotV;
        vec3 emCol = uEmissiveBoost > 2.5 ? vec3(1.0, 0.98, 0.92) : vec3(0.88, 0.95, 1.0);
        color += emCol * uEmissiveBoost * (uEmissiveBoost > 2.5 ? (0.45 + 0.55 * uSilmarilGlow) : 1.0) * coreGlow;
    }

    // Distance atmospheric horizon fog matching ocean scene shader
    float dist = length(uCameraPos - vWorldPos);
    float fogFactor = 1.0 - exp(-dist * (0.00055 + 0.0022 * uFogAmt));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.92));

    // Soft ACES filmic rolloff & gamma consistency
    color = color / (1.0 + color * 0.25);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
"""
}
