import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlsDrawer } from './components/ControlsDrawer';
import { SeaCanvas } from './components/SeaCanvas';
import { WeatherHud } from './components/WeatherHud';
import {
  clamp,
  doyNow,
  findSunsetLighthouseHour,
  findTwilightSunsetMoonHour,
  formatHours,
  hoursNow,
  solar,
  sunTimes,
} from './simulation/atmosphere';
import {
  pickRandomSunset,
  resolveSunsetPalette,
  SUNSET_VARIANTS,
} from './simulation/sunsets';
import type {
  FpsStats,
  SeaState,
  SunsetMode,
  SunsetPalette,
  WeatherPreset,
} from './simulation/types';
import {
  fetchOpenMeteoWeather,
  getBrowserLocation,
  searchOpenMeteoCity,
} from './simulation/weatherApi';

function loadShipPrefs(): Pick<SeaState, 'selectedShipId' | 'shipRotationMode' | 'shipQuality'> {
  try {
    const raw = localStorage.getItem('more3_ship_prefs');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Pick<SeaState, 'selectedShipId' | 'shipRotationMode' | 'shipQuality'>>;
      const selectedShipId = parsed.selectedShipId === 'vingilot_mini' ? 'vingilot_mini' : 'vingilot_large';
      const shipRotationMode = parsed.shipRotationMode === 'random_all' ? 'random_all' : 'single';
      const shipQuality =
        parsed.shipQuality === 'low' || parsed.shipQuality === 'good' || parsed.shipQuality === 'best'
          ? parsed.shipQuality
          : 'auto';
      return { selectedShipId, shipRotationMode, shipQuality };
    }
  } catch {
    // ignore storage failures
  }
  return {
    selectedShipId: 'vingilot_large',
    shipRotationMode: 'single',
    shipQuality: 'auto',
  };
}

function createInitialSeaState(): SeaState {
  const lat = 55.75;
  const lon = 37.62;
  const doy = doyNow();
  const cam = 263;
  const sunsetHour = findSunsetLighthouseHour(lat, doy, cam);
  const initialRandomId = pickRandomSunset();
  const palette = SUNSET_VARIANTS[initialRandomId];
  const shipPrefs = loadShipPrefs();

  return {
    t: sunsetHour,
    lat,
    lon,
    utcOffsetSeconds: null,
    cityName: '',
    cam,
    camPitch: 0,
    windDir: 48,
    wind: palette.suggestedWind ?? 0.24,
    cloud: palette.suggestedCloud ?? 0.42,
    cloudLow: (palette.suggestedCloud ?? 0.42) * 0.72,
    cloudMid: (palette.suggestedCloud ?? 0.42) * 0.92,
    cloudHigh: (palette.suggestedCloud ?? 0.42) * 0.65,
    rain: 0,
    fog: palette.suggestedFog ?? 0,
    storm: 0,
    flash: 0,
    bolt: 0.5,
    realTime: false,
    fastDay: false,
    doy,
    lhOn: true,
    lhMode: 'fast',
    shipOn: true,
    birdsOn: true,
    dropsOn: true,
    fastShip: false,
    autoMode: false,
    gyroMode: false,
    scenicMoon: true,
    qualityMode: 'auto',
    colorProfile: 'vivid',
    sunsetMode: 'random',
    activeSunsetId: initialRandomId,
    showWeatherHud: true,
    temperatureC: null,
    weatherCode: -1,
    precipitationMm: 0,
    ...shipPrefs,
  };
}

export default function App() {
  const [seaState, setSeaState] = useState<SeaState>(() => createInitialSeaState());
  const [timeRevision, setTimeRevision] = useState(1);
  const [spawnShipRequest, setSpawnShipRequest] = useState(0);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [sourceStatus, setSourceStatus] = useState('');

  const initialPalette = useMemo(
    () => resolveSunsetPalette(seaState.sunsetMode, seaState.activeSunsetId, seaState),
    [seaState],
  );
  const [telemetry, setTelemetry] = useState<{
    fpsStats: FpsStats;
    elDeg: number;
    simHours: number;
    palette: SunsetPalette;
  }>(() => ({
    fpsStats: { fps: 30, sceneWidth: 0, sceneHeight: 0, screenWidth: 0, screenHeight: 0 },
    elDeg: 4.0,
    simHours: seaState.t,
    palette: initialPalette,
  }));

  const autoTimerRef = useRef<number | null>(null);

  const stopAutoWeather = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAutoWeather(), [stopAutoWeather]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'more3_ship_prefs',
        JSON.stringify({
          selectedShipId: seaState.selectedShipId,
          shipRotationMode: seaState.shipRotationMode,
          shipQuality: seaState.shipQuality,
        }),
      );
    } catch {
      // ignore storage failures
    }
  }, [seaState.selectedShipId, seaState.shipRotationMode, seaState.shipQuality]);

  const applyLiveWeather = useCallback(async (lat: number, lon: number, cityOverride?: string) => {
    try {
      const snap = await fetchOpenMeteoWeather(lat, lon);
      const nowH = hoursNow(snap.utcOffsetSeconds);
      setSeaState((prev) => ({
        ...prev,
        lat,
        lon,
        utcOffsetSeconds: snap.utcOffsetSeconds,
        cityName: cityOverride ?? prev.cityName,
        t: nowH,
        wind: snap.wind,
        cloud: snap.cloud,
        cloudLow: snap.cloudLow,
        cloudMid: snap.cloudMid,
        cloudHigh: snap.cloudHigh,
        rain: snap.rain,
        fog: snap.fog,
        storm: snap.storm,
        windDir: snap.windDir,
        temperatureC: snap.temperatureC,
        weatherCode: snap.weatherCode,
        precipitationMm: snap.precipitationMm,
        realTime: true,
        fastDay: false,
        autoMode: true,
        sunsetMode: 'auto',
      }));
      setTimeRevision((r) => r + 1);
      setSourceStatus(
        `Авто · Open-Meteo · ${lat.toFixed(2)}°, ${lon.toFixed(2)}° · ${Math.round(snap.windSpeedKmh)} км/ч, облачность ${Math.round(snap.cloudCoverPercent)}% · ${formatHours(nowH)}`,
      );
    } catch {
      setSourceStatus('Нет связи с сервисом погоды — показаны последние данные.');
    }
  }, []);

  const handleToggleAutoWeather = useCallback(async () => {
    if (seaState.autoMode) {
      stopAutoWeather();
      setSeaState((prev) => ({
        ...prev,
        autoMode: false,
        sunsetMode: 'random',
        activeSunsetId: pickRandomSunset(prev.activeSunsetId),
      }));
      setSourceStatus('');
      return;
    }
    stopAutoWeather();
    setSourceStatus('Определяю местоположение…');
    const coords = await getBrowserLocation();
    const targetLat = coords?.lat ?? seaState.lat;
    const targetLon = coords?.lon ?? seaState.lon;
    if (!coords) {
      setSourceStatus('Геолокация недоступна — загружаю погоду для выбранных координат.');
    }
    await applyLiveWeather(targetLat, targetLon);
    autoTimerRef.current = window.setInterval(() => {
      void applyLiveWeather(targetLat, targetLon);
    }, 600_000);
  }, [applyLiveWeather, seaState.autoMode, seaState.lat, seaState.lon, stopAutoWeather]);

  const handleSearchCity = useCallback(async () => {
    const q = cityQuery.trim();
    if (!q) return;
    setIsSearchingCity(true);
    try {
      const found = await searchOpenMeteoCity(q);
      if (!found) {
        setSourceStatus('Город не найден');
        return;
      }
      stopAutoWeather();
      await applyLiveWeather(found.latitude, found.longitude, found.name);
      autoTimerRef.current = window.setInterval(() => {
        void applyLiveWeather(found.latitude, found.longitude, found.name);
      }, 600_000);
    } catch {
      setSourceStatus('Нет связи с геокодером Open-Meteo');
    } finally {
      setIsSearchingCity(false);
    }
  }, [applyLiveWeather, cityQuery, stopAutoWeather]);

  const handleUpdateState = useCallback(
    (patch: Partial<SeaState>, bumpTime = false) => {
      if (patch.autoMode === false) stopAutoWeather();
      setSeaState((prev) => ({ ...prev, ...patch }));
      if (bumpTime) setTimeRevision((r) => r + 1);
    },
    [stopAutoWeather],
  );

  const handleSelectSunsetMode = useCallback(
    (mode: SunsetMode) => {
      stopAutoWeather();
      setSeaState((prev) => {
        const nextId =
          mode === 'random'
            ? pickRandomSunset(prev.activeSunsetId)
            : mode === 'auto'
              ? prev.activeSunsetId
              : mode;
        const palette = SUNSET_VARIANTS[nextId];
        const st = sunTimes(prev.lat, prev.doy);
        const sunsetHour = findSunsetLighthouseHour(prev.lat, prev.doy, prev.cam);
        const currentEl = solar(prev.t, prev.lat, prev.doy).el * (180 / Math.PI);
        const needSunsetTime = currentEl < -5 || currentEl > 14;
        const targetCloud = mode !== 'auto' && palette.suggestedCloud !== undefined
          ? palette.suggestedCloud
          : prev.cloud;

        return {
          ...prev,
          autoMode: false,
          realTime: false,
          fastDay: false,
          sunsetMode: mode,
          activeSunsetId: nextId,
          t: needSunsetTime ? Math.max(sunsetHour, st.dn - 0.55) : prev.t,
          cloud: targetCloud,
          cloudLow: targetCloud * 0.72,
          cloudMid: targetCloud * 0.92,
          cloudHigh: targetCloud * 0.66,
          wind: mode !== 'auto' && palette.suggestedWind !== undefined ? palette.suggestedWind : prev.wind,
          fog: mode !== 'auto' && palette.suggestedFog !== undefined ? palette.suggestedFog : prev.fog,
          rain: mode !== 'auto' ? 0 : prev.rain,
          storm: mode !== 'auto' ? 0 : prev.storm,
        };
      });
      setTimeRevision((r) => r + 1);
    },
    [stopAutoWeather],
  );

  const handleRollRandomSunset = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => {
      const nextId = pickRandomSunset(prev.activeSunsetId);
      const palette = SUNSET_VARIANTS[nextId];
      const sunsetHour = findSunsetLighthouseHour(prev.lat, prev.doy, prev.cam);
      const cloud = palette.suggestedCloud ?? 0.38;
      return {
        ...prev,
        autoMode: false,
        realTime: false,
        fastDay: false,
        sunsetMode: 'random',
        activeSunsetId: nextId,
        t: sunsetHour,
        cloud,
        cloudLow: cloud * 0.72,
        cloudMid: cloud * 0.94,
        cloudHigh: cloud * 0.68,
        wind: palette.suggestedWind ?? 0.24,
        fog: palette.suggestedFog ?? 0,
        rain: 0,
        storm: 0,
      };
    });
    setTimeRevision((r) => r + 1);
  }, [stopAutoWeather]);

  const handleFrameSunsetLighthouse = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => {
      const nextId =
        prev.sunsetMode === 'random' ? pickRandomSunset(prev.activeSunsetId) : prev.activeSunsetId;
      const targetCam = 263;
      const targetHour = findSunsetLighthouseHour(prev.lat, prev.doy, targetCam);
      return {
        ...prev,
        autoMode: false,
        realTime: false,
        fastDay: false,
        t: targetHour,
        cam: targetCam,
        camPitch: 0,
        lhOn: true,
        shipOn: true,
        activeSunsetId: nextId,
      };
    });
    setTimeRevision((r) => r + 1);
    setSpawnShipRequest((s) => s + 1);
  }, [stopAutoWeather]);

  const handleFrameSunsetMoon = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => {
      const nextId =
        prev.sunsetMode === 'random' ? pickRandomSunset(prev.activeSunsetId) : prev.activeSunsetId;
      const targetCam = 263;
      const targetHour = findTwilightSunsetMoonHour(prev.lat, prev.doy, targetCam - 6);
      return {
        ...prev,
        autoMode: false,
        realTime: false,
        fastDay: false,
        scenicMoon: true,
        t: targetHour,
        cam: targetCam,
        camPitch: 1,
        cloud: 0.26,
        cloudLow: 0.18,
        cloudMid: 0.26,
        cloudHigh: 0.22,
        wind: 0.22,
        rain: 0,
        fog: 0,
        storm: 0,
        lhOn: true,
        lhMode: 'fast',
        shipOn: true,
        activeSunsetId: nextId,
      };
    });
    setTimeRevision((r) => r + 1);
    setSpawnShipRequest((s) => s + 1);
  }, [stopAutoWeather]);

  const handleFrameAugustNight = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => ({
      ...prev,
      autoMode: false,
      realTime: false,
      fastDay: false,
      scenicMoon: true,
      t: 23.4,
      cam: 263,
      camPitch: 1,
      cloud: 0.16,
      cloudLow: 0.1,
      cloudMid: 0.16,
      cloudHigh: 0.18,
      wind: 0.22,
      rain: 0,
      fog: 0,
      storm: 0,
      lhOn: true,
      lhMode: 'fast',
      shipOn: true,
    }));
    setTimeRevision((r) => r + 1);
    setSpawnShipRequest((s) => s + 1);
  }, [stopAutoWeather]);

  const handleFrameCloudyNight = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => ({
      ...prev,
      autoMode: false,
      realTime: false,
      fastDay: false,
      scenicMoon: true,
      t: 23.4,
      cam: 263,
      camPitch: 1,
      cloud: 0.68,
      cloudLow: 0.55,
      cloudMid: 0.66,
      cloudHigh: 0.5,
      wind: 0.36,
      rain: 0,
      fog: 0,
      storm: 0,
      lhOn: true,
      lhMode: 'fast',
      shipOn: true,
    }));
    setTimeRevision((r) => r + 1);
  }, [stopAutoWeather]);

  const handleSelectTimePreset = useCallback(
    (preset: 'dawn' | 'noon' | 'sunset' | 'dusk' | 'night') => {
      stopAutoWeather();
      setSeaState((prev) => {
        const st = sunTimes(prev.lat, prev.doy);
        let target = 12;
        if (preset === 'dawn') target = (st.up + 0.3 + 24) % 24;
        if (preset === 'noon') target = 12;
        if (preset === 'sunset') target = (st.dn - 0.38 + 24) % 24;
        if (preset === 'dusk') target = (st.dn + 0.75 + 24) % 24;
        if (preset === 'night') target = 23.5;

        const nextSunsetId =
          preset === 'sunset' && prev.sunsetMode === 'random'
            ? pickRandomSunset(prev.activeSunsetId)
            : prev.activeSunsetId;

        return {
          ...prev,
          autoMode: false,
          realTime: false,
          fastDay: false,
          t: target,
          activeSunsetId: nextSunsetId,
        };
      });
      setTimeRevision((r) => r + 1);
    },
    [stopAutoWeather],
  );

  const handleSelectWeatherPreset = useCallback(
    (preset: WeatherPreset) => {
      stopAutoWeather();
      setSeaState((prev) => ({
        ...prev,
        autoMode: false,
        wind: preset.wind,
        cloud: preset.cloud,
        cloudLow: preset.cloudLow,
        cloudMid: preset.cloudMid,
        cloudHigh: preset.cloudHigh,
        rain: preset.rain,
        fog: preset.fog,
        storm: preset.storm,
      }));
    },
    [stopAutoWeather],
  );

  const handleSelectRainbow = useCallback(() => {
    stopAutoWeather();
    setSeaState((prev) => {
      const doy = doyNow();
      const st = sunTimes(prev.lat, doy);
      const tRainbow = st.dn - 2.2;
      const tNorm = ((tRainbow % 24) + 24) % 24;
      const sp = solar(tNorm, prev.lat, doy);
      const cam = ((((sp.az * (180 / Math.PI) + 180) + 180) % 360) + 360) % 360;
      return {
        ...prev,
        autoMode: false,
        realTime: false,
        fastDay: false,
        t: tNorm,
        doy,
        wind: 0.3,
        cloud: 0.5,
        cloudLow: 0.42,
        cloudMid: 0.48,
        cloudHigh: 0.35,
        rain: 0.2,
        fog: 0,
        storm: 0,
        cam,
        camPitch: 0,
        windDir: (cam + 160) % 360,
      };
    });
    setTimeRevision((r) => r + 1);
  }, [stopAutoWeather]);

  const handleDragLook = useCallback((dx: number, dy: number) => {
    setSeaState((prev) => {
      const nextCam = (((prev.cam - dx * 0.22) % 360) + 360) % 360;
      const nextPitch = clamp(prev.camPitch + dy * 0.12, -30, 30);
      const nextWindDir = (((prev.windDir - prev.cam + nextCam) % 360) + 360) % 360;
      return {
        ...prev,
        cam: nextCam,
        camPitch: nextPitch,
        windDir: nextWindDir,
      };
    });
  }, []);

  const handleDoubleTapReset = useCallback(() => {
    setSeaState((prev) => ({ ...prev, camPitch: 0 }));
  }, []);

  const handleTelemetry = useCallback(
    (fpsStats: FpsStats, elDeg: number, simHours: number, palette: SunsetPalette) => {
      setTelemetry({ fpsStats, elDeg, simHours, palette });
    },
    [],
  );

  const isSunsetActive = telemetry.elDeg > -6 && telemetry.elDeg < 15;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#06101c]">
      <SeaCanvas
        seaState={seaState}
        timeRevision={timeRevision}
        spawnShipRequest={spawnShipRequest}
        onDragLook={handleDragLook}
        onDoubleTapReset={handleDoubleTapReset}
        onTelemetry={handleTelemetry}
      />

      <WeatherHud
        seaState={seaState}
        simHours={telemetry.simHours}
        solarElDeg={telemetry.elDeg}
        activePalette={telemetry.palette}
        isSunsetActive={isSunsetActive}
      />

      <ControlsDrawer
        seaState={seaState}
        simHours={telemetry.simHours}
        solarElDeg={telemetry.elDeg}
        activePalette={telemetry.palette}
        fpsStats={telemetry.fpsStats}
        showFps={showFps}
        sourceStatus={sourceStatus}
        cityQuery={cityQuery}
        isSearchingCity={isSearchingCity}
        isOpen={isControlsOpen}
        onToggleOpen={() => setIsControlsOpen((v) => !v)}
        onToggleFps={() => setShowFps((v) => !v)}
        onAutoWeather={handleToggleAutoWeather}
        onSelectSunsetMode={handleSelectSunsetMode}
        onRollRandomSunset={handleRollRandomSunset}
        onFrameSunsetLighthouse={handleFrameSunsetLighthouse}
        onFrameSunsetMoon={handleFrameSunsetMoon}
        onFrameAugustNight={handleFrameAugustNight}
        onFrameCloudyNight={handleFrameCloudyNight}
        onSelectTimePreset={handleSelectTimePreset}
        onSelectWeatherPreset={handleSelectWeatherPreset}
        onSelectRainbow={handleSelectRainbow}
        onCallShip={() => {
          setSeaState((prev) => ({ ...prev, shipOn: true }));
          setSpawnShipRequest((s) => s + 1);
        }}
        onToggleGyro={() =>
          setSeaState((prev) => ({ ...prev, gyroMode: !prev.gyroMode }))
        }
        onUpdateState={handleUpdateState}
        onCityQueryChange={setCityQuery}
        onSearchCity={handleSearchCity}
      />
    </main>
  );
}
