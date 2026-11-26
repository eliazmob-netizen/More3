import type { SeaState, SunsetMode, SunsetPalette, SunsetVariantId } from './types';

export const SUNSET_VARIANTS: Record<SunsetVariantId, SunsetPalette> = {
  golden: {
    id: 'golden',
    label: 'Золотой горизонт',
    horizonGlow: [1.0, 0.56, 0.22],
    zenithTint: [0.16, 0.30, 0.62],
    cloudWarm: [1.0, 0.64, 0.30],
    cloudCool: [0.30, 0.36, 0.56],
    waterGlint: [1.0, 0.68, 0.34],
    suggestedCloud: 0.24,
    suggestedWind: 0.20,
    suggestedFog: 0.0,
  },
  coral: {
    id: 'coral',
    label: 'Коралловый бриз',
    horizonGlow: [1.0, 0.42, 0.26],
    zenithTint: [0.22, 0.25, 0.58],
    cloudWarm: [1.0, 0.46, 0.34],
    cloudCool: [0.29, 0.31, 0.52],
    waterGlint: [1.0, 0.52, 0.34],
    suggestedCloud: 0.44,
    suggestedWind: 0.26,
    suggestedFog: 0.0,
  },
  crimson: {
    id: 'crimson',
    label: 'Алый закат',
    horizonGlow: [0.98, 0.28, 0.16],
    zenithTint: [0.18, 0.19, 0.46],
    cloudWarm: [1.0, 0.34, 0.22],
    cloudCool: [0.22, 0.22, 0.38],
    waterGlint: [1.0, 0.40, 0.22],
    suggestedCloud: 0.62,
    suggestedWind: 0.42,
    suggestedFog: 0.02,
  },
  pastel: {
    id: 'pastel',
    label: 'Пастельный персик',
    horizonGlow: [1.0, 0.66, 0.52],
    zenithTint: [0.34, 0.40, 0.68],
    cloudWarm: [1.0, 0.72, 0.60],
    cloudCool: [0.46, 0.48, 0.66],
    waterGlint: [1.0, 0.74, 0.58],
    suggestedCloud: 0.36,
    suggestedWind: 0.14,
    suggestedFog: 0.16,
  },
  violet: {
    id: 'violet',
    label: 'Сиреневые сумерки',
    horizonGlow: [0.96, 0.40, 0.44],
    zenithTint: [0.22, 0.18, 0.50],
    cloudWarm: [0.98, 0.46, 0.52],
    cloudCool: [0.26, 0.24, 0.46],
    waterGlint: [0.98, 0.50, 0.48],
    suggestedCloud: 0.48,
    suggestedWind: 0.22,
    suggestedFog: 0.04,
  },
};

export const SUNSET_VARIANT_ORDER: SunsetVariantId[] = [
  'coral',
  'golden',
  'crimson',
  'pastel',
  'violet',
];

export function pickRandomSunset(excludeId?: SunsetVariantId): SunsetVariantId {
  const pool = excludeId
    ? SUNSET_VARIANT_ORDER.filter((id) => id !== excludeId)
    : SUNSET_VARIANT_ORDER;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Selects the most natural sunset palette for the current weather when SunsetMode === 'auto',
 * or returns the active/selected preset when manual.
 */
export function resolveSunsetPalette(
  mode: SunsetMode,
  activeId: SunsetVariantId,
  state: Pick<SeaState, 'cloud' | 'rain' | 'fog' | 'storm' | 'wind'>,
): SunsetPalette {
  if (mode === 'auto') {
    if (state.fog >= 0.28) {
      return SUNSET_VARIANTS.pastel;
    }
    if (state.storm > 0.4 || state.rain >= 0.45 || state.cloud >= 0.72) {
      return SUNSET_VARIANTS.crimson;
    }
    if (state.cloud >= 0.46 && state.wind >= 0.35) {
      return SUNSET_VARIANTS.violet;
    }
    if (state.cloud >= 0.28) {
      return SUNSET_VARIANTS.coral;
    }
    if (state.fog >= 0.08) {
      return SUNSET_VARIANTS.pastel;
    }
    return SUNSET_VARIANTS.golden;
  }

  if (mode === 'random') {
    return SUNSET_VARIANTS[activeId] ?? SUNSET_VARIANTS.coral;
  }

  return SUNSET_VARIANTS[mode] ?? SUNSET_VARIANTS.coral;
}
