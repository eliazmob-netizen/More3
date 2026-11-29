export type QualityMode = 'auto' | 'eco' | 'max';
export type LighthouseMode = 'fixed' | 'slow' | 'fast';
export type ColorProfile = 'vivid' | 'real';

export type ShipId = 'vingilot_large' | 'vingilot_mini';
export type ShipRotationMode = 'single' | 'random_all';
export type ShipQuality = 'auto' | 'low' | 'good' | 'best';
export type WallpaperScrollMode = 'fixed' | 'panorama';

export type PresetId =
  | 'auto_full'
  | 'auto_clear_time'
  | 'clear_noon'
  | 'daily_sunset'
  | 'manual'
  | 'custom_1'
  | 'custom_2'
  | 'custom_3';

export interface CustomPresetSlot {
  id: 'custom_1' | 'custom_2' | 'custom_3';
  name: string;
  saved: boolean;
  snapshot: Partial<SeaState> | null;
}

export interface ShipCatalogEntry {
  id: ShipId;
  title: string;
  subtitle: string;
  mastCount: number;
  sailCount: number;
  oarPairs: number;
}

export const SHIP_CATALOG: ShipCatalogEntry[] = [
  {
    id: 'vingilot_large',
    title: 'Большой Вингилот',
    subtitle: 'Трёхмачтовый лебедь · 7 пар вёсел',
    mastCount: 3,
    sailCount: 6,
    oarPairs: 7,
  },
  {
    id: 'vingilot_mini',
    title: 'Малый Вингилот',
    subtitle: 'Ладья под одним парусом · пара вёсел',
    mastCount: 1,
    sailCount: 1,
    oarPairs: 1,
  },
];

export const SHIP_QUALITY_SPECS: Record<ShipQuality, { textureMaxSize: number; fboScale: number }> = {
  auto: { textureMaxSize: 512, fboScale: 0.72 },
  low: { textureMaxSize: 256, fboScale: 0.45 },
  good: { textureMaxSize: 512, fboScale: 0.75 },
  best: { textureMaxSize: 1024, fboScale: 1.0 },
};

export type SunsetVariantId = 'golden' | 'coral' | 'crimson' | 'pastel' | 'violet';
export type SunsetMode = 'auto' | 'random' | SunsetVariantId;

export interface SunsetPalette {
  id: SunsetVariantId;
  label: string;
  /** Warm glow near horizon and around low sun (linear RGB) */
  horizonGlow: [number, number, number];
  /** Upper twilight sky / Belt of Venus / zenith tint (linear RGB) */
  zenithTint: [number, number, number];
  /** Underside and sunward rim color of sunset-lit clouds (linear RGB) */
  cloudWarm: [number, number, number];
  /** Shadowed upper/back side of sunset clouds (linear RGB) */
  cloudCool: [number, number, number];
  /** Specular sun glitter path color on water waves (linear RGB) */
  waterGlint: [number, number, number];
  /** Recommended weather/sky atmosphere mood when sampling this preset manually */
  suggestedCloud?: number;
  suggestedWind?: number;
  suggestedFog?: number;
}

export interface SeaState {
  t: number;
  lat: number;
  lon: number;
  utcOffsetSeconds: number | null;
  cityName: string;
  cam: number;
  camPitch: number;
  windDir: number;
  wind: number;
  cloud: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  rain: number;
  fog: number;
  storm: number;
  flash: number;
  bolt: number;
  realTime: boolean;
  fastDay: boolean;
  doy: number;
  lhOn: boolean;
  lhMode: LighthouseMode;
  shipOn: boolean;
  birdsOn: boolean;
  dropsOn: boolean;
  fastShip: boolean;
  autoMode: boolean;
  gyroMode: boolean;
  scenicMoon: boolean;
  nightShade: number;
  scrollMode: WallpaperScrollMode;
  qualityMode: QualityMode;
  colorProfile: ColorProfile;
  sunsetMode: SunsetMode;
  activeSunsetId: SunsetVariantId;
  showWeatherHud: boolean;
  temperatureC: number | null;
  weatherCode: number;
  precipitationMm: number;
  selectedShipId: ShipId;
  shipRotationMode: ShipRotationMode;
  shipQuality: ShipQuality;
}

export interface WeatherPreset {
  id: string;
  label: string;
  wind: number;
  cloud: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  rain: number;
  fog: number;
  storm: number;
}

export interface FpsStats {
  fps: number;
  sceneWidth: number;
  sceneHeight: number;
  screenWidth: number;
  screenHeight: number;
}

export interface FrameParams {
  bow: number;
  lh: number;
  lhMode: LighthouseMode;
  lhFixedB: number;
  ship: number;
  night2: number;
  nightShade: number;
  obj: [number, number, number];
  bolt: number;
  sun: [number, number, number];
  sunL: [number, number, number];
  sunD: [number, number, number];
  moon: [number, number, number];
  moonPh: number;
  moonL: number;
  exp: number;
  pole: [number, number, number];
  starRot: number;
  star: number;
  elDeg: number;
  over: number;
  wdir: number;
  cloud: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  wind: number;
  rain: number;
  fog: number;
  flash: number;
  sunsetStrength: number;
  sunsetPalette: SunsetPalette;
}

export interface LightModel {
  dayF: number;
  night: number;
  sun: [number, number, number];
  amb: [number, number, number];
  sunL: [number, number, number];
  hazeColor: [number, number, number];
  sunsetWarm: [number, number, number];
  sunsetStrength: number;
}

export interface GullState {
  x: number;
  y: number;
  z: number;
  psi: number;
  th: number;
  ph: number;
  v: number;
  fl: number;
  A: number;
  mode: 'flap' | 'glide' | 'soar';
  mt: number;
  tx: number;
  ty: number;
  tz: number;
  sc: number;
  turn: number;
  circ: number;
}

export interface OarSplash {
  x: number;
  z: number;
  age: number;
}

export interface ShipState {
  x: number;
  z: number;
  psi: number;
  shipId: ShipId;
  fast: boolean;
  bob: number;
  pitch: number;
  heel: number;
  oarDeploy: number;
  oarPhase: number;
  curve: number;
  wake: Array<{ x: number; z: number; age: number }>;
  splashes: OarSplash[];
  wakeT: number;
  splashCooldown: number;
}
