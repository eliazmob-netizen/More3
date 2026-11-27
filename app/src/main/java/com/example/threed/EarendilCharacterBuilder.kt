package com.example.threed

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.sin

object EarendilCharacterBuilder {
    private val HERO_SILMARIL_POS = floatArrayOf(0f, 1.97f, 0.132f)

    private enum class HeroPose {
        AT_HELM,
        SEATED_TILLER,
    }

    fun buildShipHelmsmanSubMeshes(origin: Vec3, scale: Float): List<SubMesh> =
        buildTransformedSubMeshes(HeroPose.AT_HELM, "ship_helmsman_", origin, scale)

    fun buildSeatedHelmsmanSubMeshes(origin: Vec3, scale: Float): List<SubMesh> =
        buildTransformedSubMeshes(HeroPose.SEATED_TILLER, "mini_helmsman_", origin, scale)

    private fun buildTransformedSubMeshes(
        pose: HeroPose,
        namePrefix: String,
        origin: Vec3,
        scale: Float,
    ): List<SubMesh> {
        val raw = buildEarendilSubMeshes(pose)
        return raw.map { sub ->
            val outVerts = sub.vertices.copyOf()
            val vCount = sub.vertexCount
            for (v in 0 until vCount) {
                val base = v * SubMesh.FLOATS_PER_VERTEX
                outVerts[base] = outVerts[base] * scale + origin.x
                outVerts[base + 1] = outVerts[base + 1] * scale + origin.y
                outVerts[base + 2] = outVerts[base + 2] * scale + origin.z
                outVerts[base + 11] = outVerts[base + 11] * scale * 0.85f
            }
            sub.copy(
                name = "$namePrefix${sub.name}",
                vertices = outVerts,
            )
        }
    }

    private fun buildEarendilSubMeshes(pose: HeroPose): List<SubMesh> {
        val yShift = if (pose == HeroPose.SEATED_TILLER) -0.58f else 0f
        val skinHair = MeshBuilder("earendil_skin", MaterialType.EARENDIL_SKIN_HAIR)
        val hair = MeshBuilder("earendil_golden_hair", MaterialType.EARENDIL_HAIR, isSail = true)
        val chainmail = MeshBuilder("earendil_mithril_mail", MaterialType.EARENDIL_CHAINMAIL)
        val surcoat = MeshBuilder("earendil_blue_surcoat", MaterialType.EARENDIL_SURCOAT)
        val cloak = MeshBuilder("earendil_silver_cloak", MaterialType.EARENDIL_CLOAK, isSail = true)
        val gear = MeshBuilder("earendil_leather_chalcedony_horn", MaterialType.EARENDIL_GEAR)
        val silver = MeshBuilder("earendil_mithril_silver", MaterialType.SILVER_MITHRIL)
        val gold = MeshBuilder("earendil_pure_gold_trim", MaterialType.GILDED_TRIM)
        val emerald = MeshBuilder("earendil_emerald_brooch", MaterialType.EARENDIL_EMERALD)
        val silmaril = MeshBuilder("earendil_brow_silmaril", MaterialType.SILMARIL_GEM)
        val fletching = MeshBuilder("earendil_swan_fletching", MaterialType.ELVEN_SAIL_PLAIN)

        buildLegsAndBoots(gear, gold, surcoat, pose)
        buildTorsoAndSurcoat(chainmail, surcoat, gear, silver, gold, yShift, seated = pose == HeroPose.SEATED_TILLER)
        buildArmsAndHands(chainmail, silver, skinHair, pose)
        buildHeadFaceAndHair(skinHair, hair, silver, silmaril, yShift)
        buildFlowingCloak(cloak, emerald, silver, yShift, seated = pose == HeroPose.SEATED_TILLER)
        EarendilGearBuilder.buildSwordAndChalcedonyScabbard(gear, silver, yShift, seated = pose == HeroPose.SEATED_TILLER)
        EarendilGearBuilder.buildDragonHornBowAndQuiver(gear, silver, fletching, yShift)

        return listOf(
            skinHair.build(recomputeSmoothNormals = true),
            hair.build(recomputeSmoothNormals = false),
            chainmail.build(recomputeSmoothNormals = true),
            surcoat.build(recomputeSmoothNormals = true),
            cloak.build(recomputeSmoothNormals = true),
            gear.build(recomputeSmoothNormals = true),
            silver.build(recomputeSmoothNormals = true),
            gold.build(recomputeSmoothNormals = true),
            emerald.build(recomputeSmoothNormals = false),
            silmaril.build(recomputeSmoothNormals = false),
            fletching.build(recomputeSmoothNormals = true),
        ).filter { it.vertexCount > 0 && it.indices.isNotEmpty() }
    }

    private fun buildLegsAndBoots(
        gear: MeshBuilder,
        gold: MeshBuilder,
        surcoat: MeshBuilder,
        pose: HeroPose,
    ) {
        if (pose == HeroPose.SEATED_TILLER) {
            for (side in intArrayOf(-1, 1)) {
                val sF = side.toFloat()
                val hip = Vec3(sF * 0.120f, 0.45f, 0.00f)
                val knee = Vec3(sF * 0.155f, 0.41f, 0.33f)
                val ankle = Vec3(sF * 0.155f, 0.11f, 0.36f)
                val footX = ankle.x
                val footZ = ankle.z
                surcoat.addTube(
                    points = listOf(hip, knee, Vec3(footX, 0.30f, footZ)),
                    radii = listOf(0.105f, 0.088f, 0.072f),
                    sides = 10,
                )
                val bootPts = listOf(
                    Vec3(footX, 0.34f, footZ),
                    Vec3(footX, 0.22f, footZ - 0.005f),
                    Vec3(footX, 0.09f, footZ),
                )
                addAtlasTube(gear, bootPts, listOf(0.080f, 0.068f, 0.062f), sides = 10, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
                addAtlasTube(gear, listOf(Vec3(footX, 0.35f, footZ), Vec3(footX, 0.30f, footZ)), listOf(0.088f, 0.086f), sides = 10, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
                gold.addBox(Vec3(footX + sF * 0.052f, 0.31f, footZ + 0.064f), Vec3(0.020f, 0.022f, 0.012f), yawRad = sF * 0.4f)
                val yaw = sF * 0.12f
                val footDir = Vec3(sin(yaw), 0f, cos(yaw))
                val footPts = listOf(
                    Vec3(footX, 0.075f, footZ) - footDir * 0.04f,
                    Vec3(footX, 0.068f, footZ) + footDir * 0.06f,
                    Vec3(footX, 0.046f, footZ) + footDir * 0.16f,
                    Vec3(footX, 0.032f, footZ) + footDir * 0.21f,
                )
                addAtlasTube(gear, footPts, listOf(0.062f, 0.060f, 0.048f, 0.022f), sides = 8, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
                gear.addBox(Vec3(footX, 0.018f, footZ) + footDir * 0.07f, Vec3(0.064f, 0.018f, 0.145f), yawRad = yaw)
            }
            return
        }
        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            val hipX = sF * 0.115f
            val footX = sF * 0.165f
            val footZ = if (side < 0) -0.04f else 0.05f
            surcoat.addTube(
                points = listOf(
                    Vec3(hipX, 1.00f, 0.0f),
                    Vec3((hipX + footX) * 0.5f, 0.72f, footZ * 0.5f),
                    Vec3(footX, 0.48f, footZ),
                ),
                radii = listOf(0.105f, 0.088f, 0.072f),
                sides = 10,
            )
            val bootPts = listOf(
                Vec3(footX, 0.54f, footZ),
                Vec3(footX, 0.32f, footZ - 0.01f),
                Vec3(footX, 0.11f, footZ),
            )
            addAtlasTube(gear, bootPts, listOf(0.082f, 0.068f, 0.062f), sides = 10, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
            addAtlasTube(gear, listOf(Vec3(footX, 0.54f, footZ), Vec3(footX, 0.48f, footZ)), listOf(0.090f, 0.088f), sides = 10, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
            gold.addBox(Vec3(footX + sF * 0.055f, 0.49f, footZ + 0.068f), Vec3(0.022f, 0.024f, 0.012f), yawRad = sF * 0.4f)
            val yaw = sF * 0.14f
            val footDir = Vec3(sin(yaw), 0f, cos(yaw))
            val footPts = listOf(
                Vec3(footX, 0.075f, footZ) - footDir * 0.04f,
                Vec3(footX, 0.068f, footZ) + footDir * 0.06f,
                Vec3(footX, 0.046f, footZ) + footDir * 0.16f,
                Vec3(footX, 0.032f, footZ) + footDir * 0.21f,
            )
            addAtlasTube(gear, footPts, listOf(0.062f, 0.060f, 0.048f, 0.022f), sides = 8, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
            gear.addBox(Vec3(footX, 0.018f, footZ) + footDir * 0.07f, Vec3(0.064f, 0.018f, 0.145f), yawRad = yaw)
        }
    }

    private fun buildTorsoAndSurcoat(
        chainmail: MeshBuilder,
        surcoat: MeshBuilder,
        gear: MeshBuilder,
        silver: MeshBuilder,
        gold: MeshBuilder,
        yShift: Float,
        seated: Boolean,
    ) {
        val mailRows = 14
        val mailCols = 22
        chainmail.addGrid(cols = mailCols + 1, rows = mailRows + 1, flipWinding = true) { c, r ->
            val v = r.toFloat() / mailRows
            val ang = (c.toFloat() / mailCols) * (PI.toFloat() * 2f)
            val y = if (seated) (0.28f + v * (1.58f + yShift - 0.28f)) else (0.46f + v * 1.12f)
            val (rx, rz) = torsoProfile(v)
            val x = sin(ang) * (rx * 0.96f)
            val lapZ = if (seated && v < 0.45f && cos(ang) > 0f) (0.45f - v) * 0.28f * cos(ang) else 0f
            val z = cos(ang) * (rz * 0.95f) - 0.01f + lapZ
            chainmail.addVertex(Vec3(x, y, z), Vec3(sin(ang), 0.05f, cos(ang)).normalized(), c.toFloat() / mailCols * 2f, v * 2.4f)
        }

        val torsoRows = 12
        val torsoCols = 24
        surcoat.addGrid(cols = torsoCols + 1, rows = torsoRows + 1, flipWinding = true) { c, r ->
            val v = r.toFloat() / torsoRows
            val uFrac = c.toFloat() / torsoCols
            val ang = (uFrac - 0.5f) * (PI.toFloat() * 2f)
            val y = 1.02f + yShift + v * 0.61f
            val (rx, rz) = torsoProfile(0.50f + v * 0.50f)
            val x = sin(ang) * (rx * 1.04f)
            val z = cos(ang) * (rz * 1.06f)
            val texU = (0.5f + sin(ang) * 0.36f).coerceIn(0.02f, 0.98f)
            val texV = (0.64f - v * 0.56f).coerceIn(0.02f, 0.98f)
            surcoat.addVertex(Vec3(x, y, z), Vec3(sin(ang), 0.08f, cos(ang)).normalized(), texU, texV)
        }

        val skirtRows = 10
        val skirtCols = 22
        surcoat.addGrid(cols = skirtCols + 1, rows = skirtRows + 1, flipWinding = true) { c, r ->
            val v = r.toFloat() / skirtRows
            val frac = c.toFloat() / skirtCols
            val splitHalf = (1f - v) * 0.28f
            val ang = splitHalf + frac * (PI.toFloat() * 2f - splitHalf * 2f)
            val y = if (seated) (0.26f + v * (1.04f + yShift - 0.26f)) else (0.52f + v * 0.52f)
            val flare = 1.0f + (1f - v) * 0.30f
            val x = sin(ang) * 0.205f * flare
            val lapForward = if (seated && cos(ang) > 0f) (1f - v) * 0.18f * cos(ang) else 0f
            val z = cos(ang) * 0.145f * flare + lapForward
            surcoat.addVertex(Vec3(x, y, z), Vec3(sin(ang), -0.05f, cos(ang)).normalized(), frac, 0.98f - v * 0.32f)
        }

        val beltPts = ArrayList<Vec3>(21)
        val beltR = ArrayList<Float>(21)
        for (i in 0..20) {
            val a = (i / 20f) * PI.toFloat() * 2f
            beltPts.add(Vec3(sin(a) * 0.21f, 1.03f + yShift, cos(a) * 0.155f))
            beltR.add(0.030f)
        }
        addAtlasTube(gear, beltPts, beltR, sides = 8, uMin = 0.08f, uMax = 0.42f, vMin = 0.08f, vMax = 0.42f, capEnds = false)
        gold.addBox(Vec3(0f, 1.03f + yShift, 0.168f), Vec3(0.042f, 0.036f, 0.016f))
        silver.addBox(Vec3(0f, 1.03f + yShift, 0.175f), Vec3(0.024f, 0.022f, 0.014f))
        val strapPts = if (seated) {
            listOf(Vec3(0.01f, 1.00f + yShift, 0.165f), Vec3(0.02f, 0.90f + yShift, 0.230f), Vec3(0.025f, 0.80f + yShift, 0.295f))
        } else {
            listOf(Vec3(0.01f, 1.00f, 0.165f), Vec3(0.02f, 0.85f, 0.190f), Vec3(0.025f, 0.70f, 0.205f))
        }
        addAtlasTube(gear, strapPts, listOf(0.026f, 0.024f, 0.016f), sides = 6, uMin = 0.08f, uMax = 0.42f, vMin = 0.08f, vMax = 0.42f)
        silver.addBox(strapPts.last(), Vec3(0.020f, 0.024f, 0.012f))
    }

    private fun torsoProfile(v: Float): Pair<Float, Float> {
        return if (v < 0.5f) {
            val t = v / 0.5f
            (0.24f - t * 0.055f) to (0.17f - t * 0.035f)
        } else {
            val t = (v - 0.5f) / 0.5f
            val chest = sin(t * PI.toFloat() * 0.72f).coerceAtLeast(0f)
            val rx = 0.185f + t * 0.055f + chest * 0.025f
            val rz = 0.135f + chest * 0.030f - (if (t > 0.85f) (t - 0.85f) * 0.18f else 0f)
            rx to rz
        }
    }

    private fun buildArmsAndHands(
        chainmail: MeshBuilder,
        silver: MeshBuilder,
        skinHair: MeshBuilder,
        pose: HeroPose,
    ) {
        if (pose == HeroPose.SEATED_TILLER) {
            val arms = listOf(
                listOf(1f, Vec3(0.245f, 0.98f, -0.01f), Vec3(0.345f, 0.78f, 0.22f), Vec3(0.405f, 0.842f, 0.420f), Vec3(0.427f, 0.858f, 0.488f)),
                listOf(-1f, Vec3(-0.245f, 0.98f, -0.01f), Vec3(-0.220f, 0.78f, 0.24f), Vec3(-0.070f, 0.858f, 0.470f), Vec3(-0.010f, 0.879f, 0.542f)),
            )
            for (a in arms) {
                val sF = a[0] as Float
                val shoulder = a[1] as Vec3
                val elbow = a[2] as Vec3
                val wrist = a[3] as Vec3
                val grip = a[4] as Vec3
                chainmail.addTube(listOf(shoulder, elbow, wrist + Vec3(0f, -0.01f, -0.07f)), listOf(0.072f, 0.062f, 0.052f), sides = 8)
                silver.addTube(listOf(elbow + Vec3(0f, 0.01f, 0.05f), wrist), listOf(0.058f, 0.044f), sides = 8)
                addAtlasTube(skinHair, listOf(wrist, grip + Vec3(0f, -0.004f, -0.010f)), listOf(0.036f, 0.038f), sides = 6, uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f)
                addAtlasTube(
                    skinHair,
                    listOf(grip + Vec3(0f, 0.022f, -0.016f), grip + Vec3(0f, 0.028f, 0.022f), grip + Vec3(0f, -0.020f, 0.026f), grip + Vec3(0f, -0.026f, -0.008f)),
                    listOf(0.022f, 0.026f, 0.024f, 0.016f),
                    sides = 6,
                    uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f,
                )
                addAtlasTube(skinHair, listOf(wrist + Vec3(-sF * 0.014f, 0.016f, 0.02f), grip + Vec3(-sF * 0.028f, 0.030f, -0.004f)), listOf(0.015f, 0.011f), sides = 5, uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f)
            }
            return
        }
        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            val shoulder = Vec3(sF * 0.245f, 1.52f, -0.01f)
            val elbow = Vec3(sF * 0.285f, 1.26f, 0.22f)
            val wrist = Vec3(sF * 0.252f, 1.318f, 0.465f)
            val grip = Vec3(sF * 0.243f, 1.333f, 0.540f)
            chainmail.addTube(listOf(shoulder, elbow, wrist + Vec3(0f, -0.01f, -0.08f)), listOf(0.072f, 0.062f, 0.052f), sides = 8)
            silver.addTube(listOf(elbow + Vec3(0f, 0.01f, 0.06f), wrist), listOf(0.058f, 0.045f), sides = 8)
            addAtlasTube(skinHair, listOf(wrist, grip + Vec3(0f, -0.004f, -0.010f)), listOf(0.036f, 0.038f), sides = 6, uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f)
            addAtlasTube(
                skinHair,
                listOf(grip + Vec3(sF * 0.010f, 0.020f, -0.018f), grip + Vec3(0f, 0.026f, 0.022f), grip + Vec3(-sF * 0.014f, -0.020f, 0.026f), grip + Vec3(-sF * 0.022f, -0.028f, -0.008f)),
                listOf(0.022f, 0.026f, 0.024f, 0.016f),
                sides = 6,
                uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f,
            )
            addAtlasTube(skinHair, listOf(wrist + Vec3(-sF * 0.016f, 0.015f, 0.02f), grip + Vec3(-sF * 0.034f, 0.032f, -0.005f)), listOf(0.015f, 0.011f), sides = 5, uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f)
        }
    }

    private fun buildHeadFaceAndHair(
        skinHair: MeshBuilder,
        hair: MeshBuilder,
        silver: MeshBuilder,
        silmaril: MeshBuilder,
        yShift: Float,
    ) {
        addAtlasTube(
            skinHair,
            listOf(Vec3(0f, 1.56f + yShift, -0.01f), Vec3(0f, 1.72f + yShift, 0.0f), Vec3(0f, 1.80f + yShift, 0.01f)),
            listOf(0.076f, 0.064f, 0.062f),
            sides = 10,
            uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.40f,
        )
        val hRows = 14
        val hCols = 18
        skinHair.addGrid(cols = hCols + 1, rows = hRows + 1, flipWinding = true) { c, r ->
            val phi = (r.toFloat() / hRows) * PI.toFloat()
            val theta = (c.toFloat() / hCols) * PI.toFloat() * 2f - PI.toFloat()
            val sinP = sin(phi)
            val cosP = cos(phi)
            val sinT = sin(theta)
            val cosT = cos(theta)
            var rx = 0.092f * sinP
            val ry = 0.162f * cosP
            var rz = 0.112f * sinP
            if (phi > PI.toFloat() * 0.58f) {
                val jawT = (phi - PI.toFloat() * 0.58f) / (PI.toFloat() * 0.42f)
                rx *= (1f - 0.36f * jawT)
                if (cosT > 0f) rz *= (1f - 0.18f * jawT)
            }
            if (cosT > 0.3f && phi in 0.9f..1.9f) rz += 0.012f * (cosT - 0.3f)
            val isLips = cosT > 0.88f && phi in 2.15f..2.38f && abs(sinT) < 0.30f
            skinHair.addVertex(
                Vec3(rx * sinT, 1.92f + yShift + ry, rz * cosT + 0.01f),
                Vec3(sinP * sinT, cosP, sinP * cosT).normalized(),
                if (isLips) 0.36f else 0.74f,
                if (isLips) 0.12f else 0.24f,
            )
        }
        addAtlasTube(
            skinHair,
            listOf(Vec3(0f, 1.94f + yShift, 0.112f), Vec3(0f, 1.88f + yShift, 0.132f), Vec3(0f, 1.862f + yShift, 0.128f)),
            listOf(0.014f, 0.016f, 0.012f),
            sides = 6,
            uMin = 0.65f, uMax = 0.85f, vMin = 0.15f, vMax = 0.35f,
        )
        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            addAtlasTube(
                skinHair,
                listOf(Vec3(sF * 0.088f, 1.89f + yShift, 0.00f), Vec3(sF * 0.114f, 1.925f + yShift, -0.025f)),
                listOf(0.018f, 0.006f),
                sides = 5,
                uMin = 0.65f, uMax = 0.85f, vMin = 0.15f, vMax = 0.35f,
            )
            val eyeCenter = Vec3(sF * 0.036f, 1.925f + yShift, 0.106f)
            skinHair.addGrid(cols = 9, rows = 6, flipWinding = true) { c, r ->
                val p = (r.toFloat() / 5f) * PI.toFloat()
                val t = (c.toFloat() / 8f) * PI.toFloat() * 2f - PI.toFloat()
                val nx = sin(p) * sin(t)
                val ny = cos(p)
                val nz = sin(p) * cos(t)
                skinHair.addVertex(
                    eyeCenter + Vec3(nx * 0.013f, ny * 0.010f, nz * 0.012f),
                    Vec3(nx, ny, nz).normalized(),
                    (0.12f + nx * 0.09f).coerceIn(0.01f, 0.23f),
                    (0.11f - ny * 0.09f).coerceIn(0.01f, 0.21f),
                )
            }
        }

        val capRows = 10
        val capCols = 20
        hair.addGrid(cols = capCols + 1, rows = capRows + 1, flipWinding = true) { c, r ->
            val v = r.toFloat() / capRows
            val theta = (c.toFloat() / capCols) * PI.toFloat() * 2f - PI.toFloat()
            val sinT = sin(theta)
            val cosT = cos(theta)
            val phiMax = when {
                cosT > 0.25f -> PI.toFloat() * (0.42f - (cosT - 0.25f) * 0.11f)
                cosT > -0.25f -> PI.toFloat() * (0.42f + (0.25f - cosT) * 0.34f)
                else -> PI.toFloat() * 0.62f
            }
            val phi = v * phiMax
            val sinP = sin(phi)
            val cosP = cos(phi)
            val partGroove = if (cosT > -0.2f) exp(-sinT * sinT * 26f) * 0.008f * sinP else 0f
            val waveVol = 0.004f * sin(theta * 11f) * sinP
            val rx = (0.097f + waveVol - partGroove * 0.5f) * sinP
            val ry = (0.168f - partGroove * 0.6f) * cosP
            val rz = (0.116f + waveVol - partGroove) * sinP
            hair.addVertex(
                p = Vec3(rx * sinT, 1.922f + yShift + ry, rz * cosT + 0.009f),
                n = Vec3(sinP * sinT, cosP, sinP * cosT).normalized(),
                u = (c.toFloat() / capCols) * 1.6f,
                v = v * 0.32f,
            )
        }

        val hairRows = 14
        val hairCols = 18
        hair.addGrid(cols = hairCols + 1, rows = hairRows + 1, flipWinding = true) { c, r ->
            val v = r.toFloat() / hairRows
            val frac = c.toFloat() / hairCols
            val ang = (0.58f + frac * 0.84f) * PI.toFloat()
            val y = 2.02f + yShift - v * 0.64f
            val spread = 0.088f + (0.173f - 0.088f) * sin(v * PI.toFloat() * 0.58f).coerceAtLeast(0f)
            val lockFold = sin(frac * PI.toFloat() * 7f) * 0.014f * v
            val aftCurve = if (v > 0.12f) ((v - 0.12f) / 0.88f).pow(1.10f) * 0.235f else 0f
            val x = sin(ang) * spread
            val z = cos(ang) * 0.118f - 0.042f - aftCurve - lockFold
            val windW = ((v - 0.12f) / 0.88f).coerceIn(0f, 1f).pow(1.25f) * 0.85f
            hair.addVertex(
                p = Vec3(x, y, z),
                n = Vec3(sin(ang) * 0.35f, 0.15f, -0.92f).normalized(),
                u = frac * 1.5f,
                v = 0.12f + v * 0.86f,
                clothWeight = windW,
            )
        }

        for (side in intArrayOf(-1, 1)) {
            val sF = side.toFloat()
            val braidPts = listOf(
                Vec3(sF * 0.088f, 1.97f + yShift, 0.044f),
                Vec3(sF * 0.112f, 1.80f + yShift, 0.108f),
                Vec3(sF * 0.130f, 1.62f + yShift, 0.172f),
                Vec3(sF * 0.136f, 1.46f + yShift, 0.196f),
            )
            addAtlasTube(
                hair,
                braidPts,
                listOf(0.020f, 0.019f, 0.016f, 0.009f),
                sides = 6,
                uMin = 0.05f, uMax = 0.95f, vMin = 0.10f, vMax = 0.95f,
                clothWeights = listOf(0f, 0.05f, 0.14f, 0.24f),
            )
        }

        val bandPts = ArrayList<Vec3>(17)
        val bandR = ArrayList<Float>(17)
        for (i in 0..16) {
            val a = (i / 16f) * PI.toFloat() * 2f
            val yWave = 1.985f + yShift - abs(cos(a)) * 0.014f
            bandPts.add(Vec3(sin(a) * 0.096f, yWave, cos(a) * 0.118f + 0.006f))
            bandR.add(if (cos(a) > 0.7f) 0.010f else 0.007f)
        }
        silver.addTube(bandPts, bandR, sides = 6, capEnds = false)
        val sPos = Vec3(HERO_SILMARIL_POS[0], HERO_SILMARIL_POS[1] + yShift, HERO_SILMARIL_POS[2])
        silver.addBox(sPos + Vec3(0f, 0f, -0.006f), Vec3(0.022f, 0.022f, 0.008f))
        val top = silmaril.addVertex(sPos + Vec3(0f, 0.028f, 0f), Vec3(0f, 1f, 0.2f).normalized(), 0.5f, 0.1f)
        val bot = silmaril.addVertex(sPos + Vec3(0f, -0.028f, 0f), Vec3(0f, -1f, 0.2f).normalized(), 0.5f, 0.9f)
        val ringPts = listOf(
            sPos + Vec3(-0.020f, 0f, 0.006f),
            sPos + Vec3(0f, 0f, 0.024f),
            sPos + Vec3(0.020f, 0f, 0.006f),
            sPos + Vec3(0f, 0f, -0.010f),
        )
        val ringIdx = ringPts.mapIndexed { idx, p ->
            silmaril.addVertex(p, (p - sPos).normalized(), idx / 4f, 0.5f)
        }
        for (i in 0 until 4) {
            val n = (i + 1) % 4
            silmaril.addTriangle(top, ringIdx[i], ringIdx[n])
            silmaril.addTriangle(bot, ringIdx[n], ringIdx[i])
        }
    }

    private fun buildFlowingCloak(
        cloak: MeshBuilder,
        emerald: MeshBuilder,
        silver: MeshBuilder,
        yShift: Float,
        seated: Boolean,
    ) {
        val broochPos = Vec3(0.165f, 1.545f + yShift, 0.145f)
        silver.addBox(broochPos + Vec3(0f, 0f, -0.006f), Vec3(0.036f, 0.044f, 0.010f), yawRad = -0.25f)
        emerald.addBox(broochPos + Vec3(0f, 0f, 0.004f), Vec3(0.024f, 0.032f, 0.010f), yawRad = -0.25f)
        val cols = 20
        val rows = 18
        cloak.addGrid(cols = cols + 1, rows = rows + 1, flipWinding = false) { c, r ->
            val u = c.toFloat() / cols
            val v = r.toFloat() / rows
            val spanX = (u - 0.45f) * 2f
            val shoulderW = 0.27f + (1f - v) * 0.02f
            val halfW = shoulderW + (0.56f - shoulderW) * v.coerceAtLeast(0f).pow(0.85f)
            val y = if (seated) ((1.60f + yShift) - v * (1.60f + yShift - 0.10f)) else (1.60f - v * 1.53f)
            val wrapForward = if (u > 0.72f && v < 0.35f) (u - 0.72f) * (1f - v / 0.35f) * 0.85f else 0f
            val foldRipple = sin(u * PI.toFloat() * 7f) * 0.032f * v
            val shoulderClear = sin((v / 0.35f).coerceAtMost(1f) * PI.toFloat()) * 0.032f
            val backSweep = if (seated) {
                -0.160f - shoulderClear - v.coerceAtLeast(0f).pow(1.1f) * 0.42f + wrapForward + foldRipple
            } else {
                -0.160f - shoulderClear - v.coerceAtLeast(0f).pow(1.22f) * 0.34f + wrapForward + foldRipple
            }
            val clothW = ((v - 0.06f) / 0.94f).coerceIn(0f, 1f).pow(1.35f)
            val outNorm = Vec3(spanX * 0.25f, 0.12f, -1.0f).normalized()
            cloak.addVertex(Vec3(spanX * halfW, y, backSweep), outNorm, u, v, clothWeight = clothW)
        }
    }

    internal fun addAtlasTube(
        builder: MeshBuilder,
        points: List<Vec3>,
        radii: List<Float>,
        sides: Int,
        uMin: Float,
        uMax: Float,
        vMin: Float,
        vMax: Float,
        capEnds: Boolean = true,
        clothWeights: List<Float>? = null,
    ) {
        if (points.size < 2) return
        val rings = ArrayList<IntArray>(points.size)
        var prevUp = Vec3(0f, 1f, 0f)
        for (i in points.indices) {
            val p = points[i]
            val tangent = when (i) {
                0 -> (points[1] - points[0]).normalized()
                points.lastIndex -> (points[i] - points[i - 1]).normalized()
                else -> (points[i + 1] - points[i - 1]).normalized()
            }
            if (abs(tangent.dot(prevUp)) > 0.96f) prevUp = Vec3(1f, 0f, 0f)
            val right = tangent.cross(prevUp).normalized()
            val up = right.cross(tangent).normalized()
            prevUp = up
            val r = radii[i]
            val cw = clothWeights?.getOrNull(i) ?: 0f
            val vFrac = i.toFloat() / points.lastIndex
            val vTex = vMin + (vMax - vMin) * vFrac
            val ring = IntArray(sides + 1)
            for (s in 0..sides) {
                val ang = (s.toFloat() / sides) * PI.toFloat() * 2f
                val n = (right * cos(ang) + up * sin(ang)).normalized()
                val uTex = uMin + (uMax - uMin) * (s.toFloat() / sides)
                ring[s] = builder.addVertex(p + n * r, n, uTex, vTex, cw)
            }
            rings.add(ring)
        }
        for (i in 0 until rings.size - 1) {
            for (s in 0 until sides) {
                builder.addQuad(rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s])
            }
        }
        if (capEnds && points.size >= 2) {
            val startT = (points[0] - points[1]).normalized()
            val cStart = builder.addVertex(points.first(), startT, (uMin + uMax) * 0.5f, vMin)
            for (s in 0 until sides) builder.addTriangle(cStart, rings[0][s + 1], rings[0][s])
            val endT = (points.last() - points[points.lastIndex - 1]).normalized()
            val cEnd = builder.addVertex(points.last(), endT, (uMin + uMax) * 0.5f, vMax)
            val lastRing = rings.last()
            for (s in 0 until sides) builder.addTriangle(cEnd, lastRing[s], lastRing[s + 1])
        }
    }
}
