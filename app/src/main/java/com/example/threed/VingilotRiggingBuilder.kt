package com.example.threed

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

object VingilotRiggingBuilder {

    val SILMARIL_PEAK_POS = floatArrayOf(0f, 4.98f, 0.15f)

    fun buildCompleteVingilot(): VingilotModel {
        val hullResult = VingilotHullBuilder.buildHullSubMeshes()
        val lanternPositions = hullResult.lanternPositions.toMutableList()

        val mastsWood = MeshBuilder("vingilot_masts_spars", MaterialType.NIMBRETHIL_WOOD)
        val trimGilded = MeshBuilder("vingilot_mast_fittings", MaterialType.GILDED_TRIM)
        val silverRiggingTrim = MeshBuilder("vingilot_silver_rigging_lanterns", MaterialType.SILVER_MITHRIL)
        val riggingLanternGlow = MeshBuilder("vingilot_rigging_lantern_cores", MaterialType.LANTERN_GLOW)
        val crestSails = MeshBuilder("vingilot_heraldic_sails", MaterialType.ELVEN_SAIL, isSail = true)
        val plainSails = MeshBuilder("vingilot_silver_sails", MaterialType.ELVEN_SAIL_PLAIN, isSail = true)
        val rigging = MeshBuilder("vingilot_rigging_cordage", MaterialType.RIGGING_ROPE)
        val silmaril = MeshBuilder("vingilot_silmaril_star", MaterialType.SILMARIL_GEM)

        buildMastsAndYards(mastsWood, trimGilded)
        buildSailsAndPennant(crestSails, plainSails)
        buildStandingRigging(rigging)
        buildRiggingSilverLanterns(silverRiggingTrim, riggingLanternGlow, rigging, lanternPositions)
        buildSilmarilAndHalo(silmaril, trimGilded)

        val helmsmanMeshes = EarendilCharacterBuilder.buildShipHelmsmanSubMeshes(
            origin = Vec3(0f, 0.695f, -1.96f),
            scale = 0.50f,
        )

        val allMeshes = hullResult.subMeshes + listOf(
            mastsWood.build(recomputeSmoothNormals = false),
            trimGilded.build(recomputeSmoothNormals = true),
            silverRiggingTrim.build(recomputeSmoothNormals = true),
            riggingLanternGlow.build(recomputeSmoothNormals = false),
            crestSails.build(recomputeSmoothNormals = true),
            plainSails.build(recomputeSmoothNormals = true),
            rigging.build(recomputeSmoothNormals = false),
            silmaril.build(recomputeSmoothNormals = false),
        ) + helmsmanMeshes

        return VingilotModel(
            subMeshes = allMeshes,
            oars = hullResult.oars,
            silmarilPos = SILMARIL_PEAK_POS.copyOf(),
            lanternPositions = lanternPositions,
        )
    }

    private fun buildMastsAndYards(wood: MeshBuilder, gilded: MeshBuilder) {
        wood.addTube(
            points = listOf(Vec3(0f, 0.34f, 0.15f), Vec3(0f, 3.12f, 0.15f), Vec3(0f, 4.84f, 0.15f)),
            radii = listOf(0.088f, 0.064f, 0.032f),
            sides = 12,
        )
        val nestY = 3.38f
        wood.addTube(
            points = listOf(Vec3(0f, nestY - 0.14f, 0.15f), Vec3(0f, nestY + 0.04f, 0.15f)),
            radii = listOf(0.11f, 0.25f),
            sides = 12,
        )
        gilded.addTube(
            points = listOf(Vec3(0f, nestY + 0.02f, 0.15f), Vec3(0f, nestY + 0.11f, 0.15f)),
            radii = listOf(0.255f, 0.265f),
            sides = 12,
        )
        addYard(wood, gilded, y = 3.06f, z = 0.22f, halfSpan = 1.62f, maxR = 0.052f)
        addYard(wood, gilded, y = 4.32f, z = 0.21f, halfSpan = 1.06f, maxR = 0.036f)

        wood.addTube(
            points = listOf(Vec3(0f, 0.42f, 1.45f), Vec3(0f, 2.54f, 1.45f), Vec3(0f, 3.88f, 1.45f)),
            radii = listOf(0.072f, 0.050f, 0.026f),
            sides = 10,
        )
        addYard(wood, gilded, y = 2.52f, z = 1.51f, halfSpan = 1.18f, maxR = 0.042f)
        addYard(wood, gilded, y = 3.54f, z = 1.50f, halfSpan = 0.78f, maxR = 0.030f)

        wood.addTube(
            points = listOf(Vec3(0f, 0.62f, -1.38f), Vec3(0f, 3.60f, -1.38f)),
            radii = listOf(0.056f, 0.024f),
            sides = 10,
        )
        wood.addTube(
            points = listOf(Vec3(0f, 2.08f, -0.82f), Vec3(0f, 2.74f, -1.44f), Vec3(0f, 3.46f, -2.24f)),
            radii = listOf(0.020f, 0.036f, 0.018f),
            sides = 8,
        )

        wood.addTube(
            points = listOf(Vec3(0f, 0.56f, 2.15f), Vec3(0f, 0.85f, 3.15f), Vec3(0f, 1.18f, 4.10f)),
            radii = listOf(0.062f, 0.046f, 0.022f),
            sides = 10,
        )
        gilded.addTube(
            points = listOf(Vec3(0f, 1.16f, 4.04f), Vec3(0f, 1.21f, 4.18f)),
            radii = listOf(0.030f, 0.010f),
            sides = 8,
        )
    }

    private fun addYard(
        wood: MeshBuilder,
        gilded: MeshBuilder,
        y: Float,
        z: Float,
        halfSpan: Float,
        maxR: Float,
    ) {
        val pts = listOf(
            Vec3(-halfSpan, y - 0.04f, z - 0.05f),
            Vec3(-halfSpan * 0.5f, y, z),
            Vec3(0f, y + 0.015f, z + 0.015f),
            Vec3(halfSpan * 0.5f, y, z),
            Vec3(halfSpan, y - 0.04f, z - 0.05f),
        )
        val radii = listOf(maxR * 0.42f, maxR * 0.82f, maxR, maxR * 0.82f, maxR * 0.42f)
        wood.addTube(pts, radii, sides = 8)
        gilded.addBox(Vec3(-halfSpan, y - 0.04f, z - 0.05f), Vec3(0.035f, maxR * 0.55f, maxR * 0.55f))
        gilded.addBox(Vec3(halfSpan, y - 0.04f, z - 0.05f), Vec3(0.035f, maxR * 0.55f, maxR * 0.55f))
    }

    private fun buildSailsAndPennant(crestSails: MeshBuilder, plainSails: MeshBuilder) {
        addSquareSail(
            sails = crestSails,
            topY = 3.03f,
            bottomY = 1.46f,
            z = 0.25f,
            topHalfW = 1.48f,
            bottomHalfW = 1.34f,
            bellyDepth = 0.54f,
            cols = 28,
            rows = 24,
        )
        addSquareSail(
            sails = plainSails,
            topY = 4.29f,
            bottomY = 3.18f,
            z = 0.24f,
            topHalfW = 0.96f,
            bottomHalfW = 1.24f,
            bellyDepth = 0.40f,
            cols = 22,
            rows = 18,
        )
        addSquareSail(
            sails = crestSails,
            topY = 2.49f,
            bottomY = 1.38f,
            z = 1.54f,
            topHalfW = 1.06f,
            bottomHalfW = 0.94f,
            bellyDepth = 0.42f,
            cols = 22,
            rows = 18,
        )
        addSquareSail(
            sails = plainSails,
            topY = 3.51f,
            bottomY = 2.64f,
            z = 1.53f,
            topHalfW = 0.68f,
            bottomHalfW = 0.92f,
            bellyDepth = 0.30f,
            cols = 18,
            rows = 14,
        )
        addTriangularSail(
            sails = plainSails,
            apexTop = Vec3(0f, 3.70f, 1.48f),
            tackFront = Vec3(0f, 1.18f, 3.92f),
            clewAft = Vec3(0f, 1.36f, 1.62f),
            bellyX = 0.28f,
            cols = 16,
            rows = 18,
        )
        addTriangularSail(
            sails = plainSails,
            apexTop = Vec3(0f, 3.42f, -2.20f),
            tackFront = Vec3(0f, 2.06f, -0.85f),
            clewAft = Vec3(0f, 1.98f, -2.24f),
            bellyX = 0.24f,
            cols = 16,
            rows = 18,
        )
        addPennant(plainSails, origin = Vec3(0f, 4.78f, 0.14f), length = 0.95f, height = 0.16f)
    }

    private fun addSquareSail(
        sails: MeshBuilder,
        topY: Float,
        bottomY: Float,
        z: Float,
        topHalfW: Float,
        bottomHalfW: Float,
        bellyDepth: Float,
        cols: Int,
        rows: Int,
    ) {
        sails.addGrid(cols = cols, rows = rows) { c, r ->
            val u = c.toFloat() / (cols - 1)
            val v = r.toFloat() / (rows - 1)
            val xNorm = u * 2f - 1f
            val halfW = topHalfW * (1f - v) + bottomHalfW * v
            val waistPinch = 1f - 0.05f * sin(v * PI.toFloat())
            val x = xNorm * halfW * waistPinch
            val footArch = sin(u * PI.toFloat()) * 0.10f * v
            val y = topY - (topY - bottomY - footArch) * v
            val horizArch = cos(xNorm * PI.toFloat() * 0.5f).coerceAtLeast(0f)
            val vertArch = sin(v.coerceAtLeast(0f).pow(0.75f) * PI.toFloat()).coerceAtLeast(0f)
            val billow = bellyDepth * horizArch * vertArch
            val clothW = (v.coerceAtLeast(0f).pow(0.85f) * (0.35f + 0.65f * horizArch)).coerceIn(0f, 1f)
            sails.addVertex(
                p = Vec3(x, y, z + billow),
                n = Vec3(0f, 0f, 1f),
                u = u,
                v = v,
                clothWeight = clothW,
            )
        }
    }

    private fun addTriangularSail(
        sails: MeshBuilder,
        apexTop: Vec3,
        tackFront: Vec3,
        clewAft: Vec3,
        bellyX: Float,
        cols: Int,
        rows: Int,
    ) {
        sails.addGrid(cols = cols, rows = rows) { c, r ->
            val v = r.toFloat() / (rows - 1)
            val u = c.toFloat() / (cols - 1)
            val leftEdge = apexTop * (1f - v) + tackFront * v
            val rightEdge = apexTop * (1f - v) + clewAft * v
            val basePos = leftEdge * (1f - u) + rightEdge * u
            val belly = bellyX * sin(u * PI.toFloat()) * sin(v * PI.toFloat())
            val clothW = (sin(u * PI.toFloat()).coerceAtLeast(0f) * v.coerceAtLeast(0f).pow(0.7f)).coerceIn(0f, 1f)
            sails.addVertex(
                p = basePos + Vec3(belly, 0f, 0f),
                n = Vec3(1f, 0f, 0f),
                u = u,
                v = v,
                clothWeight = clothW,
            )
        }
    }

    private fun addPennant(sails: MeshBuilder, origin: Vec3, length: Float, height: Float) {
        val cols = 14
        val rows = 5
        sails.addGrid(cols = cols, rows = rows) { c, r ->
            val u = c.toFloat() / (cols - 1)
            val v = r.toFloat() / (rows - 1) - 0.5f
            val taper = 1f - u * 0.88f
            val waveX = sin(u * PI.toFloat() * 2.2f) * 0.08f * u
            val droopY = -u * u * 0.07f
            sails.addVertex(
                p = origin + Vec3(waveX, v * height * taper + droopY, -u * length),
                n = Vec3(1f, 0f, 0f),
                u = u * 0.25f,
                v = (v + 0.5f) * 0.25f,
                clothWeight = u.coerceAtLeast(0f).pow(0.7f),
            )
        }
    }

    private fun buildStandingRigging(rigging: MeshBuilder) {
        fun rope(a: Vec3, b: Vec3, r: Float = 0.008f) {
            rigging.addTube(listOf(a, b), listOf(r, r), sides = 5, capEnds = false)
        }
        rope(Vec3(0f, 4.74f, 0.15f), Vec3(0f, 3.82f, 1.45f), 0.011f)
        rope(Vec3(0f, 3.82f, 1.45f), Vec3(0f, 1.18f, 4.02f), 0.011f)
        rope(Vec3(0f, 3.40f, 1.45f), Vec3(0f, 1.00f, 3.55f), 0.009f)
        rope(Vec3(0f, 1.15f, 3.96f), Vec3(0f, 0.20f, 2.55f), 0.010f)
        rope(Vec3(0f, 4.74f, 0.15f), Vec3(0f, 3.54f, -1.38f), 0.010f)
        rope(Vec3(0f, 3.54f, -1.38f), Vec3(0f, 1.38f, -2.78f), 0.009f)

        for (side in intArrayOf(-1, 1)) {
            val mainTop = Vec3(side * 0.10f, 3.38f, 0.15f)
            val mainAnchors = listOf(
                Vec3(side * 0.68f, 0.44f, 0.35f),
                Vec3(side * 0.70f, 0.44f, 0.15f),
                Vec3(side * 0.69f, 0.44f, -0.05f),
                Vec3(side * 0.66f, 0.45f, -0.25f),
            )
            for (anchor in mainAnchors) rope(mainTop, anchor, 0.0085f)
            for (step in 1..11) {
                val frac = step / 12f
                rope(mainAnchors.first() * (1f - frac) + mainTop * frac, mainAnchors.last() * (1f - frac) + mainTop * frac, 0.0045f)
            }

            val foreTop = Vec3(side * 0.08f, 3.00f, 1.45f)
            val foreAnchors = listOf(
                Vec3(side * 0.48f, 0.56f, 1.60f),
                Vec3(side * 0.52f, 0.52f, 1.40f),
                Vec3(side * 0.56f, 0.49f, 1.20f),
            )
            for (anchor in foreAnchors) rope(foreTop, anchor, 0.0075f)
            for (step in 1..8) {
                val frac = step / 9f
                rope(foreAnchors.first() * (1f - frac) + foreTop * frac, foreAnchors.last() * (1f - frac) + foreTop * frac, 0.0045f)
            }

            rope(Vec3(0f, 4.68f, 0.15f), Vec3(side * 1.56f, 3.03f, 0.18f), 0.006f)
            rope(Vec3(side * 1.56f, 3.03f, 0.18f), Vec3(side * 0.62f, 0.52f, -0.85f), 0.006f)
            rope(Vec3(0f, 3.81f, 1.45f), Vec3(side * 1.14f, 2.49f, 1.48f), 0.006f)
        }
    }

    private fun buildRiggingSilverLanterns(
        silver: MeshBuilder,
        lanternGlow: MeshBuilder,
        rigging: MeshBuilder,
        lanternPositions: MutableList<FloatArray>,
    ) {
        fun hangLantern(anchor: Vec3, drop: Float, scale: Float) {
            val center = anchor + Vec3(0f, -drop, 0f)
            rigging.addTube(listOf(anchor, center + Vec3(0f, 0.09f * scale, 0f)), listOf(0.005f, 0.005f), sides = 5)
            VingilotHullBuilder.addSilverLantern(silver, lanternGlow, center, scale, lanternPositions)
        }
        hangLantern(Vec3(-1.54f, 3.02f, 0.18f), drop = 0.22f, scale = 0.92f)
        hangLantern(Vec3(1.54f, 3.02f, 0.18f), drop = 0.22f, scale = 0.92f)
        hangLantern(Vec3(-1.12f, 2.48f, 1.48f), drop = 0.18f, scale = 0.85f)
        hangLantern(Vec3(1.12f, 2.48f, 1.48f), drop = 0.18f, scale = 0.85f)
        hangLantern(Vec3(0f, 3.28f, 0.34f), drop = 0.16f, scale = 0.95f)
        hangLantern(Vec3(0f, 1.15f, 4.02f), drop = 0.20f, scale = 0.95f)
    }

    private fun buildSilmarilAndHalo(silmaril: MeshBuilder, gilded: MeshBuilder) {
        val c = Vec3(SILMARIL_PEAK_POS[0], SILMARIL_PEAK_POS[1], SILMARIL_PEAK_POS[2])
        val rx = 0.11f
        val ry = 0.15f
        val rz = 0.11f
        val top = silmaril.addVertex(c + Vec3(0f, ry, 0f), Vec3(0f, 1f, 0f), 0.5f, 0f)
        val bot = silmaril.addVertex(c + Vec3(0f, -ry, 0f), Vec3(0f, -1f, 0f), 0.5f, 1f)
        val eq = (0 until 8).map { i ->
            val a = (i / 8f) * PI.toFloat() * 2f
            val rad = if (i % 2 == 0) 1f else 0.72f
            val n = Vec3(cos(a), 0f, sin(a)).normalized()
            silmaril.addVertex(c + Vec3(n.x * rx * rad, 0f, n.z * rz * rad), n, i / 8f, 0.5f)
        }
        for (i in 0 until 8) {
            val next = (i + 1) % 8
            silmaril.addTriangle(top, eq[next], eq[i])
            silmaril.addTriangle(bot, eq[i], eq[next])
        }

        val ringPts = (0..20).map { i ->
            val a = (i / 20f) * PI.toFloat() * 2f
            c + Vec3(cos(a) * 0.21f, sin(a) * 0.21f, 0f)
        }
        gilded.addTube(ringPts, List(ringPts.size) { 0.012f }, sides = 6, capEnds = false)
        for (k in 0 until 8) {
            val a = (k / 8f) * PI.toFloat() * 2f
            val rLen = if (k % 2 == 0) 0.32f else 0.22f
            gilded.addTube(
                points = listOf(c + Vec3(cos(a) * 0.10f, sin(a) * 0.10f, 0f), c + Vec3(cos(a) * rLen, sin(a) * rLen, 0f)),
                radii = listOf(0.012f, 0.003f),
                sides = 5,
            )
        }

        val prowGem = Vec3(0f, 1.38f, 3.16f)
        val pTop = silmaril.addVertex(prowGem + Vec3(0f, 0.06f, 0f), Vec3(0f, 1f, 0f), 0.5f, 0f)
        val pBot = silmaril.addVertex(prowGem + Vec3(0f, -0.06f, 0f), Vec3(0f, -1f, 0f), 0.5f, 1f)
        val pEq = (0 until 6).map { i ->
            val a = (i / 6f) * PI.toFloat() * 2f
            val n = Vec3(cos(a), 0f, sin(a))
            silmaril.addVertex(prowGem + n * 0.05f, n, i / 6f, 0.5f)
        }
        for (i in 0 until 6) {
            val next = (i + 1) % 6
            silmaril.addTriangle(pTop, pEq[next], pEq[i])
            silmaril.addTriangle(pBot, pEq[i], pEq[next])
        }
    }
}
