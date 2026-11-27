package com.example.simulation

import kotlin.random.Random

enum class SunsetVariantId(val label: String) {
    GOLDEN("Золотой горизонт"),
    CORAL("Коралловый бриз"),
    CRIMSON("Алый закат"),
    PASTEL("Пастельный персик"),
    VIOLET("Сиреневые сумерки"),
}

enum class SunsetMode {
    AUTO,
    RANDOM,
    GOLDEN,
    CORAL,
    CRIMSON,
    PASTEL,
    VIOLET;

    fun toVariantIdOrNull(): SunsetVariantId? = when (this) {
        GOLDEN -> SunsetVariantId.GOLDEN
        CORAL -> SunsetVariantId.CORAL
        CRIMSON -> SunsetVariantId.CRIMSON
        PASTEL -> SunsetVariantId.PASTEL
        VIOLET -> SunsetVariantId.VIOLET
        AUTO, RANDOM -> null
    }

    companion object {
        fun fromVariantId(id: SunsetVariantId): SunsetMode = when (id) {
            SunsetVariantId.GOLDEN -> GOLDEN
            SunsetVariantId.CORAL -> CORAL
            SunsetVariantId.CRIMSON -> CRIMSON
            SunsetVariantId.PASTEL -> PASTEL
            SunsetVariantId.VIOLET -> VIOLET
        }
    }
}

data class SunsetPalette(
    val id: SunsetVariantId,
    val label: String,
    val horizonGlow: DoubleArray,
    val zenithTint: DoubleArray,
    val cloudWarm: DoubleArray,
    val cloudCool: DoubleArray,
    val waterGlint: DoubleArray,
    val suggestedCloud: Double,
    val suggestedWind: Double,
    val suggestedFog: Double,
)

object SunsetPalettes {
    val VARIANTS: Map<SunsetVariantId, SunsetPalette> = mapOf(
        SunsetVariantId.GOLDEN to SunsetPalette(
            id = SunsetVariantId.GOLDEN,
            label = "Золотой горизонт",
            horizonGlow = doubleArrayOf(1.0, 0.56, 0.22),
            zenithTint = doubleArrayOf(0.16, 0.30, 0.62),
            cloudWarm = doubleArrayOf(1.0, 0.64, 0.30),
            cloudCool = doubleArrayOf(0.30, 0.36, 0.56),
            waterGlint = doubleArrayOf(1.0, 0.68, 0.34),
            suggestedCloud = 0.24,
            suggestedWind = 0.20,
            suggestedFog = 0.0,
        ),
        SunsetVariantId.CORAL to SunsetPalette(
            id = SunsetVariantId.CORAL,
            label = "Коралловый бриз",
            horizonGlow = doubleArrayOf(1.0, 0.42, 0.26),
            zenithTint = doubleArrayOf(0.22, 0.25, 0.58),
            cloudWarm = doubleArrayOf(1.0, 0.46, 0.34),
            cloudCool = doubleArrayOf(0.29, 0.31, 0.52),
            waterGlint = doubleArrayOf(1.0, 0.52, 0.34),
            suggestedCloud = 0.44,
            suggestedWind = 0.26,
            suggestedFog = 0.0,
        ),
        SunsetVariantId.CRIMSON to SunsetPalette(
            id = SunsetVariantId.CRIMSON,
            label = "Алый закат",
            horizonGlow = doubleArrayOf(0.98, 0.28, 0.16),
            zenithTint = doubleArrayOf(0.18, 0.19, 0.46),
            cloudWarm = doubleArrayOf(1.0, 0.34, 0.22),
            cloudCool = doubleArrayOf(0.22, 0.22, 0.38),
            waterGlint = doubleArrayOf(1.0, 0.40, 0.22),
            suggestedCloud = 0.62,
            suggestedWind = 0.42,
            suggestedFog = 0.02,
        ),
        SunsetVariantId.PASTEL to SunsetPalette(
            id = SunsetVariantId.PASTEL,
            label = "Пастельный персик",
            horizonGlow = doubleArrayOf(1.0, 0.66, 0.52),
            zenithTint = doubleArrayOf(0.34, 0.40, 0.68),
            cloudWarm = doubleArrayOf(1.0, 0.72, 0.60),
            cloudCool = doubleArrayOf(0.46, 0.48, 0.66),
            waterGlint = doubleArrayOf(1.0, 0.74, 0.58),
            suggestedCloud = 0.36,
            suggestedWind = 0.14,
            suggestedFog = 0.16,
        ),
        SunsetVariantId.VIOLET to SunsetPalette(
            id = SunsetVariantId.VIOLET,
            label = "Сиреневые сумерки",
            horizonGlow = doubleArrayOf(0.96, 0.40, 0.44),
            zenithTint = doubleArrayOf(0.22, 0.18, 0.50),
            cloudWarm = doubleArrayOf(0.98, 0.46, 0.52),
            cloudCool = doubleArrayOf(0.26, 0.24, 0.46),
            waterGlint = doubleArrayOf(0.98, 0.50, 0.48),
            suggestedCloud = 0.48,
            suggestedWind = 0.22,
            suggestedFog = 0.04,
        ),
    )

    val ORDER = listOf(
        SunsetVariantId.CORAL,
        SunsetVariantId.GOLDEN,
        SunsetVariantId.CRIMSON,
        SunsetVariantId.PASTEL,
        SunsetVariantId.VIOLET,
    )

    fun pickRandom(exclude: SunsetVariantId? = null): SunsetVariantId {
        val pool = if (exclude != null) ORDER.filter { it != exclude } else ORDER
        return pool[Random.nextInt(pool.size)]
    }

    fun resolve(state: SeaState): SunsetPalette {
        if (state.sunsetMode == SunsetMode.AUTO) {
            return when {
                state.fog >= 0.28 -> VARIANTS.getValue(SunsetVariantId.PASTEL)
                state.storm > 0.4 || state.rain >= 0.45 || state.cloud >= 0.72 -> VARIANTS.getValue(SunsetVariantId.CRIMSON)
                state.cloud >= 0.46 && state.wind >= 0.35 -> VARIANTS.getValue(SunsetVariantId.VIOLET)
                state.cloud >= 0.28 -> VARIANTS.getValue(SunsetVariantId.CORAL)
                state.fog >= 0.08 -> VARIANTS.getValue(SunsetVariantId.PASTEL)
                else -> VARIANTS.getValue(SunsetVariantId.GOLDEN)
            }
        }
        val explicit = state.sunsetMode.toVariantIdOrNull() ?: state.activeSunsetId
        return VARIANTS[explicit] ?: VARIANTS.getValue(SunsetVariantId.CORAL)
    }
}
