import { clamp } from './atmosphere';

export interface WeatherResult {
  utcOffsetSeconds: number | null;
  wind: number;
  cloud: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  rain: number;
  fog: number;
  storm: number;
  windDir: number;
  windSpeedKmh: number;
  cloudCoverPercent: number;
  temperatureC: number | null;
  weatherCode: number;
  precipitationMm: number;
}

export async function fetchOpenMeteoWeather(lat: number, lon: number): Promise<WeatherResult> {
  const ac = new AbortController();
  const tm = window.setTimeout(() => ac.abort(), 9000);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=weather_code,temperature_2m,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,precipitation` +
      `&timezone=auto&forecast_days=1`;
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    const c = j.current;
    if (!c) throw new Error('Empty weather payload');
    const w: number = c.weather_code ?? 0;
    const cloudPercent: number = c.cloud_cover ?? 0;
    const windKmh: number = c.wind_speed_10m ?? 0;
    const precip: number = c.precipitation ?? 0;

    const wind = clamp(Math.pow(windKmh / 55, 0.8), 0, 1);
    const cloud = clamp(cloudPercent / 100, 0, 1);
    const cloudLow = clamp((c.cloud_cover_low ?? cloudPercent * 0.75) / 100, 0, 1);
    const cloudMid = clamp((c.cloud_cover_mid ?? cloudPercent * 0.85) / 100, 0, 1);
    const cloudHigh = clamp((c.cloud_cover_high ?? cloudPercent * 0.65) / 100, 0, 1);
    let rain = clamp(
      (w >= 51 && w <= 67) || (w >= 80 && w <= 82)
        ? 0.3 + precip / 3
        : precip > 0
          ? precip / 4
          : 0,
      0,
      1,
    );
    const fog = w === 45 || w === 48 ? 0.8 : 0;
    const storm = w >= 95 ? 1 : 0;
    if (storm > 0.5) rain = Math.max(rain, 0.85);

    return {
      utcOffsetSeconds: typeof j.utc_offset_seconds === 'number' ? j.utc_offset_seconds : null,
      wind,
      cloud,
      cloudLow,
      cloudMid,
      cloudHigh,
      rain,
      fog,
      storm,
      windDir: ((c.wind_direction_10m ?? 0) + 180) % 360,
      windSpeedKmh: windKmh,
      cloudCoverPercent: cloudPercent,
      temperatureC: typeof c.temperature_2m === 'number' ? c.temperature_2m : null,
      weatherCode: w,
      precipitationMm: precip,
    };
  } finally {
    window.clearTimeout(tm);
  }
}

export async function searchOpenMeteoCity(
  query: string,
): Promise<{ name: string; latitude: number; longitude: number } | null> {
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=1&language=ru`,
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  const first = j.results?.[0];
  if (!first) return null;
  return {
    name: first.name,
    latitude: first.latitude,
    longitude: first.longitude,
  };
}

export function getBrowserLocation(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 600_000 },
    );
  });
}
