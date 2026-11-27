package com.example.threed

import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

object MiniVingilotBuilder {

    val MINI_SILMARIL_POS = floatArrayOf(0f, 3.85f, 0.15f)

    private fun hullStation(t: Float): FloatArray {
        val z = -1.85f + t * 3.80f
        val beamEnv = sin(t.pow(0.80f) * PI.toFloat()).coerceAtLeast(0f).pow(0.76f)
        val halfBeam = (0.042f + 0.60f * beamEnv).coerceAtLeast(0.03f)
        val keelRocker = if (t > 0.78f) {
            val u = (t - 0.78f) / 0.22f
            0.34f * u * u
        } else if (t < 0.20f) {
            val u = (0.20f - t) / 0.20f
            0.32f * u * u
        } else {
            0f
        }
        val keelY = -0.30f + keelRocker
        val bowRise = (t - 0.48f).coerceAtLeast(0f).let { it * it * 1.25f }
        val sternRise = (0.45f - t).coerceAtLeast(0f).let { it * it * 1.85f }
        val sheerY = 0.38f + bowRise + sternRise
        val deckY = if (t < 0.28f) {
            0.32f + (0.28f - t) * 0.40f
        } else if (t > 0.80f) {
            0.32f + (t - 0.80f) * 0.65f
        } else {
            0.30f + 0.035f * cos((t - 0.54f) * PI.toFloat())
        }
        return floatArrayOf(z, halfBeam, keelY, sheerY, deckY)
    }

    fun buildCompleteMiniVingilot(): VingilotModel {
        val woodHull = MeshBuilder("mini_vingilot_hull_nimbrethil", MaterialType.NIMBRETHIL_WOOD)
        val deckMesh = MeshBuilder("mini_vingilot_deck_planks", MaterialType.DECK_PLANKS)
        val goldMesh = MeshBuilder("mini_vingilot_pure_gold_oars_trim", MaterialType.GILDED_TRIM)
        val silverMesh = MeshBuilder("mini_vingilot_silver_lantern_frames", MaterialType.SILVER_MITHRIL)
        val lanternGlowMesh = MeshBuilder("mini_vingilot_silver_lantern_cores", MaterialType.LANTERN_GLOW)
        val singleSail = MeshBuilder("mini_vingilot_single_heraldic_sail", MaterialType.ELVEN_SAIL, isSail = true)
        val pennantMesh = MeshBuilder("mini_vingilot_masthead_pennant", MaterialType.ELVEN_SAIL_PLAIN, isSail = true)
        val rigging = MeshBuilder("mini_vingilot_rigging_cordage", MaterialType.RIGGING_ROPE)
        val silmaril = MeshBuilder("mini_vingilot_silmaril_star", MaterialType.SILMARIL_GEM)
        val lanternPositions = ArrayList<FloatArray>()

        buildHullShell(woodHull)
        buildKeelAndSwanProw(woodHull, goldMesh, silverMesh)
        buildSwanWings(woodHull, silverMesh)
        buildSternTailAndLanterns(woodHull, silverMesh, lanternGlowMesh, lanternPositions)
        buildDeckBenchesAndSteeringOar(deckMesh, woodHull, goldMesh, silverMesh)
        val oars = buildRowingOars(silverMesh)
        buildSingleMastSailAndRigging(
            woodHull, goldMesh, silverMesh, lanternGlowMesh,
            singleSail, pennantMesh, rigging, silmaril, lanternPositions,
        )

        val seatedEarendilMeshes = EarendilCharacterBuilder.buildSeatedHelmsmanSubMeshes(
            origin = Vec3(0.04f, 0.51f, -1.26f),
            scale = 0.48f,
        )

        val allMeshes = listOf(
            woodHull.build(recomputeSmoothNormals = true),
            deckMesh.build(recomputeSmoothNormals = false),
            goldMesh.build(recomputeSmoothNormals = true),
            silverMesh.build(recomputeSmoothNormals = true),
            lanternGlowMesh.build(recomputeSmoothNormals = false),
            singleSail.build(recomputeSmoothNormals = true),
            pennantMesh.build(recomputeSmoothNormals = true),
            rigging.build(recomputeSmoothNormals = false),
            silmaril.build(recomputeSmoothNormals = false),
        ) + seatedEarendilMeshes

        return VingilotModel(
            subMeshes = allMeshes,
            oars = oars,
            silmarilPos = MINI_SILMARIL_POS.copyOf(),
            lanternPositions = lanternPositions,
        )
    }

    private fun buildHullShell(hull: MeshBuilder) {
        val stations = 30
        val profileSteps = 11
        for (side in intArrayOf(-1, 1)) {
            hull.addGrid(cols = stations, rows = profileSteps, flipWinding = side < 0) { c, r ->
                val t = c.toFloat() / (stations - 1)
                val (z, halfBeam, keelY, sheerY, deckY) = hullStation(t)
                val p: Vec3
                val vCoord: Float
                if (r <= 8) {
                    val s = r / 8f
                    val flare = sin(s * PI.toFloat() * 0.56f).coerceAtLeast(0f).pow(0.75f)
                    val tumblehome = if (s > 0.72f) (s - 0.72f) * 0.14f else 0f
                    val clinkerRidge = sin(s * PI.toFloat() * 7f) * 0.009f * sin(t * PI.toFloat())
                    val x = side * ((halfBeam * (flare - tumblehome) + clinkerRidge).coerceAtLeast(0.012f))
                    val y = keelY + (sheerY - keelY) * s.coerceAtLeast(0f).pow(1.10f)
                    p = Vec3(x, y, z)
                    vCoord = s * 1.4f
                } else if (r == 9) {
                    p = Vec3(side * (halfBeam * 0.96f + 0.022f), sheerY + 0.024f, z)
                    vCoord = 1.52f
                } else {
                    p = Vec3(side * (halfBeam * 0.90f), deckY - 0.02f, z)
                    vCoord = 1.70f
                }
                hull.addVertex(p, Vec3(side.toFloat(), 0.15f, 0f).normalized(), t * 3.8f, vCoord)
            }
        }
    }

    private fun buildKeelAndSwanProw(hull: MeshBuilder, gold: MeshBuilder, silver: MeshBuilder) {
        val keelPts = ArrayList<Vec3>()
        val keelRadii = ArrayList<Float>()
        for (i in 0..20) {
            val t = i / 20f
            val (z, _, keelY, _, _) = hullStation(t)
            keelPts.add(Vec3(0f, keelY - 0.025f, z))
            keelRadii.add(0.048f + 0.012f * sin(t * PI.toFloat()))
        }
        val neckSteps = 16
        for (i in 1..neckSteps) {
            val s = i.toFloat() / neckSteps
            val y = 0.38f + s * 1.24f
            val z = 1.95f + sin(s * PI.toFloat() * 0.85f) * 0.48f + (s * s) * 0.14f
            val r = 0.082f * (1f - 0.42f * s) + 0.020f * sin(s * PI.toFloat() * 2f)
            keelPts.add(Vec3(0f, y, z))
            keelRadii.add(r)
        }
        hull.addTube(keelPts, keelRadii, sides = 12, uScale = 1f, vScale = 0.8f)

        val headBase = keelPts.last()
        val headPts = listOf(
            headBase,
            headBase + Vec3(0f, 0.075f, 0.085f),
            headBase + Vec3(0f, 0.050f, 0.200f),
            headBase + Vec3(0f, -0.018f, 0.300f),
            headBase + Vec3(0f, -0.075f, 0.375f),
        )
        hull.addTube(headPts, listOf(0.062f, 0.070f, 0.050f, 0.026f, 0.009f), sides = 12, uScale = 1f, vScale = 1.5f)

        val collarCenter = keelPts[keelPts.size - 10]
        silver.addTube(
            points = listOf(collarCenter + Vec3(0f, -0.03f, -0.01f), collarCenter + Vec3(0f, 0.03f, 0.01f)),
            radii = listOf(0.090f, 0.090f),
            sides = 12,
        )
        gold.addTube(
            listOf(headBase + Vec3(0f, 0.05f, -0.03f), headBase + Vec3(0f, 0.15f, 0.025f), headBase + Vec3(0f, 0.11f, 0.15f)),
            listOf(0.020f, 0.028f, 0.009f),
            sides = 8,
        )

        for (side in intArrayOf(-1, 1)) {
            val strakePts = ArrayList<Vec3>()
            val strakeR = ArrayList<Float>()
            for (i in 0..24) {
                val t = i / 24f
                val (z, halfBeam, _, sheerY, _) = hullStation(t)
                strakePts.add(Vec3(side * (halfBeam * 0.98f + 0.024f), sheerY + 0.014f, z))
                strakeR.add(0.022f)
            }
            silver.addTube(strakePts, strakeR, sides = 8, uScale = 1f, vScale = 1.2f)
        }
    }

    private fun buildSwanWings(hull: MeshBuilder, silver: MeshBuilder) {
        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            val armPts = ArrayList<Vec3>(12)
            val armRadii = ArrayList<Float>(12)
            for (i in 0..11) {
                val u = i / 11f
                val z = 1.56f - u * 1.48f
                val tHull = ((z + 1.85f) / 3.80f).coerceIn(0.06f, 0.96f)
                val (_, halfBeam, _, sheerY, _) = hullStation(tHull)
                val sweepUp = u.coerceAtLeast(0f).pow(1.40f)
                val x = sF * (halfBeam * 0.92f + 0.045f + sin(u * PI.toFloat() * 0.72f).coerceAtLeast(0f) * 0.14f)
                val y = sheerY - 0.04f + sweepUp * 0.42f + sin(u * PI.toFloat() * 0.5f) * 0.09f
                armPts.add(Vec3(x, y, z))
                armRadii.add(0.056f * (1f - 0.60f * u) + 0.014f)
            }
            hull.addTube(armPts, armRadii, sides = 10, uScale = 1f, vScale = 1.4f)

            val trimPts = armPts.take(8).mapIndexed { idx, p -> p + Vec3(sF * 0.018f, 0.032f + (idx / 7f) * 0.014f, 0f) }
            silver.addTube(trimPts, List(trimPts.size) { i -> 0.012f * (1f - i / 10f) }, sides = 6)

            val primaryCount = 7
            for (i in 0 until primaryCount) {
                val frac = i.toFloat() / (primaryCount - 1)
                val rootZ = 0.92f - frac * 0.84f
                val tRoot = ((rootZ + 1.85f) / 3.80f).coerceIn(0.08f, 0.92f)
                val (_, beamRoot, _, sheerRoot, _) = hullStation(tRoot)
                val flareOut = 0.095f + (1f - frac) * 0.13f
                val shingleX = (primaryCount - 1 - i) * 0.007f
                val p0 = Vec3(sF * (beamRoot * 0.94f + flareOut * 0.45f + shingleX), sheerRoot + 0.05f + (1f - frac) * 0.19f, rootZ + 0.13f)
                val tipY = 1.10f - frac * 0.50f
                val tipZ = rootZ - (0.96f - frac * 0.34f)
                val tipX = sF * (beamRoot * 0.94f + flareOut + 0.13f - frac * 0.05f + shingleX)
                val p1 = Vec3((p0.x + tipX) * 0.5f + sF * 0.04f, p0.y + (tipY - p0.y) * 0.34f, p0.z + (tipZ - p0.z) * 0.52f)
                val p2 = Vec3(tipX - sF * 0.012f, p0.y + (tipY - p0.y) * 0.78f, tipZ + 0.06f)
                VingilotHullBuilder.addCarvedFeatherBlade(
                    builder = hull,
                    p0 = p0, p1 = p1, p2 = p2, p3 = Vec3(tipX, tipY, tipZ),
                    outHint = Vec3(sF, 0.20f, 0.14f).normalized(),
                    bladeHalfWidth = 0.072f - frac * 0.010f,
                    bladeHalfThick = 0.016f,
                    lengthSteps = 9,
                    loopSteps = 10,
                )
            }

            val secCount = 6
            for (i in 0 until secCount) {
                val frac = i.toFloat() / (secCount - 1)
                val rootZ = 1.22f - frac * 0.84f
                val tRoot = ((rootZ + 1.85f) / 3.80f).coerceIn(0.10f, 0.92f)
                val (_, beamRoot, _, sheerRoot, _) = hullStation(tRoot)
                val shingleX = 0.036f + (secCount - 1 - i) * 0.005f
                val p0 = Vec3(sF * (beamRoot * 0.93f + 0.04f + shingleX), sheerRoot - 0.015f + (1f - frac) * 0.10f, rootZ + 0.10f)
                val tipY = sheerRoot + 0.13f + (1f - frac) * 0.27f
                val tipZ = rootZ - (0.60f - frac * 0.18f)
                val tipX = sF * (beamRoot * 0.94f + 0.14f + (1f - frac) * 0.06f + shingleX)
                val p1 = Vec3((p0.x + tipX) * 0.5f + sF * 0.025f, p0.y + (tipY - p0.y) * 0.38f, p0.z + (tipZ - p0.z) * 0.50f)
                val p2 = Vec3(tipX, p0.y + (tipY - p0.y) * 0.78f, tipZ + 0.05f)
                VingilotHullBuilder.addCarvedFeatherBlade(
                    builder = hull,
                    p0 = p0, p1 = p1, p2 = p2, p3 = Vec3(tipX, tipY, tipZ),
                    outHint = Vec3(sF, 0.22f, 0.12f).normalized(),
                    bladeHalfWidth = 0.065f,
                    bladeHalfThick = 0.015f,
                    lengthSteps = 8,
                    loopSteps = 9,
                )
            }

            val covCount = 5
            for (i in 0 until covCount) {
                val frac = i.toFloat() / (covCount - 1)
                val rootZ = 1.48f - frac * 0.72f
                val tRoot = ((rootZ + 1.85f) / 3.80f).coerceIn(0.15f, 0.94f)
                val (_, beamRoot, _, sheerRoot, _) = hullStation(tRoot)
                val shingleX = 0.052f + (covCount - 1 - i) * 0.004f
                val p0 = Vec3(sF * (beamRoot * 0.91f + 0.025f + shingleX), sheerRoot - 0.06f + (1f - frac) * 0.05f, rootZ + 0.06f)
                val tipY = sheerRoot + 0.02f + (1f - frac) * 0.14f
                val tipZ = rootZ - (0.36f - frac * 0.06f)
                val tipX = sF * (beamRoot * 0.93f + 0.09f + (1f - frac) * 0.04f + shingleX)
                val p1 = Vec3((p0.x + tipX) * 0.5f, p0.y + (tipY - p0.y) * 0.42f, (p0.z + tipZ) * 0.5f)
                val p2 = Vec3(tipX, p0.y + (tipY - p0.y) * 0.80f, tipZ + 0.03f)
                VingilotHullBuilder.addCarvedFeatherBlade(
                    builder = hull,
                    p0 = p0, p1 = p1, p2 = p2, p3 = Vec3(tipX, tipY, tipZ),
                    outHint = Vec3(sF, 0.24f, 0.10f).normalized(),
                    bladeHalfWidth = 0.058f,
                    bladeHalfThick = 0.014f,
                    lengthSteps = 7,
                    loopSteps = 8,
                )
            }
        }
    }

    private fun buildSternTailAndLanterns(
        hull: MeshBuilder,
        silver: MeshBuilder,
        lanternGlow: MeshBuilder,
        lanternPositions: MutableList<FloatArray>,
    ) {
        val postPts = ArrayList<Vec3>(14)
        val postRadii = ArrayList<Float>(14)
        for (i in 0..13) {
            val s = i / 13f
            val y = 0.48f + s * 1.15f
            val z = -1.68f - sin(s * PI.toFloat() * 0.82f).coerceAtLeast(0f) * 0.50f + s * s * 0.05f
            val r = 0.092f * (1f - 0.68f * s) + 0.018f * sin(s * PI.toFloat())
            postPts.add(Vec3(0f, y, z))
            postRadii.add(r)
        }
        hull.addTube(postPts, postRadii, sides = 12, uScale = 1f, vScale = 1.2f)

        val collarP = postPts[8]
        silver.addTube(listOf(collarP + Vec3(0f, -0.02f, 0.01f), collarP + Vec3(0f, 0.03f, -0.01f)), listOf(0.054f, 0.050f), sides = 12)

        val tailConfigs = listOf(
            floatArrayOf(0.00f, 1.25f, -2.10f, 0.00f, 1.72f, -2.24f, 0.066f),
            floatArrayOf(-0.018f, 1.20f, -2.07f, -0.048f, 1.62f, -2.28f, 0.058f),
            floatArrayOf(+0.018f, 1.20f, -2.07f, +0.048f, 1.62f, -2.28f, 0.058f),
            floatArrayOf(-0.030f, 1.13f, -2.04f, -0.070f, 1.48f, -2.32f, 0.050f),
            floatArrayOf(+0.030f, 1.13f, -2.04f, +0.070f, 1.48f, -2.32f, 0.050f),
        )
        for ((idx, cfg) in tailConfigs.withIndex()) {
            val p0 = Vec3(cfg[0], cfg[1], cfg[2])
            val p3 = Vec3(cfg[3], cfg[4], cfg[5])
            val p1 = Vec3(p0.x + (p3.x - p0.x) * 0.35f, p0.y + (p3.y - p0.y) * 0.42f, p0.z - 0.08f)
            val p2 = Vec3(p3.x, p0.y + (p3.y - p0.y) * 0.80f, p3.z - 0.025f)
            VingilotHullBuilder.addCarvedFeatherBlade(
                builder = hull,
                p0 = p0, p1 = p1, p2 = p2, p3 = p3,
                outHint = Vec3(cfg[3] * 1.5f, 0.30f, -1.0f).normalized(),
                bladeHalfWidth = cfg[6],
                bladeHalfThick = 0.018f - idx * 0.0012f,
                lengthSteps = 8,
                loopSteps = 9,
            )
        }

        val sternBase = Vec3(0f, 0.68f, -1.70f)
        val sternHook = Vec3(0f, 1.32f, -1.86f)
        silver.addTube(listOf(sternBase, Vec3(0f, 1.08f, -1.79f), sternHook), listOf(0.019f, 0.015f, 0.012f), sides = 8)
        VingilotHullBuilder.addSilverLantern(silver, lanternGlow, sternHook + Vec3(0f, -0.055f, 0f), scale = 1.0f, lanternPositions)

        for (side in intArrayOf(-1, 1)) {
            for (t in floatArrayOf(0.22f, 0.78f)) {
                val (z, halfBeam, _, sheerY, _) = hullStation(t)
                val postBase = Vec3(side * (halfBeam * 0.94f), sheerY + 0.01f, z)
                val postTop = postBase + Vec3(side * 0.045f, 0.20f, 0f)
                silver.addTube(listOf(postBase, postTop), listOf(0.014f, 0.011f), sides = 6)
                VingilotHullBuilder.addSilverLantern(silver, lanternGlow, postTop + Vec3(0f, -0.035f, 0f), scale = 0.82f, lanternPositions)
            }
        }
    }

    private fun buildDeckBenchesAndSteeringOar(
        deck: MeshBuilder,
        wood: MeshBuilder,
        gold: MeshBuilder,
        silver: MeshBuilder,
    ) {
        val stations = 26
        val across = 11
        deck.addGrid(cols = across, rows = stations, flipWinding = true) { c, r ->
            val t = r.toFloat() / (stations - 1)
            val u = (c.toFloat() / (across - 1)) * 2f - 1f
            val (z, halfBeam, _, _, deckY) = hullStation(t)
            val camber = (1f - u * u) * 0.032f
            val x = u * (halfBeam * 0.90f)
            deck.addVertex(Vec3(x, deckY + camber, z), Vec3(0f, 1f, 0f), (x + 0.7f) * 1.8f, z * 1.4f)
        }

        wood.addBox(Vec3(0f, 0.36f, 0.15f), Vec3(0.15f, 0.045f, 0.15f))
        for (bz in floatArrayOf(-0.48f, 0.58f, 1.02f)) {
            val t = ((bz + 1.85f) / 3.80f).coerceIn(0.1f, 0.9f)
            val (_, halfBeam, _, _, deckY) = hullStation(t)
            wood.addBox(Vec3(0f, deckY + 0.15f, bz), Vec3(halfBeam * 0.84f, 0.018f, 0.095f))
        }

        wood.addBox(Vec3(0f, 0.694f, -1.27f), Vec3(0.38f, 0.018f, 0.115f))
        for (side in intArrayOf(-1, 1)) {
            wood.addBox(Vec3(side * 0.31f, 0.59f, -1.27f), Vec3(0.032f, 0.095f, 0.085f))
            silver.addBox(Vec3(side * 0.36f, 0.695f, -1.27f), Vec3(0.018f, 0.022f, 0.105f))
        }

        val oarTip = Vec3(0.55f, -0.18f, -1.96f)
        val oarMid = Vec3(0.49f, 0.24f, -1.62f)
        val oarPivot = Vec3(0.415f, 0.61f, -1.30f)
        val oarTop = Vec3(0.265f, 0.92f, -1.03f)
        gold.addTube(
            points = listOf(oarTop, oarPivot, oarMid, oarTip),
            radii = listOf(0.024f, 0.030f, 0.034f, 0.044f),
            sides = 10,
        )
        gold.addBox(Vec3(0.525f, -0.02f, -1.82f), Vec3(0.016f, 0.24f, 0.115f), yawRad = 0.28f)
        silver.addBox(oarPivot, Vec3(0.042f, 0.036f, 0.042f))
        silver.addTube(listOf(oarTop - (oarTop - oarPivot) * 0.15f, oarTop), listOf(0.028f, 0.026f), sides = 8)

        val tillerEnd = Vec3(-0.04f, 0.935f, -0.99f)
        wood.addTube(listOf(oarTop, tillerEnd), listOf(0.022f, 0.018f), sides = 8)
        silver.addTube(listOf(tillerEnd + Vec3(0.04f, -0.002f, -0.005f), tillerEnd), listOf(0.021f, 0.012f), sides = 8)
    }

    private fun buildRowingOars(silver: MeshBuilder): List<OarPart> {
        val oars = ArrayList<OarPart>(2)
        // One pair of pure-gold oars seated at midship gunwale oarlocks;
        // stows neatly forward & inboard across the three thwarts under wind!
        val tRow = 0.52f
        val (zRow, halfBeamRow, _, sheerRow, _) = hullStation(tRow)
        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            val pivot = Vec3(sF * (halfBeamRow * 0.94f), sheerRow + 0.022f, zRow)

            // Empty silver oarlock brackets along gunwale + thwart lashing clips
            silver.addBox(pivot, Vec3(0.020f, 0.022f, 0.026f))
            silver.addBox(Vec3(sF * 0.33f, 0.516f, -0.48f), Vec3(0.026f, 0.020f, 0.024f))
            silver.addBox(Vec3(sF * 0.26f, 0.516f, 1.02f), Vec3(0.026f, 0.020f, 0.024f))

            val oarBuilder = MeshBuilder("mini_vingilot_oar_${if (side < 0) "p" else "s"}", MaterialType.GILDED_TRIM)
            val inboard = Vec3(-sF * 0.24f, 0.06f, 0f)
            val collar = Vec3(0f, 0f, 0f)
            val bladeStart = Vec3(sF * 0.78f, -0.26f, 0f)
            val bladeTip = Vec3(sF * 1.24f, -0.42f, 0f)

            oarBuilder.addTube(
                points = listOf(inboard, collar, bladeStart),
                radii = listOf(0.015f, 0.018f, 0.014f),
                sides = 8,
            )
            val dir = (bladeTip - bladeStart).normalized()
            val bladeMid = (bladeStart + bladeTip) * 0.5f
            oarBuilder.addBox(
                center = bladeMid,
                halfExtents = Vec3(0.052f, 0.008f, (bladeTip - bladeStart).length() * 0.52f),
                yawRad = atan2(dir.x, dir.z),
            )

            oars.add(
                OarPart(
                    subMesh = oarBuilder.build(recomputeSmoothNormals = true),
                    pivot = pivot,
                    side = sF,
                    index = 0,
                    // Stows forward across the thwarts longitudinally when sail carries the wind
                    stowOffset = Vec3(-sF * 0.27f, 0.11f, -0.06f),
                    stowYawRad = sF * 1.52f,
                    stowRollRad = 0.34f,
                    basePitchDownRad = 0.33f,
                    isMini = true,
                ),
            )
        }
        return oars
    }

    private fun buildSingleMastSailAndRigging(
        wood: MeshBuilder,
        gilded: MeshBuilder,
        silver: MeshBuilder,
        lanternGlow: MeshBuilder,
        singleSail: MeshBuilder,
        pennantMesh: MeshBuilder,
        rigging: MeshBuilder,
        silmaril: MeshBuilder,
        lanternPositions: MutableList<FloatArray>,
    ) {
        wood.addTube(
            points = listOf(Vec3(0f, 0.34f, 0.15f), Vec3(0f, 2.45f, 0.15f), Vec3(0f, 3.74f, 0.15f)),
            radii = listOf(0.072f, 0.052f, 0.026f),
            sides = 12,
        )

        val yYard = 2.66f
        val zYard = 0.20f
        val halfSpan = 1.38f
        val maxR = 0.044f
        wood.addTube(
            points = listOf(
                Vec3(-halfSpan, yYard - 0.035f, zYard - 0.04f),
                Vec3(-halfSpan * 0.5f, yYard, zYard),
                Vec3(0f, yYard + 0.012f, zYard + 0.012f),
                Vec3(halfSpan * 0.5f, yYard, zYard),
                Vec3(halfSpan, yYard - 0.035f, zYard - 0.04f),
            ),
            radii = listOf(maxR * 0.42f, maxR * 0.82f, maxR, maxR * 0.82f, maxR * 0.42f),
            sides = 8,
        )
        gilded.addBox(Vec3(-halfSpan, yYard - 0.035f, zYard - 0.04f), Vec3(0.030f, maxR * 0.55f, maxR * 0.55f))
        gilded.addBox(Vec3(halfSpan, yYard - 0.035f, zYard - 0.04f), Vec3(0.030f, maxR * 0.55f, maxR * 0.55f))

        val cols = 28
        val rows = 24
        val topY = 2.63f
        val bottomY = 1.24f
        val topHalfW = 1.26f
        val bottomHalfW = 1.16f
        val bellyDepth = 0.46f
        singleSail.addGrid(cols = cols, rows = rows) { c, r ->
            val u = c.toFloat() / (cols - 1)
            val v = r.toFloat() / (rows - 1)
            val xNorm = u * 2f - 1f
            val halfW = topHalfW * (1f - v) + bottomHalfW * v
            val waistPinch = 1f - 0.05f * sin(v * PI.toFloat())
            val x = xNorm * halfW * waistPinch
            val footArch = sin(u * PI.toFloat()) * 0.09f * v
            val y = topY - (topY - bottomY - footArch) * v
            val horizArch = cos(xNorm * PI.toFloat() * 0.5f).coerceAtLeast(0f)
            val vertArch = sin(v.coerceAtLeast(0f).pow(0.75f) * PI.toFloat()).coerceAtLeast(0f)
            val billow = bellyDepth * horizArch * vertArch
            val clothW = (v.coerceAtLeast(0f).pow(0.85f) * (0.35f + 0.65f * horizArch)).coerceIn(0f, 1f)
            singleSail.addVertex(Vec3(x, y, 0.22f + billow), Vec3(0f, 0f, 1f), u, v, clothW)
        }

        val pOrigin = Vec3(0f, 3.69f, 0.14f)
        val pCols = 14
        val pRows = 5
        pennantMesh.addGrid(cols = pCols, rows = pRows) { c, r ->
            val u = c.toFloat() / (pCols - 1)
            val v = r.toFloat() / (pRows - 1) - 0.5f
            val taper = 1f - u * 0.88f
            val waveX = sin(u * PI.toFloat() * 2.2f) * 0.06f * u
            val droopY = -u * u * 0.05f
            pennantMesh.addVertex(
                pOrigin + Vec3(waveX, v * 0.13f * taper + droopY, -u * 0.78f),
                Vec3(1f, 0f, 0f),
                u * 0.25f,
                (v + 0.5f) * 0.25f,
                clothWeight = u.coerceAtLeast(0f).pow(0.7f),
            )
        }

        fun rope(a: Vec3, b: Vec3, r: Float = 0.007f) {
            rigging.addTube(listOf(a, b), listOf(r, r), sides = 5, capEnds = false)
        }
        rope(Vec3(0f, 3.64f, 0.15f), Vec3(0f, 0.85f, 2.20f), 0.009f)
        rope(Vec3(0f, 3.64f, 0.15f), Vec3(0f, 1.38f, -2.06f), 0.009f)

        for (side in intArrayOf(-1, 1)) {
            val top = Vec3(side * 0.08f, 2.74f, 0.15f)
            val anchors = listOf(
                Vec3(side * 0.55f, 0.42f, 0.30f),
                Vec3(side * 0.57f, 0.42f, 0.14f),
                Vec3(side * 0.55f, 0.43f, -0.02f),
            )
            for (anc in anchors) rope(top, anc, 0.0075f)
            for (step in 1..9) {
                val f = step / 10f
                rope(anchors.first() * (1f - f) + top * f, anchors.last() * (1f - f) + top * f, 0.004f)
            }
            rope(Vec3(0f, 3.59f, 0.15f), Vec3(side * 1.32f, 2.63f, 0.16f), 0.0055f)
            rope(Vec3(side * 1.32f, 2.63f, 0.16f), Vec3(side * 0.48f, 0.50f, -0.75f), 0.0055f)

            val anchor = Vec3(side * 1.30f, 2.62f, 0.16f)
            val center = anchor + Vec3(0f, -0.18f, 0f)
            rigging.addTube(listOf(anchor, center + Vec3(0f, 0.07f, 0f)), listOf(0.0045f, 0.0045f), sides = 5)
            VingilotHullBuilder.addSilverLantern(silver, lanternGlow, center, scale = 0.82f, lanternPositions)
        }

        val c = Vec3(MINI_SILMARIL_POS[0], MINI_SILMARIL_POS[1], MINI_SILMARIL_POS[2])
        val top = silmaril.addVertex(c + Vec3(0f, 0.12f, 0f), Vec3(0f, 1f, 0f), 0.5f, 0f)
        val bot = silmaril.addVertex(c + Vec3(0f, -0.12f, 0f), Vec3(0f, -1f, 0f), 0.5f, 1f)
        val eq = (0 until 8).map { i ->
            val a = (i / 8f) * PI.toFloat() * 2f
            val rad = if (i % 2 == 0) 0.09f else 0.065f
            val n = Vec3(cos(a), 0f, sin(a)).normalized()
            silmaril.addVertex(c + Vec3(n.x * rad, 0f, n.z * rad), n, i / 8f, 0.5f)
        }
        for (i in 0 until 8) {
            val next = (i + 1) % 8
            silmaril.addTriangle(top, eq[next], eq[i])
            silmaril.addTriangle(bot, eq[i], eq[next])
        }
        val ringPts = (0..18).map { i ->
            val a = (i / 18f) * PI.toFloat() * 2f
            c + Vec3(cos(a) * 0.17f, sin(a) * 0.17f, 0f)
        }
        gilded.addTube(ringPts, List(ringPts.size) { 0.010f }, sides = 6, capEnds = false)

        val prowGem = Vec3(0f, 1.18f, 2.34f)
        val pTop = silmaril.addVertex(prowGem + Vec3(0f, 0.05f, 0f), Vec3(0f, 1f, 0f), 0.5f, 0f)
        val pBot = silmaril.addVertex(prowGem + Vec3(0f, -0.05f, 0f), Vec3(0f, -1f, 0f), 0.5f, 1f)
        val pEq = (0 until 6).map { i ->
            val a = (i / 6f) * PI.toFloat() * 2f
            val n = Vec3(cos(a), 0f, sin(a))
            silmaril.addVertex(prowGem + n * 0.042f, n, i / 6f, 0.5f)
        }
        for (i in 0 until 6) {
            val next = (i + 1) % 6
            silmaril.addTriangle(pTop, pEq[next], pEq[i])
            silmaril.addTriangle(pBot, pEq[i], pEq[next])
        }
    }
}
