package com.example.simulation

import kotlin.math.max
import kotlin.math.pow

enum class QualityMode(val scale: Float, val targetFps: Int) {
    AUTO(0.68f, 60),
    ECO(0.50f, 30),
    MAX(1.0f, 60),
}

enum class ShipId(val id: String) {
    VINGILOT_LARGE("vingilot_large"),
    VINGILOT_MINI("vingilot_mini"),
}

enum class ShipRotationMode {
    SINGLE,
    RANDOM_ALL,
}

enum class ShipQuality(val textureMaxSize: Int, val fboScale: Float) {
    AUTO(512, 0.72f),
    LOW(256, 0.45f),
    GOOD(512, 0.75f),
    BEST(1024, 1.0f),
}

data class ShipCatalogEntry(
    val id: ShipId,
    val title: String,
    val subtitle: String,
    val mastCount: Int,
    val sailCount: Int,
    val oarPairs: Int,
)

object ShipCatalog {
    val ENTRIES: List<ShipCatalogEntry> = listOf(
        ShipCatalogEntry(
            id = ShipId.VINGILOT_LARGE,
            title = "Большой Вингилот",
            subtitle = "Трёхмачтовый лебедь · 7 пар вёсел",
            mastCount = 3,
            sailCount = 6,
            oarPairs = 7,
        ),
        ShipCatalogEntry(
            id = ShipId.VINGILOT_MINI,
            title = "Малый Вингилот",
            subtitle = "Ладья под одним парусом · пара вёсел",
            mastCount = 1,
            sailCount = 1,
            oarPairs = 1,
        ),
    )

    fun entryFor(id: ShipId): ShipCatalogEntry =
        ENTRIES.firstOrNull { it.id == id } ?: ENTRIES.first()
}

enum class ColorProfile {
    REAL,
    VIVID,
}

enum class WeatherPreset(
    val label: String,
    val wind: Double,
    val cloud: Double,
    val rain: Double,
    val fog: Double,
    val storm: Double,
) {
    CALM("Штиль", 0.03, 0.12, 0.0, 0.0, 0.0),
    BREEZE("Бриз", 0.22, 0.30, 0.0, 0.0, 0.0),
    CLEAR("Ясно", 0.30, 0.05, 0.0, 0.0, 0.0),
    CLOUDY("Облачно", 0.35, 0.55, 0.0, 0.0, 0.0),
    OVERCAST("Пасмурно", 0.45, 0.95, 0.0, 0.10, 0.0),
    RAIN("Дождь", 0.60, 0.95, 0.65, 0.25, 0.0),
    STORM("Шторм", 1.0, 1.0, 0.90, 0.30, 1.0),
    FOG("Туман", 0.08, 0.70, 0.0, 0.85, 0.0),
}

enum class TimePreset(val label: String) {
    DAWN("Рассвет"),
    NOON("Полдень"),
    SUNSET("Закат"),
    DUSK("Сумерки"),
    NIGHT("Ночь"),
}

enum class LighthouseMode {
    FIXED,
    SLOW,
    FAST,
}

enum class WallpaperScrollMode {
    FIXED,
    PANORAMA,
}

enum class PresetId(val id: String) {
    AUTO_FULL("auto_full"),
    AUTO_CLEAR_TIME("auto_clear_time"),
    CLEAR_NOON("clear_noon"),
    DAILY_SUNSET("daily_sunset"),
    MANUAL("manual"),
    CUSTOM_1("custom_1"),
    CUSTOM_2("custom_2"),
    CUSTOM_3("custom_3");

    val isCustom: Boolean
        get() = this == CUSTOM_1 || this == CUSTOM_2 || this == CUSTOM_3
}

data class CustomPresetSlot(
    val id: PresetId,
    val name: String,
    val saved: Boolean = false,
    val snapshotJson: String = "",
)

data class SunTimes(
    val sunriseHours: Double,
    val sunsetHours: Double,
)

data class SolarPos(
    val el: Double,
    val az: Double,
)

data class SeaState(
    val t: Double = 12.0,
    val lat: Double = 55.75,
    val lon: Double = 37.62,
    val utcOffsetSeconds: Int? = null,
    val cam: Double = 250.0,
    val camEff: Double = 250.0,
    val windDir: Double = 50.0,
    val wind: Double = 0.22,
    val cloud: Double = 0.30,
    val cloudLow: Double = 0.25,
    val cloudMid: Double = 0.28,
    val cloudHigh: Double = 0.22,
    val rain: Double = 0.0,
    val fog: Double = 0.0,
    val storm: Double = 0.0,
    val flash: Double = 0.0,
    val realTime: Boolean = true,
    val fastDay: Boolean = false,
    val doy: Int = 1,
    val bolt: Double = 0.5,
    val lhOn: Boolean = true,
    val lhMode: LighthouseMode = LighthouseMode.FAST,
    val shipOn: Boolean = true,
    val selectedShipId: ShipId = ShipId.VINGILOT_LARGE,
    val shipRotationMode: ShipRotationMode = ShipRotationMode.SINGLE,
    val shipQuality: ShipQuality = ShipQuality.AUTO,
    val birdsOn: Boolean = true,
    val dropsOn: Boolean = true,
    val fastShip: Boolean = false,
    val autoMode: Boolean = false,
    val gyroMode: Boolean = false,
    val scenicMoon: Boolean = true,
    val camPitch: Double = 0.0,
    val scrollMode: WallpaperScrollMode = WallpaperScrollMode.FIXED,
    val screenCount: Int = 3,
    val homeScreenIndex: Int = 1,
    val scrollSpanDeg: Double = 90.0,
    val scrollReverse: Boolean = false,
    val colorProfile: ColorProfile = ColorProfile.VIVID,
    val sunsetMode: SunsetMode = SunsetMode.RANDOM,
    val activeSunsetId: SunsetVariantId = SunsetVariantId.CORAL,
    val showWeatherHud: Boolean = true,
    val weatherHudTopPct: Double = 0.14,
    val cityName: String = "",
    val temperatureC: Double? = null,
    val weatherCode: Int = -1,
    val precipitationMm: Double = 0.0,
    val yawG: Double = 0.0,
    val yawD: Double = 0.0,
    val pitG: Double = 0.0,
    val pitD: Double = 0.0,
    val roll: Double = 0.0,
    val shipRel: Double? = 2.0,
    val qualityMode: QualityMode = QualityMode.AUTO,
    val nightShade: Double = 0.0,
)

data class FrameParams(
    val bow: Double,
    val lh: Double,
    val lhMode: LighthouseMode = LighthouseMode.FAST,
    val lhFixedB: Double = 0.0,
    val ship: Double,
    val night2: Double,
    val obj: FloatArray,
    val bolt: Double,
    val sun: DoubleArray,
    val sunL: DoubleArray,
    val sunD: DoubleArray,
    val moon: DoubleArray,
    val moonPh: Double,
    val moonL: Double,
    val exp: Double,
    val pole: DoubleArray,
    val starRot: Double,
    val star: Double,
    val elDeg: Double,
    val over: Double,
    val wdir: Double,
    val cloud: Double,
    val cloudLow: Double = 0.25,
    val cloudMid: Double = 0.28,
    val cloudHigh: Double = 0.22,
    val wind: Double,
    val rain: Double,
    val fog: Double,
    val flash: Double,
    val sunsetStrength: Double = 0.0,
    val sunsetPalette: SunsetPalette = SunsetPalettes.VARIANTS.getValue(SunsetVariantId.CORAL),
    val amb: DoubleArray = doubleArrayOf(0.1, 0.1, 0.1),
    val nightShade: Double = 0.0,
)

data class LightModel(
    val dayF: Double,
    val night: Double,
    val sun: DoubleArray,
    val amb: DoubleArray,
    val sunL: DoubleArray,
    val hazeColor: DoubleArray,
    val sunsetWarm: DoubleArray = doubleArrayOf(1.0, 0.56, 0.28),
    val sunsetStrength: Double = 0.0,
) {
    fun shade(albedo: DoubleArray, f: Double): DoubleArray {
        val sunTint = doubleArrayOf(
            sunL[0] * (1.0 - sunsetStrength * 0.45) + sunsetWarm[0] * sunsetStrength * 0.36,
            sunL[1] * (1.0 - sunsetStrength * 0.45) + sunsetWarm[1] * sunsetStrength * 0.30,
            sunL[2] * (1.0 - sunsetStrength * 0.45) + sunsetWarm[2] * sunsetStrength * 0.28,
        )
        val ambBoost = 2.0 + 0.5 * sunsetStrength
        val moonFill = doubleArrayOf(0.08 * night, 0.12 * night, 0.21 * night)
        return DoubleArray(3) { k ->
            val x = max(
                0.0,
                albedo[k] * (amb[k] * ambBoost + sunTint[k] * f * 0.45 + moonFill[k] * (0.5 + 0.5 * f)),
            )
            disp(x)
        }
    }

    fun haze(c: DoubleArray, k: Double): DoubleArray {
        return DoubleArray(3) { i -> c[i] + (hazeColor[i] - c[i]) * k }
    }

    companion object {
        fun aces(x: Double): Double {
            val v = (x * (2.2 * x + 0.04)) / (x * (2.15 * x + 0.58) + 0.14)
            return v.coerceIn(0.0, 1.0)
        }

        fun disp(x: Double): Double = aces(x).pow(1.0 / 2.2)
    }
}

data class FpsStats(
    val fps: Int = 0,
    val sceneWidth: Int = 0,
    val sceneHeight: Int = 0,
    val screenWidth: Int = 0,
    val screenHeight: Int = 0,
)
