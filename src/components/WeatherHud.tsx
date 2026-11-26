import { formatHours } from '../simulation/atmosphere';
import type { SeaState, SunsetPalette } from '../simulation/types';

interface WeatherHudProps {
  seaState: SeaState;
  simHours: number;
  solarElDeg: number;
  activePalette: SunsetPalette;
  isSunsetActive: boolean;
}

function describeDayPeriod(elDeg: number, simHours: number): string {
  const h = ((simHours % 24) + 24) % 24;
  if (elDeg <= -6) return 'Ночь';
  if (elDeg < 2.5 && h < 12) return 'Рассвет';
  if (elDeg < 2.5 && h >= 12) return 'Сумерки';
  if (elDeg < 9.5 && h >= 12) return 'Закат';
  if (elDeg < 9.5 && h < 12) return 'Утренний свет';
  if (h < 11.5) return 'Утро';
  if (h < 17) return 'День';
  return 'Вечер';
}

function describeWeather(state: SeaState): string {
  const code = state.autoMode ? state.weatherCode : -1;
  if (code >= 0) {
    if (code === 0) return 'Ясно';
    if (code === 1) return 'Малооблачно';
    if (code === 2) return 'Переменная облачность';
    if (code === 3) return 'Пасмурно';
    if (code === 45 || code === 48) return 'Туман';
    if (code >= 51 && code <= 57) return 'Морось';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Дождь';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Снег';
    if (code >= 95) return 'Гроза';
    return state.cloud > 0.75 ? 'Пасмурно' : 'Облачно';
  }
  if (state.storm > 0.5) return 'Гроза';
  if (state.rain >= 0.5) return 'Ливень';
  if (state.rain >= 0.08) return 'Дождь';
  if (state.fog >= 0.35) return 'Туман';
  if (state.cloud >= 0.78) return 'Пасмурно';
  if (state.cloud >= 0.42) return 'Облачно';
  if (state.cloud >= 0.18) return 'Малооблачно';
  return 'Ясно';
}

export function WeatherHud({
  seaState,
  simHours,
  solarElDeg,
  activePalette,
  isSunsetActive,
}: WeatherHudProps) {
  if (!seaState.showWeatherHud) return null;

  const period = describeDayPeriod(solarElDeg, simHours);
  const temp =
    seaState.temperatureC !== null
      ? `${Math.round(seaState.temperatureC) > 0 ? `+${Math.round(seaState.temperatureC)}` : Math.round(seaState.temperatureC)}°`
      : null;

  const condition = describeWeather(seaState);
  const precip =
    seaState.precipitationMm >= 0.1
      ? `осадки ${seaState.precipitationMm.toFixed(1)} мм/ч`
      : seaState.storm > 0.5
        ? 'грозовые осадки'
        : seaState.rain >= 0.55
          ? 'сильный дождь'
          : seaState.rain >= 0.2
            ? 'дождь'
            : seaState.rain >= 0.04
              ? 'небольшие осадки'
              : 'без осадков';

  const windDesc =
    seaState.wind >= 0.75
      ? 'штормовой ветер'
      : seaState.wind >= 0.45
        ? 'свежий ветер'
        : seaState.wind >= 0.18
          ? 'лёгкий бриз'
          : 'штиль';

  const titleParts = [
    seaState.cityName.trim() || null,
    temp,
    period,
    isSunsetActive ? activePalette.label : null,
  ].filter(Boolean);

  return (
    <div className="pointer-events-none absolute top-5 left-1/2 z-10 w-[min(92vw,540px)] -translate-x-1/2 text-center select-none">
      <div className="inline-block rounded-2xl bg-[#07111e]/42 px-5 py-2.5 backdrop-blur-md">
        <p className="text-sm font-semibold tracking-wide text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
          {titleParts.join(' · ')}
        </p>
        <p className="mt-0.5 text-xs text-slate-200/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
          {condition} · {precip} · {windDesc} ·{' '}
          <span className="font-mono-tabular">{formatHours(simHours)}</span>
        </p>
      </div>
    </div>
  );
}
