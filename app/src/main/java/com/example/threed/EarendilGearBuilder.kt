package com.example.threed

import kotlin.math.PI
import kotlin.math.sin

internal object EarendilGearBuilder {
    fun buildSwordAndChalcedonyScabbard(
        gear: MeshBuilder,
        silver: MeshBuilder,
        yShift: Float = 0f,
        seated: Boolean = false,
    ) {
        val scabbardTop = Vec3(0.24f, 1.00f + yShift, 0.08f)
        val scabbardMid = if (seated) {
            Vec3(0.32f, 0.36f, -0.18f)
        } else {
            Vec3(0.32f, 0.66f, -0.08f)
        }
        val scabbardTip = if (seated) {
            Vec3(0.38f, 0.24f, -0.44f)
        } else {
            Vec3(0.38f, 0.30f, -0.24f)
        }
        EarendilCharacterBuilder.addAtlasTube(
            gear,
            points = listOf(scabbardTop, scabbardMid, scabbardTip),
            radii = listOf(0.032f, 0.028f, 0.016f),
            sides = 8,
            uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.44f,
        )
        silver.addTube(listOf(scabbardTop, scabbardTop + (scabbardMid - scabbardTop) * 0.14f), listOf(0.036f, 0.034f), sides = 8)
        silver.addTube(listOf(scabbardTip - (scabbardTip - scabbardMid) * 0.22f, scabbardTip), listOf(0.025f, 0.010f), sides = 8)
        val axis = (scabbardTop - scabbardTip).normalized()
        val guardPos = scabbardTop + axis * 0.03f
        val gripEnd = guardPos + axis * 0.17f
        val pommelPos = gripEnd + axis * 0.035f
        val guardSide = axis.cross(Vec3(0f, 1f, 0f)).normalized()
        silver.addTube(listOf(guardPos - guardSide * 0.105f, guardPos, guardPos + guardSide * 0.105f), listOf(0.012f, 0.020f, 0.012f), sides = 8)
        EarendilCharacterBuilder.addAtlasTube(gear, listOf(guardPos, gripEnd), listOf(0.018f, 0.016f), sides = 8, uMin = 0.56f, uMax = 0.94f, vMin = 0.06f, vMax = 0.44f)
        silver.addTube(listOf(gripEnd, pommelPos), listOf(0.026f, 0.020f), sides = 8)
    }

    fun buildDragonHornBowAndQuiver(
        gear: MeshBuilder,
        silver: MeshBuilder,
        fletching: MeshBuilder,
        yShift: Float = 0f,
    ) {
        val bowPts = ArrayList<Vec3>(15)
        val bowR = ArrayList<Float>(15)
        for (i in 0..14) {
            val s = (i / 14f) * 2f - 1f
            val x = s * 0.40f + 0.06f
            val y = (1.56f + s * 0.66f + yShift).coerceAtLeast(0.14f)
            val recurveZ = -0.255f - 0.10f * sin(s * PI.toFloat() * 0.5f).let { it * it } + 0.05f * (1f - s * s)
            bowPts.add(Vec3(x, y, recurveZ))
            bowR.add(0.024f * (1f - 0.58f * s * s) + 0.007f)
        }
        EarendilCharacterBuilder.addAtlasTube(gear, bowPts, bowR, sides = 8, uMin = 0.04f, uMax = 0.22f, vMin = 0.56f, vMax = 0.94f)
        silver.addTube(listOf(bowPts[6], bowPts[8]), listOf(0.027f, 0.027f), sides = 8)
        silver.addTube(listOf(bowPts.first(), bowPts.last()), listOf(0.004f, 0.004f), sides = 5, capEnds = false)

        val qBase = Vec3(-0.08f, 1.18f + yShift, -0.245f)
        val qTop = Vec3(-0.24f, 1.66f + yShift, -0.225f)
        EarendilCharacterBuilder.addAtlasTube(gear, listOf(qBase, qTop), listOf(0.046f, 0.060f), sides = 10, uMin = 0.06f, uMax = 0.44f, vMin = 0.06f, vMax = 0.44f)
        silver.addTube(listOf(qTop - (qTop - qBase) * 0.12f, qTop), listOf(0.063f, 0.064f), sides = 10)
        val arrowOffsets = listOf(
            Vec3(-0.020f, 0f, -0.015f),
            Vec3(0.018f, 0f, -0.010f),
            Vec3(-0.005f, 0f, 0.020f),
            Vec3(0.026f, 0f, 0.016f),
            Vec3(-0.025f, 0f, 0.012f),
        )
        val qAxis = (qTop - qBase).normalized()
        for (off in arrowOffsets) {
            val aStart = qTop - qAxis * 0.04f + off
            val aEnd = qTop + qAxis * 0.26f + off * 1.4f
            EarendilCharacterBuilder.addAtlasTube(gear, listOf(aStart, aEnd), listOf(0.006f, 0.006f), sides = 5, uMin = 0.28f, uMax = 0.46f, vMin = 0.56f, vMax = 0.94f)
            val fStart = aEnd - qAxis * 0.11f
            val sideV = qAxis.cross(Vec3(0f, 0f, 1f)).normalized()
            for (fin in intArrayOf(-1, 1)) {
                val p0 = fletching.addVertex(fStart, Vec3(0f, 0f, 1f), 0.1f, 0.1f)
                val p1 = fletching.addVertex(aEnd, Vec3(0f, 0f, 1f), 0.1f, 0.9f)
                val p2 = fletching.addVertex(aEnd - qAxis * 0.01f + sideV * (fin * 0.026f), Vec3(0f, 0f, 1f), 0.9f, 0.9f)
                val p3 = fletching.addVertex(fStart + qAxis * 0.02f + sideV * (fin * 0.022f), Vec3(0f, 0f, 1f), 0.9f, 0.1f)
                fletching.addQuad(p0, p1, p2, p3)
                fletching.addQuad(p0, p3, p2, p1)
            }
        }
    }
}
