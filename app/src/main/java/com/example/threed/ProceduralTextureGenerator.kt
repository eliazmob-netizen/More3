package com.example.threed

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import java.io.File
import java.io.FileOutputStream
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

data class MaterialTextures(
    val albedo: Bitmap,
    val normal: Bitmap,
    val roughAo: Bitmap,
)

object ProceduralTextureGenerator {
    private const val CACHE_VERSION = "vingilot_tex_v9"
    private val ioLock = Any()

    fun loadOrGenerateAll(context: Context?, maxTextureSize: Int): Map<MaterialType, MaterialTextures> =
        synchronized(ioLock) {
            val capped = maxTextureSize.coerceIn(128, 1024)
            val cacheDir = context?.let { File(it.cacheDir, "${CACHE_VERSION}_$capped").apply { mkdirs() } }
            fun res(ideal: Int): Int = min(ideal, capped).coerceAtLeast(128)

            mapOf(
                MaterialType.NIMBRETHIL_WOOD to loadOrBuild(cacheDir, MaterialType.NIMBRETHIL_WOOD, res(512)) { s ->
                    buildNimbrethilWood(s)
                },
                MaterialType.DECK_PLANKS to loadOrBuild(cacheDir, MaterialType.DECK_PLANKS, res(512)) { s ->
                    buildDeckPlanks(s)
                },
                MaterialType.ELVEN_SAIL to loadOrBuild(cacheDir, MaterialType.ELVEN_SAIL, res(1024)) { s ->
                    buildElvenSail(s, includeEmblem = true)
                },
                MaterialType.ELVEN_SAIL_PLAIN to loadOrBuild(cacheDir, MaterialType.ELVEN_SAIL_PLAIN, res(512)) { s ->
                    buildElvenSail(s, includeEmblem = false)
                },
                MaterialType.GILDED_TRIM to loadOrBuild(cacheDir, MaterialType.GILDED_TRIM, res(512)) { s ->
                    buildGildedTrim(s)
                },
                MaterialType.SILVER_MITHRIL to loadOrBuild(cacheDir, MaterialType.SILVER_MITHRIL, res(512)) { s ->
                    buildSilverMithril(s)
                },
                MaterialType.RIGGING_ROPE to loadOrBuild(cacheDir, MaterialType.RIGGING_ROPE, res(256)) { s ->
                    buildRiggingRope(s)
                },
                MaterialType.EARENDIL_SKIN_HAIR to loadOrBuild(cacheDir, MaterialType.EARENDIL_SKIN_HAIR, res(512)) { s ->
                    EarendilTextureBuilders.buildSkinAndHair(s)
                },
                MaterialType.EARENDIL_HAIR to loadOrBuild(cacheDir, MaterialType.EARENDIL_HAIR, res(512)) { s ->
                    EarendilTextureBuilders.buildGoldenHair(s)
                },
                MaterialType.EARENDIL_CHAINMAIL to loadOrBuild(cacheDir, MaterialType.EARENDIL_CHAINMAIL, res(256)) { s ->
                    EarendilTextureBuilders.buildChainmail(s)
                },
                MaterialType.EARENDIL_SURCOAT to loadOrBuild(cacheDir, MaterialType.EARENDIL_SURCOAT, res(512)) { s ->
                    EarendilTextureBuilders.buildBlueSurcoat(s)
                },
                MaterialType.EARENDIL_CLOAK to loadOrBuild(cacheDir, MaterialType.EARENDIL_CLOAK, res(256)) { s ->
                    EarendilTextureBuilders.buildCloak(s)
                },
                MaterialType.EARENDIL_GEAR to loadOrBuild(cacheDir, MaterialType.EARENDIL_GEAR, res(256)) { s ->
                    EarendilTextureBuilders.buildGearAtlas(s)
                },
                MaterialType.EARENDIL_EMERALD to loadOrBuild(cacheDir, MaterialType.EARENDIL_EMERALD, res(128)) { s ->
                    EarendilTextureBuilders.buildEmerald(s)
                },
            )
        }

    private inline fun loadOrBuild(
        dir: File?,
        mat: MaterialType,
        size: Int,
        generator: (Int) -> MaterialTextures,
    ): MaterialTextures {
        if (dir != null) {
            val aFile = File(dir, "${mat.mtlName}_a.png")
            val nFile = File(dir, "${mat.mtlName}_n.png")
            val rFile = File(dir, "${mat.mtlName}_r.png")
            if (aFile.exists() && nFile.exists() && rFile.exists()) {
                val opts = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }
                val a = BitmapFactory.decodeFile(aFile.absolutePath, opts)
                val n = BitmapFactory.decodeFile(nFile.absolutePath, opts)
                val r = BitmapFactory.decodeFile(rFile.absolutePath, opts)
                if (a != null && n != null && r != null && a.width == size && n.width == size && r.width == size) {
                    return MaterialTextures(a, n, r)
                }
                a?.recycle(); n?.recycle(); r?.recycle()
            }
            val tex = generator(size)
            runCatching {
                val aTmp = File(dir, "${mat.mtlName}_a.tmp")
                val nTmp = File(dir, "${mat.mtlName}_n.tmp")
                val rTmp = File(dir, "${mat.mtlName}_r.tmp")
                FileOutputStream(aTmp).use { tex.albedo.compress(Bitmap.CompressFormat.PNG, 100, it) }
                FileOutputStream(nTmp).use { tex.normal.compress(Bitmap.CompressFormat.PNG, 100, it) }
                FileOutputStream(rTmp).use { tex.roughAo.compress(Bitmap.CompressFormat.PNG, 100, it) }
                aTmp.renameTo(aFile)
                nTmp.renameTo(nFile)
                rTmp.renameTo(rFile)
            }
            return tex
        }
        return generator(size)
    }

    private fun hash(ix: Int, iy: Int): Float {
        var n = ix * 374761393 + iy * 668265263
        n = (n xor (n shr 13)) * 1274126177
        return ((n xor (n shr 16)) and 0x7FFFFFFF).toFloat() / 2147483647f
    }

    internal fun smoothNoise(x: Float, y: Float): Float {
        val ix = floor(x).toInt()
        val iy = floor(y).toInt()
        val fx = x - ix
        val fy = y - iy
        val ux = fx * fx * (3f - 2f * fx)
        val uy = fy * fy * (3f - 2f * fy)
        val a = hash(ix, iy)
        val b = hash(ix + 1, iy)
        val c = hash(ix, iy + 1)
        val d = hash(ix + 1, iy + 1)
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
    }

    internal fun fbm(x: Float, y: Float, octaves: Int = 4): Float {
        var sum = 0f
        var amp = 0.5f
        var freq = 1f
        var norm = 0f
        for (i in 0 until octaves) {
            sum += smoothNoise(x * freq, y * freq) * amp
            norm += amp
            amp *= 0.5f
            freq *= 2.03f
        }
        return sum / norm
    }

    internal fun packRoughAo(rough: Float, ao: Float, sheen: Float): Int {
        val rr = (rough * 255f).toInt().coerceIn(0, 255)
        val gg = (ao * 255f).toInt().coerceIn(0, 255)
        val bb = (sheen * 255f).toInt().coerceIn(0, 255)
        return Color.rgb(rr, gg, bb)
    }

    internal fun buildNormalBitmap(size: Int, height: FloatArray, strength: Float): Bitmap {
        val pixels = IntArray(size * size)
        val mask = size - 1
        for (y in 0 until size) {
            val ym = ((y - 1) and mask) * size
            val y0 = y * size
            val yp = ((y + 1) and mask) * size
            for (x in 0 until size) {
                val xm = (x - 1) and mask
                val xp = (x + 1) and mask
                val tl = height[ym + xm]; val t = height[ym + x]; val tr = height[ym + xp]
                val l = height[y0 + xm]; val r = height[y0 + xp]
                val bl = height[yp + xm]; val b = height[yp + x]; val br = height[yp + xp]
                val dx = (tr + 2f * r + br - tl - 2f * l - bl) * strength
                val dy = (bl + 2f * b + br - tl - 2f * t - tr) * strength
                var nx = -dx
                var ny = -dy
                var nz = 1f
                val invLen = 1f / sqrt(nx * nx + ny * ny + nz * nz)
                nx *= invLen; ny *= invLen; nz *= invLen
                val cr = ((nx * 0.5f + 0.5f) * 255f).toInt().coerceIn(0, 255)
                val cg = ((ny * 0.5f + 0.5f) * 255f).toInt().coerceIn(0, 255)
                val cb = ((nz * 0.5f + 0.5f) * 255f).toInt().coerceIn(0, 255)
                pixels[y0 + x] = Color.rgb(cr, cg, cb)
            }
        }
        return Bitmap.createBitmap(pixels, size, size, Bitmap.Config.ARGB_8888)
    }

    private fun buildNimbrethilWood(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        val plankCount = 10
        for (y in 0 until size) {
            val v = y.toFloat() / size
            val plankF = v * plankCount
            val plankIdx = plankF.toInt()
            val plankLocal = plankF - plankIdx
            val seamDist = minOf(plankLocal, 1f - plankLocal)
            val seamMask = (seamDist / 0.050f).coerceIn(0f, 1f)
            val bevelAO = 0.84f + 0.16f * sin(plankLocal * PI.toFloat()).coerceAtLeast(0f)
            val plankTone = (hash(plankIdx * 17, 31) - 0.5f) * 0.07f
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val buttOffset = (plankIdx * 0.37f) % 1f
                val plankU = (u * 2f + buttOffset) % 1f
                val buttDist = minOf(plankU, 1f - plankU)
                val buttMask = (buttDist / 0.012f).coerceIn(0f, 1f)
                val warp = fbm(u * 4.2f + plankIdx * 3.1f, v * 15f, 4)
                val ring = sin((v * 44f + warp * 10.5f + plankIdx * 2.1f) * PI.toFloat())
                val finePore = smoothNoise(u * 180f, v * 22f + warp * 5f)
                val lenticel = smoothNoise(u * 38f, v * 110f)
                val lenticelMark = if (lenticel > 0.84f) (lenticel - 0.84f) * 3.6f else 0f
                val isCarvedBand = plankIdx == 1 || plankIdx == 8
                val scrollWave = if (isCarvedBand) {
                    val s = abs(sin(u * PI.toFloat() * 16f) * cos((plankLocal - 0.5f) * PI.toFloat()))
                    if (s > 0.60f) (s - 0.60f) * 2.3f else 0f
                } else 0f
                val nailD1 = hypot((plankU - 0.036f) * 2.5f, plankLocal - 0.28f)
                val nailD2 = hypot((plankU - 0.036f) * 2.5f, plankLocal - 0.72f)
                val nail = if (nailD1 < 0.034f || nailD2 < 0.034f) 1f else 0f
                val seamFactor = minOf(seamMask, buttMask)
                val grainShade = (0.91f + 0.065f * ring + 0.038f * finePore - lenticelMark * 0.22f + plankTone) * bevelAO
                val r = 236f * grainShade * (0.28f + 0.72f * seamFactor) + scrollWave * 16f - nail * 42f
                val g = 232f * grainShade * (0.28f + 0.72f * seamFactor) + scrollWave * 14f - nail * 44f
                val b = 224f * grainShade * (0.26f + 0.74f * seamFactor) + scrollWave * 8f - nail * 46f
                val idx = y * size + x
                albedo[idx] = Color.rgb(r.toInt().coerceIn(0, 255), g.toInt().coerceIn(0, 255), b.toInt().coerceIn(0, 255))
                height[idx] = (0.55f + 0.14f * ring + 0.09f * finePore - lenticelMark * 0.10f) * seamFactor +
                    scrollWave * 0.30f + nail * 0.16f
                val rough = (0.34f + 0.12f * (1f - finePore) + (1f - seamFactor) * 0.48f - scrollWave * 0.12f).coerceIn(0.18f, 0.90f)
                val ao = ((0.35f + 0.65f * seamFactor) * bevelAO * (1f - nail * 0.25f)).coerceIn(0.20f, 1.0f)
                val sheen = (scrollWave * 0.45f + nail * 0.35f).coerceIn(0f, 1f)
                roughAo[idx] = packRoughAo(rough, ao, sheen)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 3.4f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun buildDeckPlanks(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        val plankCount = 16
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val plankF = u * plankCount
                val plankIdx = plankF.toInt()
                val plankLocal = plankF - plankIdx
                val seamDist = minOf(plankLocal, 1f - plankLocal)
                val seamMask = (seamDist / 0.055f).coerceIn(0f, 1f)
                val buttOffset = (plankIdx * 0.43f) % 1f
                val plankV = (v * 3f + buttOffset) % 1f
                val buttDist = minOf(plankV, 1f - plankV)
                val buttMask = (buttDist / 0.014f).coerceIn(0f, 1f)
                val warp = fbm(u * 14f, v * 5f + plankIdx * 2.7f, 4)
                val grain = sin((u * 88f + warp * 8.5f) * PI.toFloat())
                val fiber = smoothNoise(u * 24f + warp * 3f, v * 145f)
                val plankTone = (hash(plankIdx * 23, 71) - 0.5f) * 0.12f
                val nailD1 = hypot(plankLocal - 0.28f, (plankV - 0.035f) * 2.4f)
                val nailD2 = hypot(plankLocal - 0.72f, (plankV - 0.035f) * 2.4f)
                val nail = if (nailD1 < 0.042f || nailD2 < 0.042f) 1f else 0f
                val caulk = minOf(seamMask, buttMask)
                val shade = 0.89f + 0.075f * grain + 0.048f * fiber + plankTone
                val r = 204f * shade * (0.16f + 0.84f * caulk) - nail * 58f
                val g = 192f * shade * (0.16f + 0.84f * caulk) - nail * 56f
                val b = 172f * shade * (0.15f + 0.85f * caulk) - nail * 52f
                val idx = y * size + x
                albedo[idx] = Color.rgb(r.toInt().coerceIn(0, 255), g.toInt().coerceIn(0, 255), b.toInt().coerceIn(0, 255))
                height[idx] = (0.5f + 0.14f * grain + 0.08f * fiber) * caulk + nail * 0.12f
                val rough = (0.62f + 0.14f * (1f - fiber) + (1f - caulk) * 0.25f).coerceIn(0.35f, 0.95f)
                val ao = ((0.28f + 0.72f * caulk) * (1f - nail * 0.28f)).coerceIn(0.20f, 1.0f)
                roughAo[idx] = packRoughAo(rough, ao, nail * 0.3f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 3.2f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun isInside4PointStar(dx: Float, dy: Float, radius: Float): Boolean {
        val adx = abs(dx)
        val ady = abs(dy)
        if (adx + ady > radius) return false
        val armW = radius * 0.26f
        return (adx <= radius && ady <= armW * (1f - adx / radius)) ||
            (ady <= radius && adx <= armW * (1f - ady / radius))
    }

    private fun isInside6PointStar(dx: Float, dy: Float, radius: Float): Boolean {
        for (k in 0 until 6) {
            val theta = -PI.toFloat() * 0.5f + k * (PI.toFloat() / 3f)
            val rx = cos(theta)
            val ry = sin(theta)
            val along = dx * rx + dy * ry
            if (along >= 0f && along <= radius) {
                val perp = abs(-dx * ry + dy * rx)
                val halfW = radius * 0.135f * (1f - (along / (radius * 1.03f)))
                if (perp <= halfW) return true
            }
        }
        return false
    }

    private fun buildElvenSail(size: Int, includeEmblem: Boolean): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        val panels = 8
        for (y in 0 until size) {
            val v = y.toFloat() / size
            val dy = v - 0.48f
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val dx = u - 0.50f
                val gx = u * size * 0.42f
                val gy = v * size * 0.42f
                val warp = sin(gx * PI.toFloat())
                val weft = sin(gy * PI.toFloat())
                val cellParity = (((gx.toInt() + gy.toInt()) and 1) * 2 - 1).toFloat()
                val weave = 0.5f + 0.24f * warp + 0.24f * weft + 0.08f * cellParity * (warp - weft)
                val clothVar = fbm(u * 8.5f, v * 8.5f, 4)
                val panelPos = (u * panels) % 1f
                val panelDist = minOf(panelPos, 1f - panelPos)
                val isPanelSeam = panelDist < 0.022f
                val stitch = if (panelDist in 0.011f..0.020f && ((y / 4) % 2 == 0)) 1f else 0f
                val borderDist = minOf(u, 1f - u, v, 1f - v)
                val isBorderHem = borderDist < 0.032f
                val isSilverPiping = borderDist in 0.032f..0.044f
                val isReefBand = abs(v - 0.77f) < 0.008f || abs(v - 0.90f) < 0.007f
                var r = 244f - 14f * clothVar + 9f * weave - (if (isPanelSeam) 14f else 0f) - stitch * 16f
                var g = 246f - 13f * clothVar + 9f * weave - (if (isPanelSeam) 13f else 0f) - stitch * 15f
                var b = 250f - 11f * clothVar + 10f * weave - (if (isPanelSeam) 10f else 0f) - stitch * 12f
                var h = 0.42f + 0.17f * weave + 0.05f * clothVar + (if (isPanelSeam) 0.11f else 0f) + stitch * 0.08f
                var rough = 0.54f - 0.16f * weave + 0.08f * clothVar
                var ao = (0.86f + 0.14f * weave) * (if (isPanelSeam) 0.85f else 1f) * (1f - stitch * 0.16f)
                var sheen = (0.28f + 0.34f * weave).coerceIn(0f, 1f)
                if (isBorderHem || isReefBand) {
                    r *= 0.90f; g *= 0.91f; b *= 0.93f
                    h += 0.14f
                    ao *= 0.88f
                    rough += 0.12f
                }
                if (isSilverPiping) {
                    r = 212f; g = 220f; b = 235f
                    h += 0.20f
                    rough = 0.24f
                    sheen = 0.85f
                }
                if (includeEmblem) {
                    val dDiam = abs(dx) + abs(dy)
                    if (dDiam <= 0.308f) {
                        val dist = hypot(dx, dy)
                        if (dDiam >= 0.292f) {
                            r = 236f; g = 241f; b = 250f
                            h += 0.26f
                            rough = 0.22f
                            sheen = 0.90f
                        } else if (dist in 0.146f..0.174f) {
                            r = 248f + 4f * weave
                            g = 250f + 4f * weave
                            b = 254f
                            h += 0.28f
                            rough = 0.26f
                            sheen = 0.85f
                        } else if (dist < 0.146f) {
                            val radialSheen = 1f - (dist / 0.146f) * 0.25f
                            r = (18f + 12f * radialSheen) + 6f * weave
                            g = (64f + 22f * radialSheen) + 8f * weave
                            b = (138f + 36f * radialSheen) + 10f * weave
                            h += 0.16f
                            rough = 0.42f
                            sheen = 0.48f
                            if (isInside6PointStar(dx, dy, 0.144f)) {
                                r = 244f; g = 248f; b = 255f
                                h += 0.24f
                                rough = 0.20f
                                sheen = 0.92f
                            }
                            val silDist = abs(dx) * 1.25f + abs(dy)
                            if (silDist <= 0.044f) {
                                val facet = if (dx * dy >= 0f) 1.0f else 0.93f
                                r = 255f * facet
                                g = 255f * facet
                                b = 255f
                                h += 0.36f
                                rough = 0.08f
                                sheen = 1.0f
                            }
                        } else {
                            r = 10f + 4f * weave
                            g = 24f + 6f * weave
                            b = 58f + 10f * weave
                            h += 0.12f
                            rough = 0.56f
                            ao *= 0.90f
                            sheen = 0.22f
                            val inTopStar = isInside4PointStar(dx, dy + 0.222f, 0.030f)
                            val inBotStar = isInside4PointStar(dx, dy - 0.222f, 0.030f)
                            val ldx = dx + 0.222f
                            val ldy = dy
                            val inCrescent = hypot(ldx, ldy) <= 0.025f && hypot(ldx - 0.011f, ldy + 0.003f) >= 0.020f
                            val rdx = dx - 0.222f
                            val rdy = dy
                            val fullMoonD = hypot(rdx, rdy)
                            val inFullMoon = fullMoonD <= 0.023f
                            if (inTopStar || inBotStar || inCrescent || inFullMoon) {
                                val moonShade = if (inFullMoon) (1f - fullMoonD * 4f).coerceIn(0.86f, 1f) else 1f
                                r = 238f * moonShade
                                g = 244f * moonShade
                                b = 254f
                                h += 0.24f
                                rough = 0.20f
                                sheen = 0.92f
                            }
                        }
                    }
                }
                val idx = y * size + x
                albedo[idx] = Color.rgb(r.toInt().coerceIn(0, 255), g.toInt().coerceIn(0, 255), b.toInt().coerceIn(0, 255))
                height[idx] = h
                roughAo[idx] = packRoughAo(rough.coerceIn(0.05f, 0.95f), ao.coerceIn(0.3f, 1f), sheen)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 2.9f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun buildGildedTrim(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val brush = smoothNoise(u * 95f, v * 14f)
                val hammer = fbm(u * 20f, v * 20f, 3)
                val scroll = abs(sin(u * PI.toFloat() * 8f) * sin(v * PI.toFloat() * 8f))
                val relief = if (scroll > 0.58f) (scroll - 0.58f) * 1.8f else 0f
                val shade = 0.88f + 0.10f * brush + 0.08f * hammer + relief * 0.10f
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (242f * shade).toInt().coerceIn(0, 255),
                    (196f * shade).toInt().coerceIn(0, 255),
                    (78f * shade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.5f + 0.12f * hammer + relief * 0.30f
                val rough = (0.14f + 0.10f * (1f - brush) + 0.06f * hammer - relief * 0.04f).coerceIn(0.08f, 0.35f)
                val ao = (0.82f + 0.18f * relief).coerceIn(0.70f, 1.0f)
                roughAo[idx] = packRoughAo(rough, ao, 1.0f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 2.6f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun buildSilverMithril(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val brush = smoothNoise(u * 100f, v * 16f)
                val hammer = fbm(u * 22f, v * 22f, 3)
                val filigree = abs(sin(u * PI.toFloat() * 10f) * cos(v * PI.toFloat() * 10f))
                val relief = if (filigree > 0.62f) (filigree - 0.62f) * 2.0f else 0f
                val shade = 0.88f + 0.09f * brush + 0.07f * hammer + relief * 0.12f
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (224f * shade).toInt().coerceIn(0, 255),
                    (231f * shade).toInt().coerceIn(0, 255),
                    (242f * shade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.5f + 0.10f * hammer + relief * 0.32f
                val rough = (0.12f + 0.09f * (1f - brush) + 0.05f * hammer).coerceIn(0.06f, 0.30f)
                val ao = (0.84f + 0.16f * relief).coerceIn(0.70f, 1.0f)
                roughAo[idx] = packRoughAo(rough, ao, 1.0f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 2.6f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }

    private fun buildRiggingRope(size: Int): MaterialTextures {
        val albedo = IntArray(size * size)
        val height = FloatArray(size * size)
        val roughAo = IntArray(size * size)
        for (y in 0 until size) {
            val v = y.toFloat() / size
            for (x in 0 until size) {
                val u = x.toFloat() / size
                val phase = (u * 6f + v * 14f) * PI.toFloat() * 2f
                val strand = 0.5f + 0.5f * sin(phase)
                val fineTwist = 0.5f + 0.5f * sin((u * 24f - v * 10f) * PI.toFloat() * 2f)
                val shade = 0.68f + 0.28f * strand + 0.08f * fineTwist
                val idx = y * size + x
                albedo[idx] = Color.rgb(
                    (206f * shade).toInt().coerceIn(0, 255),
                    (198f * shade).toInt().coerceIn(0, 255),
                    (184f * shade).toInt().coerceIn(0, 255),
                )
                height[idx] = 0.3f + 0.55f * strand + 0.15f * fineTwist
                roughAo[idx] = packRoughAo(0.84f, 0.55f + 0.45f * strand, 0.05f)
            }
        }
        return MaterialTextures(
            albedo = Bitmap.createBitmap(albedo, size, size, Bitmap.Config.ARGB_8888),
            normal = buildNormalBitmap(size, height, 3.6f),
            roughAo = Bitmap.createBitmap(roughAo, size, size, Bitmap.Config.ARGB_8888),
        )
    }
}
