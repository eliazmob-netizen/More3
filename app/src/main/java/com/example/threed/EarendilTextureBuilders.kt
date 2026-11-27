package com.example.threed

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.sin

internal object EarendilTextureBuilders {

    fun buildSkinAndHair(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val idx = y * size + x
                if (v < 0.45f) {
                    if (u < 0.24f && v < 0.22f) {
                        val ex = (u / 0.24f) * 2f - 1f
                        val ey = (v / 0.22f) * 2f - 1f
                        val d = hypot(ex, ey)
                        when {
                            d < 0.17f -> {
                                albedo[idx] = Color.rgb(14, 18, 26)
                                height[idx] = 0.56f
                                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.06f, 0.95f, 0.85f)
                            }
                            d < 0.44f -> {
                                val radial = 0.78f + 0.22f * sin(atan2(ey, ex) * 18f)
                                val rim = smoothStep(0.44f, 0.34f, d)
                                albedo[idx] = Color.rgb(
                                    (108f * radial * rim + 48f * (1f - rim)).toInt().coerceIn(0, 255),
                                    (138f * radial * rim + 68f * (1f - rim)).toInt().coerceIn(0, 255),
                                    (166f * radial * rim + 92f * (1f - rim)).toInt().coerceIn(0, 255),
                                )
                                height[idx] = 0.54f
                                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.08f, 0.96f, 0.90f)
                            }
                            else -> {
                                albedo[idx] = Color.rgb(236, 236, 240)
                                height[idx] = 0.50f
                                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.14f, 0.95f, 0.65f)
                            }
                        }
                    } else if (u in 0.26f..0.46f && v < 0.22f) {
                        val n = ProceduralTextureGenerator.fbm(u * 38f, v * 38f, 3)
                        albedo[idx] = Color.rgb(
                            (186 + 14 * n).toInt().coerceIn(0, 255),
                            (124 + 12 * n).toInt().coerceIn(0, 255),
                            (116 + 10 * n).toInt().coerceIn(0, 255),
                        )
                        height[idx] = 0.48f + 0.08f * n
                        roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.38f, 0.92f, 0.22f)
                    } else {
                        val pore = ProceduralTextureGenerator.fbm(u * 48f, v * 48f, 3)
                        val warmth = ProceduralTextureGenerator.smoothNoise(u * 6f, v * 6f)
                        albedo[idx] = Color.rgb(
                            (232f + 10f * warmth - 8f * pore).toInt().coerceIn(0, 255),
                            (196f + 8f * warmth - 10f * pore).toInt().coerceIn(0, 255),
                            (176f + 6f * warmth - 10f * pore).toInt().coerceIn(0, 255),
                        )
                        height[idx] = 0.48f + 0.06f * pore
                        roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.46f + 0.08f * pore, 0.94f, 0.22f)
                    }
                } else {
                    val wave = sin(v * 26f + ProceduralTextureGenerator.smoothNoise(u * 14f, v * 8f) * 3.0f)
                    val strand = 0.5f + 0.5f * sin(u * 210f + wave * 2.2f)
                    val clumping = ProceduralTextureGenerator.fbm(u * 28f, v * 7f, 3)
                    val shade = 0.62f + 0.28f * strand + 0.14f * clumping
                    albedo[idx] = Color.rgb(
                        (234f * shade).toInt().coerceIn(0, 255),
                        (190f * shade).toInt().coerceIn(0, 255),
                        (94f * shade).toInt().coerceIn(0, 255),
                    )
                    height[idx] = 0.28f + 0.50f * strand + 0.18f * clumping
                    val rough = (0.28f + 0.18f * (1f - strand)).coerceIn(0.20f, 0.55f)
                    val ao = (0.64f + 0.36f * strand).coerceIn(0.50f, 1.0f)
                    roughAo[idx] = ProceduralTextureGenerator.packRoughAo(rough, ao, 0.72f)
                }
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 2.2f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildGoldenHair(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            val tipWarmth = 0.88f + 0.20f * v
            val rootShadow = 0.76f + 0.24f * smoothStep(0.0f, 0.22f, v)
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val wave = sin(v * 18f + ProceduralTextureGenerator.smoothNoise(u * 12f, v * 6f) * 2.8f)
                val coarseLock = 0.5f + 0.5f * sin(u * 58f + wave * 1.4f)
                val fineStrand = 0.5f + 0.5f * sin(u * 290f + wave * 2.6f)
                val clump = ProceduralTextureGenerator.fbm(u * 24f, v * 7f, 3)
                val shade = (0.58f + 0.22f * coarseLock + 0.16f * fineStrand + 0.12f * clump) * rootShadow * tipWarmth
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (242f * shade).toInt().coerceIn(0, 255),
                    (198f * shade).toInt().coerceIn(0, 255),
                    (98f * shade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.22f + 0.34f * coarseLock + 0.30f * fineStrand + 0.14f * clump
                val rough = (0.24f + 0.18f * (1f - fineStrand) + 0.08f * (1f - coarseLock)).coerceIn(0.18f, 0.52f)
                val ao = ((0.58f + 0.42f * coarseLock) * rootShadow).coerceIn(0.42f, 1.0f)
                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(rough, ao, 0.85f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 2.8f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildChainmail(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        val cols = 18f
        val rows = 22f
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                var ringStrength = 0f
                for (layer in 0..1) {
                    val gx = u * cols + layer * 0.5f
                    val gy = v * rows + layer * 0.5f
                    val fx = (gx - floor(gx)) * 2f - 1f
                    val fy = (gy - floor(gy)) * 2f - 1f
                    val dist = hypot(fx * 0.92f, fy * 1.10f)
                    val ringBand = 1f - abs(dist - 0.68f) / 0.22f
                    if (ringBand > ringStrength) ringStrength = ringBand.coerceIn(0f, 1f)
                }
                val micro = ProceduralTextureGenerator.smoothNoise(u * 70f, v * 70f)
                val metalShade = 0.24f + 0.78f * ringStrength + 0.08f * micro
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (212f * metalShade).toInt().coerceIn(0, 255),
                    (222f * metalShade).toInt().coerceIn(0, 255),
                    (236f * metalShade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.15f + 0.78f * ringStrength
                val rough = (0.18f + 0.25f * (1f - ringStrength)).coerceIn(0.14f, 0.50f)
                val ao = (0.32f + 0.68f * ringStrength).coerceIn(0.28f, 1.0f)
                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(rough, ao, 0.95f * ringStrength)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 4.0f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildBlueSurcoat(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val weaveX = sin(u * size * 0.55f)
                val weaveY = sin(v * size * 0.55f)
                val nap = ProceduralTextureGenerator.fbm(u * 26f, v * 26f, 3)
                val shade = 0.80f + 0.18f * nap + 0.04f * (weaveX * weaveY)
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (20f * shade).toInt().coerceIn(0, 255),
                    (54f * shade).toInt().coerceIn(0, 255),
                    (104f * shade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.44f + 0.08f * nap + 0.05f * weaveX * weaveY
                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.74f, 0.84f + 0.16f * nap, 0.42f)
            }
        }
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply {
            setPixels(albedo, 0, size, 0, 0, size, size)
        }
        val canvas = Canvas(bmp)
        val silverPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(218, 228, 242)
            style = Paint.Style.STROKE
            strokeWidth = size * 0.010f
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        val silverFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(228, 236, 248)
            style = Paint.Style.FILL
        }
        val cx = size * 0.50f
        val cy = size * 0.34f
        val starPath = Path()
        for (i in 0 until 12) {
            val a = i * PI / 6.0 - PI / 2.0
            val rad = if (i % 2 == 0) size * 0.115f else size * 0.036f
            val px = cx + cos(a).toFloat() * rad
            val py = cy + sin(a).toFloat() * rad
            if (i == 0) starPath.moveTo(px, py) else starPath.lineTo(px, py)
        }
        starPath.close()
        canvas.drawPath(starPath, silverFill)
        canvas.drawCircle(cx, cy, size * 0.145f, silverPaint)
        val hemY = size * 0.90f
        canvas.drawLine(0f, hemY, size.toFloat(), hemY, silverPaint)
        canvas.drawLine(0f, hemY + size * 0.035f, size.toFloat(), hemY + size * 0.035f, silverPaint)
        for (k in 0..8) {
            val bx = (k + 0.5f) * (size / 9f)
            canvas.drawCircle(bx, hemY + size * 0.018f, size * 0.012f, silverPaint)
        }
        val pixels = IntArray(size * size)
        bmp.getPixels(pixels, 0, size, 0, 0, size, size)
        for (i in pixels.indices) {
            val c = pixels[i]
            val lum = (Color.red(c) + Color.green(c) + Color.blue(c)) / (3f * 255f)
            if (lum > 0.55f) {
                height[i] = 0.85f
                roughAo[i] = ProceduralTextureGenerator.packRoughAo(0.24f, 0.98f, 0.92f)
            }
        }
        return MaterialTextures(
            albedo = bmp,
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 2.8f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildCloak(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val weave = sin((u + v) * size * 0.42f) * sin((u - v) * size * 0.42f)
                val fbmVal = ProceduralTextureGenerator.fbm(u * 20f, v * 20f, 3)
                val edgeDist = minOf(u, 1f - u, 1f - v)
                val silverTrim = if (edgeDist in 0.025f..0.055f) 1f else 0f
                val shade = 0.84f + 0.14f * fbmVal + 0.04f * weave
                val r = (if (silverTrim > 0.5f) 216f else 156f * shade).toInt().coerceIn(0, 255)
                val g = (if (silverTrim > 0.5f) 224f else 166f * shade).toInt().coerceIn(0, 255)
                val b = (if (silverTrim > 0.5f) 236f else 178f * shade).toInt().coerceIn(0, 255)
                val idx = y * size + x
                albedo[idx] = Color.rgb(r, g, b)
                height[idx] = 0.45f + 0.10f * fbmVal + 0.06f * weave + silverTrim * 0.25f
                val rough = if (silverTrim > 0.5f) 0.26f else 0.68f
                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(rough, 0.88f + 0.12f * fbmVal, if (silverTrim > 0.5f) 0.88f else 0.45f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 2.4f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildGearAtlas(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val idx = y * size + x
                val n = ProceduralTextureGenerator.fbm(u * 28f, v * 28f, 3)
                when {
                    u < 0.5f && v < 0.5f -> {
                        val grain = ProceduralTextureGenerator.smoothNoise(u * 90f, v * 90f)
                        val shade = 0.72f + 0.22f * n + 0.10f * grain
                        albedo[idx] = Color.rgb(
                            (84f * shade).toInt().coerceIn(0, 255),
                            (54f * shade).toInt().coerceIn(0, 255),
                            (36f * shade).toInt().coerceIn(0, 255),
                        )
                        height[idx] = 0.45f + 0.18f * grain + 0.10f * n
                        roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.46f + 0.12f * grain, 0.85f + 0.15f * n, 0.15f)
                    }
                    u >= 0.5f && v < 0.5f -> {
                        val vein = 0.5f + 0.5f * sin(v * 34f + n * 4.5f)
                        albedo[idx] = Color.rgb(
                            (148f + 34f * vein).toInt().coerceIn(0, 255),
                            (192f + 32f * vein).toInt().coerceIn(0, 255),
                            (228f + 22f * vein).toInt().coerceIn(0, 255),
                        )
                        height[idx] = 0.52f + 0.08f * vein
                        roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.14f, 0.96f, 0.75f)
                    }
                    u < 0.5f && v >= 0.5f -> {
                        if (u < 0.25f) {
                            val hornGrain = 0.5f + 0.5f * sin(v * 48f + n * 2.5f)
                            val shade = 0.86f + 0.14f * hornGrain
                            albedo[idx] = Color.rgb(
                                (234f * shade).toInt().coerceIn(0, 255),
                                (222f * shade).toInt().coerceIn(0, 255),
                                (192f * shade).toInt().coerceIn(0, 255),
                            )
                            height[idx] = 0.50f + 0.12f * hornGrain
                            roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.28f, 0.92f, 0.35f)
                        } else {
                            val ebonyGrain = ProceduralTextureGenerator.smoothNoise(u * 40f, v * 120f)
                            albedo[idx] = Color.rgb(
                                (30f + 10f * ebonyGrain).toInt(),
                                (28f + 10f * ebonyGrain).toInt(),
                                (34f + 10f * ebonyGrain).toInt(),
                            )
                            height[idx] = 0.48f + 0.08f * ebonyGrain
                            roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.32f, 0.88f, 0.22f)
                        }
                    }
                    else -> {
                        val stone = ProceduralTextureGenerator.fbm(u * 18f, v * 18f, 4)
                        val shade = 0.68f + 0.36f * stone
                        albedo[idx] = Color.rgb(
                            (44f * shade).toInt().coerceIn(0, 255),
                            (50f * shade).toInt().coerceIn(0, 255),
                            (62f * shade).toInt().coerceIn(0, 255),
                        )
                        height[idx] = 0.42f + 0.28f * stone
                        roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.58f + 0.15f * stone, 0.82f + 0.18f * stone, 0.12f)
                    }
                }
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 2.5f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    fun buildEmerald(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val du = abs(u - 0.5f)
                val dv = abs(v - 0.5f)
                val facet = (1f - (du + dv) * 1.1f).coerceIn(0.15f, 1f)
                val sparkle = 0.5f + 0.5f * cos((u * 6f + v * 6f) * PI.toFloat())
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (18f + 22f * sparkle).toInt().coerceIn(0, 255),
                    (148f + 68f * facet + 20f * sparkle).toInt().coerceIn(0, 255),
                    (68f + 38f * facet).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.40f + 0.55f * facet
                roughAo[idx] = ProceduralTextureGenerator.packRoughAo(0.06f, 0.98f, 1.0f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = ProceduralTextureGenerator.buildNormalBitmap(size, height, 3.0f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun smoothStep(edge0: Float, edge1: Float, x: Float): Float {
        val t = ((x - edge0) / (edge1 - edge0)).coerceIn(0f, 1f)
        return t * t * (3f - 2f * t)
    }
}
