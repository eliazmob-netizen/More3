import { useState } from 'react';
import {
  Anchor,
  BookOpen,
  CloudMoon,
  Compass,
  Crosshair,
  Layers,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sunset,
  X,
} from 'lucide-react';
import { formatHours } from '../simulation/atmosphere';
import { SUNSET_VARIANT_ORDER, SUNSET_VARIANTS } from '../simulation/sunsets';
import {
  SHIP_CATALOG,
  type ColorProfile,
  type FpsStats,
  type LighthouseMode,
  type QualityMode,
  type SeaState,
  type ShipQuality,
  type ShipRotationMode,
  type SunsetMode,
  type SunsetPalette,
  type WallpaperScrollMode,
  type WeatherPreset,
} from '../simulation/types';
import { ShipPreviewThumb } from './ShipPreviewThumb';

export const WEATHER_PRESETS: WeatherPreset[] = [
  { id: 'clear', label: 'Ясно', wind: 0.16, cloud: 0.12, cloudLow: 0.08, cloudMid: 0.12, cloudHigh: 0.15, rain: 0, fog: 0, storm: 0 },
  { id: 'breeze', label: 'Бриз', wind: 0.34, cloud: 0.38, cloudLow: 0.28, cloudMid: 0.42, cloudHigh: 0.36, rain: 0, fog: 0, storm: 0 },
  { id: 'cloudy', label: 'Облачно', wind: 0.42, cloud: 0.62, cloudLow: 0.55, cloudMid: 0.65, cloudHigh: 0.48, rain: 0, fog: 0, storm: 0 },
  { id: 'overcast', label: 'Пасмурно', wind: 0.5, cloud: 0.86, cloudLow: 0.82, cloudMid: 0.88, cloudHigh: 0.65, rain: 0.05, fog: 0.08, storm: 0 },
  { id: 'rain', label: 'Дождь', wind: 0.58, cloud: 0.88, cloudLow: 0.86, cloudMid: 0.9, cloudHigh: 0.7, rain: 0.68, fog: 0.15, storm: 0 },
  { id: 'storm', label: 'Шторм', wind: 0.94, cloud: 0.96, cloudLow: 0.95, cloudMid: 0.95, cloudHigh: 0.8, rain: 0.92, fog: 0.2, storm: 1 },
  { id: 'fog', label: 'Туман', wind: 0.14, cloud: 0.48, cloudLow: 0.42, cloudMid: 0.44, cloudHigh: 0.3, rain: 0, fog: 0.78, storm: 0 },
];

interface ControlsDrawerProps {
  seaState: SeaState;
  simHours: number;
  solarElDeg: number;
  activePalette: SunsetPalette;
  fpsStats: FpsStats;
  showFps: boolean;
  sourceStatus: string;
  cityQuery: string;
  isSearchingCity: boolean;
  isOpen: boolean;
  isFramingHomeCenter: boolean;
  isExploring: boolean;
  onToggleOpen: () => void;
  onOpenPresets: () => void;
  onOpenGuide: () => void;
  onToggleFramingHomeCenter: () => void;
  onResetExplore: () => void;
  onToggleFps: () => void;
  onAutoWeather: () => void;
  onSelectSunsetMode: (mode: SunsetMode) => void;
  onRollRandomSunset: () => void;
  onFrameSunsetLighthouse: () => void;
  onFrameSunsetMoon: () => void;
  onFrameAugustNight: () => void;
  onFrameCloudyNight: () => void;
  onSelectTimePreset: (preset: 'dawn' | 'noon' | 'sunset' | 'dusk' | 'night') => void;
  onSelectWeatherPreset: (preset: WeatherPreset) => void;
  onSelectRainbow: () => void;
  onCallShip: () => void;
  onToggleGyro: () => void;
  onUpdateState: (patch: Partial<SeaState>, bumpTime?: boolean) => void;
  onCityQueryChange: (q: string) => void;
  onSearchCity: () => void;
}

function SliderRow({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-xs text-slate-200">
      <span className="w-20 shrink-0 text-slate-300/85">{label}</span>
      <input
        type="range"
        className="ocean-slider min-w-0 flex-1"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span className="font-mono-tabular w-11 shrink-0 text-right text-[11px] text-slate-300">
        {valueText}
      </span>
    </label>
  );
}

export function ControlsDrawer({
  seaState,
  simHours,
  solarElDeg,
  activePalette,
  fpsStats,
  showFps,
  sourceStatus,
  cityQuery,
  isSearchingCity,
  isOpen,
  isFramingHomeCenter,
  isExploring,
  onToggleOpen,
  onOpenPresets,
  onOpenGuide,
  onToggleFramingHomeCenter,
  onResetExplore,
  onToggleFps,
  onAutoWeather,
  onSelectSunsetMode,
  onRollRandomSunset,
  onFrameSunsetLighthouse,
  onFrameSunsetMoon,
  onFrameAugustNight,
  onFrameCloudyNight,
  onSelectTimePreset,
  onSelectWeatherPreset,
  onSelectRainbow,
  onCallShip,
  onToggleGyro,
  onUpdateState,
  onCityQueryChange,
  onSearchCity,
}: ControlsDrawerProps) {
  const [activeTab, setActiveTab] = useState<'sunset' | 'weather' | 'ships' | 'scene'>('sunset');

  const mainSectionClass =
    'space-y-2.5 rounded-2xl border border-sky-200/22 bg-[#0d1d34]/95 p-3 shadow-md';
  const mainHeadingClass = 'text-[13px] font-bold tracking-wide text-white';
  const subGroupClass = 'space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-2.5';

  const nightPct = Math.round(seaState.nightShade * 100);
  const nightLabel = nightPct > 0 ? `+${nightPct}%` : `${nightPct}%`;

  return (
    <>
      {showFps && (
        <div className="pointer-events-none fixed top-4 left-4 z-20 font-mono-tabular text-[11px] text-slate-200/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
          {fpsStats.fps} к/с · {fpsStats.sceneWidth}×{fpsStats.sceneHeight}
        </div>
      )}

      {isFramingHomeCenter && (
        <div className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-amber-400/55 bg-[#09172a]/92 px-4 py-2.5 shadow-xl backdrop-blur-md">
          <span className="text-xs font-semibold text-amber-100">
            Проведите пальцем, чтобы зафиксировать ключевой экран ({Math.round(seaState.cam)}° ·{' '}
            {seaState.camPitch >= 0 ? `+${seaState.camPitch.toFixed(0)}°` : `${seaState.camPitch.toFixed(0)}°`})
          </span>
          <button
            type="button"
            onClick={onToggleFramingHomeCenter}
            className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            Готово
          </button>
        </div>
      )}

      {!isFramingHomeCenter && isExploring && !isOpen && (
        <div className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-sky-300/30 bg-[#081526]/86 px-3.5 py-2 shadow-lg backdrop-blur-md">
          <span className="text-[11px] text-slate-200">Временный осмотр (ключевой кадр сохранён)</span>
          <button
            type="button"
            onClick={onResetExplore}
            className="rounded-lg bg-sky-400/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-400/30"
          >
            Вернуть кадр
          </button>
        </div>
      )}

      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenPresets}
          title="Режимы и предустановки"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/20 bg-[#081526]/82 px-3.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-[#0f233f] focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
        >
          <Layers className="h-3.5 w-3.5 text-sky-300" />
          <span>Пресеты</span>
        </button>

        <button
          type="button"
          onClick={onRollRandomSunset}
          title="Случайный красивый закат"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/18 bg-[#081526]/75 px-3.5 text-xs font-semibold text-amber-100 backdrop-blur-md transition hover:bg-[#0f233f] focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
        >
          <Shuffle className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Новый закат</span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          onDoubleClick={onToggleFps}
          aria-label={isOpen ? 'Закрыть настройки' : 'Открыть настройки'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#081526]/82 text-slate-100 backdrop-blur-md transition hover:bg-[#0f233f] focus-visible:outline-2 focus-visible:outline-amber-400 shrink-0"
        >
          {isOpen ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
        </button>
      </div>

      {isOpen && (
        <aside className="fixed right-4 bottom-4 z-20 flex max-h-[calc(100vh-5rem)] w-[min(calc(100vw-2rem),430px)] md:w-[min(calc(100vw-2rem),560px)] flex-col overflow-hidden rounded-3xl border border-white/20 bg-[#07111e]/94 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2 border-b border-white/14 bg-[#0c1b30] px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">Ручная настройка сцены</p>
              <p className="font-mono-tabular truncate text-[11px] text-slate-300/85">
                Солнце {solarElDeg.toFixed(1)}° · {activePalette.label} · {formatHours(simHours)}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenGuide}
                title="Открыть подробный гид"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300/30 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Гид</span>
              </button>
              <button
                type="button"
                onClick={onAutoWeather}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition whitespace-nowrap ${
                  seaState.autoMode
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-white/20 bg-white/10 text-slate-100 hover:bg-white/16'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Авто</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 border-b border-white/14 bg-[#091525] p-2">
            {(
              [
                ['sunset', 'Закаты'],
                ['weather', 'Погода'],
                ['ships', 'Корабли'],
                ['scene', 'Сцена'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`rounded-xl py-2 text-xs font-bold transition whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'border border-white/10 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ocean-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
            {activeTab === 'sunset' && (
              <>
                <div className={mainSectionClass}>
                  <div className="flex items-center justify-between">
                    <span className={mainHeadingClass}>Режим заката</span>
                    <span className="text-[11px] text-slate-300/75">
                      {seaState.sunsetMode === 'auto'
                        ? 'Подбирается по погоде'
                        : seaState.sunsetMode === 'random'
                          ? 'Случайный в ручном режиме'
                          : 'Выбран вручную'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectSunsetMode('auto')}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                        seaState.sunsetMode === 'auto'
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/12'
                      }`}
                    >
                      По погоде
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSunsetMode('random')}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                        seaState.sunsetMode === 'random'
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/12'
                      }`}
                    >
                      Случайный (ручной)
                    </button>
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>
                    Палитра неба, облаков и воды
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SUNSET_VARIANT_ORDER.map((id) => {
                      const variant = SUNSET_VARIANTS[id];
                      const selected =
                        seaState.sunsetMode === id ||
                        (seaState.sunsetMode !== 'auto' && seaState.activeSunsetId === id);
                      const sw = `rgb(${Math.round(variant.horizonGlow[0] * 255)}, ${Math.round(
                        variant.horizonGlow[1] * 255,
                      )}, ${Math.round(variant.horizonGlow[2] * 255)})`;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectSunsetMode(id)}
                          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                            selected
                              ? 'border border-amber-400/70 bg-amber-500/20 font-semibold text-white'
                              : 'border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                            style={{ backgroundColor: sw }}
                          />
                          <span className="truncate">{variant.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={onFrameSunsetLighthouse}
                      className="flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.05] px-3 py-2 text-left text-xs text-amber-200 transition hover:bg-white/12 whitespace-nowrap"
                    >
                      <Sunset className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span className="truncate">Закат и маяк</span>
                    </button>
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>
                    Ночные и сумеречные сцены
                  </span>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={onFrameSunsetMoon}
                      className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-2 text-left text-xs text-amber-100 transition hover:bg-white/12 whitespace-nowrap"
                    >
                      <Moon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="truncate">Закат + луна</span>
                    </button>
                    <button
                      type="button"
                      onClick={onFrameAugustNight}
                      className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-2 text-left text-xs text-sky-100 transition hover:bg-white/12 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                      <span className="truncate">Август и маяк</span>
                    </button>
                    <button
                      type="button"
                      onClick={onFrameCloudyNight}
                      className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-2 text-left text-xs text-slate-100 transition hover:bg-white/12 whitespace-nowrap"
                    >
                      <CloudMoon className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                      <span className="truncate">Облачная ночь</span>
                    </button>
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Время суток</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['dawn', 'Рассвет'],
                        ['noon', 'Полдень'],
                        ['sunset', 'Закат'],
                        ['dusk', 'Сумерки'],
                        ['night', 'Ночь'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectTimePreset(id)}
                        className="rounded-lg border border-white/12 bg-white/6 px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/14 whitespace-nowrap"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <SliderRow
                    label="Час"
                    valueText={formatHours(simHours)}
                    value={simHours}
                    min={0}
                    max={23.95}
                    step={0.05}
                    onChange={(v) =>
                      onUpdateState({ t: v, realTime: false, fastDay: false }, true)
                    }
                  />
                  <div className="flex gap-3 pt-1 text-xs text-slate-200">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.realTime}
                        onChange={(e) =>
                          onUpdateState({ realTime: e.target.checked, fastDay: false }, true)
                        }
                        className="accent-amber-500"
                      />
                      <span>По часам</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.fastDay}
                        onChange={(e) =>
                          onUpdateState({
                            fastDay: e.target.checked,
                            realTime: false,
                            autoMode: false,
                          })
                        }
                        className="accent-amber-500"
                      />
                      <span>Сутки за минуту</span>
                    </label>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'weather' && (
              <>
                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Город и живая погода</span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => onCityQueryChange(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && onSearchCity()}
                      placeholder="Город для реальной погоды"
                      className="min-w-0 flex-1 rounded-lg border border-white/14 bg-white/[0.05] px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-amber-400/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={onSearchCity}
                      disabled={isSearchingCity}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/16 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/18 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Найти</span>
                    </button>
                  </div>
                  {sourceStatus && (
                    <p className="text-[11px] leading-snug text-slate-300/85">{sourceStatus}</p>
                  )}
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Быстрая погода</span>
                  <div className="flex flex-wrap gap-1.5">
                    {WEATHER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectWeatherPreset(preset)}
                        className="rounded-lg border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/14 whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onSelectRainbow}
                      className="rounded-lg border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/14 whitespace-nowrap"
                    >
                      Радуга
                    </button>
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Параметры атмосферы</span>
                  <SliderRow
                    label="Облака"
                    valueText={`${Math.round(seaState.cloud * 100)}%`}
                    value={seaState.cloud}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) =>
                      onUpdateState({
                        autoMode: false,
                        cloud: v,
                        cloudLow: Math.min(1, v * 0.85),
                        cloudMid: Math.min(1, v * 0.95),
                        cloudHigh: Math.min(1, v * 0.72),
                      })
                    }
                  />
                  <SliderRow
                    label="Ветер"
                    valueText={`${Math.round(seaState.wind * 100)}%`}
                    value={seaState.wind}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) =>
                      onUpdateState({
                        autoMode: false,
                        wind: v,
                        storm: seaState.rain > 0.8 && v > 0.8 ? 1 : 0,
                      })
                    }
                  />
                  <SliderRow
                    label="Дождь"
                    valueText={`${Math.round(seaState.rain * 100)}%`}
                    value={seaState.rain}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) =>
                      onUpdateState({
                        autoMode: false,
                        rain: v,
                        storm: v > 0.8 && seaState.wind > 0.8 ? 1 : 0,
                      })
                    }
                  />
                  <SliderRow
                    label="Туман"
                    valueText={`${Math.round(seaState.fog * 100)}%`}
                    value={seaState.fog}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) => onUpdateState({ autoMode: false, fog: v })}
                  />
                </div>
              </>
            )}

            {activeTab === 'ships' && (
              <>
                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>
                    Выбор корабля
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {SHIP_CATALOG.map((entry) => {
                      const isSelected =
                        seaState.shipRotationMode === 'single' &&
                        seaState.selectedShipId === entry.id;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() =>
                            onUpdateState({
                              selectedShipId: entry.id,
                              shipRotationMode: 'single',
                              shipOn: true,
                            })
                          }
                          className={`group flex flex-col overflow-hidden rounded-xl border p-1.5 text-left transition ${
                            isSelected
                              ? 'border-amber-400/80 bg-amber-500/15 text-white'
                              : 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          <ShipPreviewThumb
                            shipId={entry.id}
                            className="aspect-[16/9] w-full rounded-lg border border-white/10"
                          />
                          <span className="mt-1.5 truncate text-xs font-semibold">
                            {entry.title}
                          </span>
                          <span className="truncate text-[10px] text-slate-300/80">
                            {entry.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Управление и чередование</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onCallShip}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/16 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/16 whitespace-nowrap"
                    >
                      <Anchor className="h-3.5 w-3.5 text-amber-400" />
                      <span>Вызвать корабль</span>
                    </button>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={seaState.shipOn}
                        onChange={(e) => onUpdateState({ shipOn: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Корабль</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={seaState.fastShip}
                        onChange={(e) => onUpdateState({ fastShip: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Быстрый</span>
                    </label>
                  </div>

                  <div className={subGroupClass}>
                    <span className="block text-[11px] font-semibold text-slate-300">
                      Показ кораблей
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['single', 'Один'],
                          ['random_all', 'Все подряд'],
                        ] as [ShipRotationMode, string][]
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            onUpdateState({ shipRotationMode: mode, shipOn: true })
                          }
                          className={`rounded-lg py-1.5 text-xs font-medium transition whitespace-nowrap ${
                            seaState.shipRotationMode === mode
                              ? 'bg-amber-400 font-semibold text-slate-950'
                              : 'border border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/12'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <span className="block pt-1 text-[11px] font-semibold text-slate-300">
                      Качество корабля
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          ['auto', 'Авто'],
                          ['low', 'Низкое'],
                          ['good', 'Хорошее'],
                          ['best', 'Лучшее'],
                        ] as [ShipQuality, string][]
                      ).map(([qId, label]) => (
                        <button
                          key={qId}
                          type="button"
                          onClick={() => onUpdateState({ shipQuality: qId })}
                          className={`rounded-lg py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                            seaState.shipQuality === qId
                              ? 'bg-white/22 font-semibold text-white'
                              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-[11px] leading-snug text-slate-300/80">
                    В штиль и при слабом ветре (&lt; 18%) вёсла выходят в уключины и гребут, а при свежем ветре убираются внутрь судна.
                  </p>
                </div>
              </>
            )}

            {activeTab === 'scene' && (
              <>
                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>
                    Ключевой экран и режим обоев
                  </span>

                  <div className={subGroupClass}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-200">
                        Режим экранов (экономия заряда)
                      </span>
                      <span className="text-[10px] text-emerald-300">
                        {seaState.scrollMode === 'fixed' ? 'Секторный рендер' : 'Полный 360°'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['fixed', '1 экран (Эконом)'],
                          ['panorama', 'Панорама 360°'],
                        ] as [WallpaperScrollMode, string][]
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onUpdateState({ scrollMode: mode })}
                          className={`rounded-lg py-2 text-xs font-semibold transition whitespace-nowrap ${
                            seaState.scrollMode === mode
                              ? 'bg-emerald-400 text-slate-950'
                              : 'border border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/12'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onToggleFramingHomeCenter}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                        isFramingHomeCenter
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-amber-300/35 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                      }`}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      <span>Выставить ключевой кадр пальцем</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleGyro}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                        seaState.gyroMode
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-white/14 bg-white/[0.06] text-slate-100 hover:bg-white/14'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>Гироскоп</span>
                    </button>
                  </div>

                  <SliderRow
                    label="Горизонт"
                    valueText={`${Math.round(seaState.cam)}°`}
                    value={seaState.cam}
                    min={0}
                    max={360}
                    step={1}
                    onChange={(v) =>
                      onUpdateState({
                        cam: v,
                        windDir: (((seaState.windDir - seaState.cam + v) % 360) + 360) % 360,
                      })
                    }
                  />
                  <SliderRow
                    label="Наклон"
                    valueText={`${seaState.camPitch >= 0 ? `+${seaState.camPitch.toFixed(0)}` : seaState.camPitch.toFixed(0)}°`}
                    value={seaState.camPitch}
                    min={-20}
                    max={20}
                    step={1}
                    onChange={(v) => onUpdateState({ camPitch: v })}
                  />
                  <p className="text-[11px] leading-snug text-slate-400">
                    Закрытие меню (×) позволяет свободно крутить камеру для просмотра, не сбивая сохранённый ключевой кадр.
                  </p>
                </div>

                <div className={mainSectionClass}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={mainHeadingClass}>Оттенок ночи</span>
                    <span className="font-mono-tabular rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-sky-200">
                      {nightLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState({
                          nightShade: Math.max(-0.6, Math.round((seaState.nightShade - 0.1) * 100) / 100),
                        })
                      }
                      aria-label="Сделать ночь темнее"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/14 bg-white/[0.06] text-slate-100 hover:bg-white/14"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="range"
                      className="ocean-slider min-w-0 flex-1"
                      min={-0.6}
                      max={0.8}
                      step={0.05}
                      value={seaState.nightShade}
                      onChange={(e) =>
                        onUpdateState({ nightShade: parseFloat(e.target.value) })
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState({
                          nightShade: Math.min(0.8, Math.round((seaState.nightShade + 0.1) * 100) / 100),
                        })
                      }
                      aria-label="Сделать ночь светлее"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/14 bg-white/[0.06] text-slate-100 hover:bg-white/14"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Темнее (OLED)</span>
                    <button
                      type="button"
                      onClick={() => onUpdateState({ nightShade: 0 })}
                      className="text-sky-300 hover:underline"
                    >
                      Сброс 0%
                    </button>
                    <span>Светлее (детали волн)</span>
                  </div>
                </div>

                <div className={mainSectionClass}>
                  <span className={`block ${mainHeadingClass}`}>Графика, маяк и объекты</span>

                  <div className={subGroupClass}>
                    <span className="block text-[11px] font-semibold text-slate-300">Цветопередача</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['vivid', 'Красота'],
                          ['real', 'Реальные цвета'],
                        ] as [ColorProfile, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateState({ colorProfile: id })}
                          className={`rounded-lg py-1.5 text-xs font-medium transition ${
                            seaState.colorProfile === id
                              ? 'bg-amber-400 font-semibold text-slate-950'
                              : 'border border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/12'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <span className="block pt-1 text-[11px] font-semibold text-slate-300">Маяк и качество</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['fixed', 'Маяк: фикс'],
                          ['slow', 'Медленно'],
                          ['fast', 'Быстро'],
                        ] as [LighthouseMode, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateState({ lhMode: id })}
                          className={`rounded-lg py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                            seaState.lhMode === id
                              ? 'bg-white/22 font-semibold text-white'
                              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {(
                        [
                          ['auto', 'Качество: авто'],
                          ['eco', 'Эконом 20'],
                          ['max', 'Максимум'],
                        ] as [QualityMode, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateState({ qualityMode: id })}
                          className={`rounded-lg py-1.5 text-[11px] font-medium transition whitespace-nowrap ${
                            seaState.qualityMode === id
                              ? 'bg-white/22 font-semibold text-white'
                              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-slate-200">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.lhOn}
                        onChange={(e) => onUpdateState({ lhOn: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Маяк</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.shipOn}
                        onChange={(e) => onUpdateState({ shipOn: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Парусник</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.birdsOn}
                        onChange={(e) => onUpdateState({ birdsOn: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Чайки</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.dropsOn}
                        onChange={(e) => onUpdateState({ dropsOn: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Капли</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.fastShip}
                        onChange={(e) => onUpdateState({ fastShip: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Быстрый парусник</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.showWeatherHud}
                        onChange={(e) => onUpdateState({ showWeatherHud: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Плашка погоды</span>
                    </label>
                    <label className="col-span-2 flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seaState.scenicMoon}
                        onChange={(e) => onUpdateState({ scenicMoon: e.target.checked })}
                        className="accent-amber-500"
                      />
                      <span>Луна в кадре (сценическая композиция)</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={onCallShip}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white hover:bg-white/14 whitespace-nowrap"
                  >
                    <Anchor className="h-3.5 w-3.5 text-amber-400" />
                    <span>Вызвать корабль сейчас</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
