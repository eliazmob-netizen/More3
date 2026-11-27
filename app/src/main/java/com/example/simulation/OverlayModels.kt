package com.example.simulation

import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

object V3 {
    fun add(a: DoubleArray, b: DoubleArray): DoubleArray =
        doubleArrayOf(a[0] + b[0], a[1] + b[1], a[2] + b[2])

    fun sub(a: DoubleArray, b: DoubleArray): DoubleArray =
        doubleArrayOf(a[0] - b[0], a[1] - b[1], a[2] - b[2])

    fun mul(a: DoubleArray, k: Double): DoubleArray =
        doubleArrayOf(a[0] * k, a[1] * k, a[2] * k)

    fun dot(a: DoubleArray, b: DoubleArray): Double =
        a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

    fun cross(a: DoubleArray, b: DoubleArray): DoubleArray = doubleArrayOf(
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )

    fun norm(a: DoubleArray): DoubleArray {
        val m = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).let { if (it > 0.0) it else 1.0 }
        return doubleArrayOf(a[0] / m, a[1] / m, a[2] / m)
    }

    fun lerp(a: DoubleArray, b: DoubleArray, t: Double): DoubleArray =
        doubleArrayOf(
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
        )
}

fun wrapRad(angle: Double): Double {
    var a = angle
    while (a > PI) a -= 2.0 * PI
    while (a < -PI) a += 2.0 * PI
    return a
}

fun sampleSwellHeight(x: Double, z: Double, timeSec: Double, wind: Double, wdirRad: Double): Double {
    var h = 0.0
    val s = 0.04 + 0.24 * wind
    val speedScale = 0.45 + 0.55 * wind
    for (i in 0 until 4) {
        val k = 0.2 * 1.5.pow(i)
        val ang = wdirRad + sin(i * 5.31) * 0.85
        val dx = cos(ang)
        val dz = sin(ang)
        val a = (s * 0.88.pow(i) / k) * 1.1
        val th = k * (dx * x + dz * z) + sqrt(9.8 * k) * timeSec * speedScale + i * 1.7
        val e = exp(sin(th) - 1.0)
        h += a * (e - 0.4658)
    }
    return h
}

enum class GullMode { FLAP, GLIDE, SOAR }

class GullState(
    var x: Double,
    var y: Double,
    var z: Double,
    var psi: Double,
    var th: Double,
    var ph: Double,
    var v: Double,
    var fl: Double,
    var a: Double,
    var mode: GullMode,
    var mt: Double,
    var tx: Double,
    var ty: Double,
    var tz: Double,
    var sc: Double,
    var turn: Double,
    var circ: Double,
) {
    fun rotWorld(d: Double) {
        val c = cos(d)
        val s = sin(d)
        val nx = x * c - z * s
        val nz = x * s + z * c
        x = nx
        z = nz
        val ntx = tx * c - tz * s
        val ntz = tx * s + tz * c
        tx = ntx
        tz = ntz
        psi = wrapRad(psi - d)
    }

    fun step(dt: Double) {
        mt -= dt
        if (mt <= 0.0) {
            if (mode == GullMode.FLAP) {
                mode = if (Random.nextDouble() < 0.62) GullMode.GLIDE else GullMode.SOAR
                mt = 3.5 + Random.nextDouble() * 4.5
                circ = if (Random.nextDouble() < 0.5) 1.0 else -1.0
            } else {
                mode = GullMode.FLAP
                mt = 2.2 + Random.nextDouble() * 2.8
            }
        }
        val dx = tx - x
        val dz = tz - z
        if (hypot(dx, dz) < 14.0 || z < 15.0) pickTarget()
        var da = wrapRad(atan2(dx, dz) - psi)
        if (mode == GullMode.SOAR) {
            da = 0.28 * circ
        }
        val targetTurn = max(-0.46, min(0.46, da * 0.72))
        turn += (targetTurn - turn) * min(1.0, dt * 1.15)
        psi = wrapRad(psi + turn * dt)

        val downstrokeSurge = if (mode == GullMode.FLAP) 0.4 * a * max(0.0, -sin(fl)) else 0.0
        val vt = when (mode) {
            GullMode.FLAP -> 8.6 + downstrokeSurge
            GullMode.GLIDE -> 7.8
            GullMode.SOAR -> 6.8
        }
        v += (vt - v) * min(1.0, dt * 0.75)

        val climbBias = when (mode) {
            GullMode.SOAR -> 0.22
            GullMode.FLAP -> 0.24
            GullMode.GLIDE -> -0.32
        }
        val climb = max(-2.2, min(2.2, (ty - y) * 0.09)) + climbBias
        val targetTh = max(-0.24, min(0.24, climb / max(1.0, v)))
        th += (targetTh - th) * min(1.0, dt * 1.05)

        val cosTh = cos(th)
        x += sin(psi) * v * dt * cosTh
        z += cos(psi) * v * dt * cosTh
        y = max(-3.2, y + sin(th) * v * dt)

        val targetRoll = max(-0.68, min(0.68, turn * 1.38))
        ph += (targetRoll - ph) * min(1.0, dt * 1.85)

        val targetA = if (mode == GullMode.FLAP) 1.0 else 0.0
        a += (targetA - a) * min(1.0, dt * 1.85)

        val baseFreq = 1.92 + 0.22 * sin(sc * 9.0) + 0.14 * max(0.0, th)
        if (a > 0.03) {
            val activeFreq = baseFreq * (0.35 + 0.65 * a)
            fl += activeFreq * 6.2831853 * dt
        } else {
            fl += wrapRad(0.2 - wrapRad(fl)) * min(1.0, dt * 1.5)
        }
    }

    fun pickTarget() {
        val zt = 24.0 + Random.nextDouble() * 64.0
        tz = zt
        tx = (Random.nextDouble() * 2.0 - 1.0) * zt * 0.78
        ty = -1.2 + Random.nextDouble() * (0.24 * zt + 2.2)
    }

    companion object {
        fun spawn(): GullState {
            val z = 24.0 + Random.nextDouble() * 52.0
            return GullState(
                x = (Random.nextDouble() * 2.0 - 1.0) * z * 0.7,
                y = -1.2 + Random.nextDouble() * (0.24 * z + 2.0),
                z = z,
                psi = Random.nextDouble() * 6.28,
                th = 0.0,
                ph = 0.0,
                v = 7.8,
                fl = Random.nextDouble() * 6.28,
                a = 1.0,
                mode = if (Random.nextDouble() < 0.55) GullMode.FLAP else GullMode.GLIDE,
                mt = 1.5 + Random.nextDouble() * 3.5,
                tx = 0.0,
                ty = 0.0,
                tz = 0.0,
                sc = 0.88 + Random.nextDouble() * 0.28,
                turn = 0.0,
                circ = if (Random.nextDouble() < 0.5) 1.0 else -1.0,
            ).apply { pickTarget() }
        }
    }
}

class WakePoint(var x: Double, var z: Double, var age: Double)

class OarSplash(var x: Double, var z: Double, var age: Double)

class ShipState(
    var x: Double,
    var z: Double,
    var psi: Double,
    var shipId: ShipId = ShipId.VINGILOT_LARGE,
    var v: Double = 3.6,
    var fast: Boolean = false,
    var t: Double = 0.0,
    var bob: Double = 0.0,
    var pitch: Double = 0.0,
    var heel: Double = 0.0,
    var oarDeploy: Double = 0.0,
    var oarPhase: Double = 0.0,
    var curve: Double = 0.015,
    val wake: MutableList<WakePoint> = mutableListOf(),
    val splashes: MutableList<OarSplash> = mutableListOf(),
    var wakeT: Double = 0.0,
    var splashCooldown: Double = 0.0,
) {
    fun rotWorld(d: Double) {
        val c = cos(d)
        val s = sin(d)
        val nx = x * c - z * s
        val nz = x * s + z * c
        x = nx
        z = nz
        psi = wrapRad(psi - d)
        for (w in wake) {
            val wx = w.x * c - w.z * s
            val wz = w.x * s + w.z * c
            w.x = wx
            w.z = wz
        }
        for (sp in splashes) {
            val sx = sp.x * c - sp.z * s
            val sz = sp.x * s + sp.z * c
            sp.x = sx
            sp.z = sz
        }
    }

    fun step(
        dt: Double,
        nowSec: Double = t,
        wind: Double = 0.25,
        windDir: Double = 48.0,
        camEff: Double = 259.0,
    ) {
        t += dt

        // Nautical rule: under light wind or calm (< 18%), deploy oars & row; under steady wind, unship & stow inboard.
        val calmWind = wind < 0.18
        val targetDeploy = if (calmWind) 1.0 else 0.0
        oarDeploy += (targetDeploy - oarDeploy) * min(1.0, dt * 1.35)

        if (oarDeploy > 0.04) {
            val strokeSpeed = (if (fast) 4.2 else 2.25) * (0.65 + 0.35 * oarDeploy)
            val prevSin = sin(oarPhase)
            oarPhase = (oarPhase + strokeSpeed * dt) % (2.0 * PI)
            val curSin = sin(oarPhase)
            if (splashCooldown > 0.0) splashCooldown -= dt
            if (calmWind && oarDeploy > 0.72 && prevSin <= 0.72 && curSin > 0.72 && splashCooldown <= 0.0) {
                splashCooldown = 0.65
                val sinP = sin(psi)
                val cosP = cos(psi)
                val pairCount = if (shipId == ShipId.VINGILOT_LARGE) 3 else 1
                for (pIdx in 0 until pairCount) {
                    val along = if (pairCount == 1) 0.5 else (-3.0 + pIdx * 3.0)
                    val lat = if (shipId == ShipId.VINGILOT_LARGE) 5.2 else 4.2
                    for (side in intArrayOf(-1, 1)) {
                        splashes.add(
                            OarSplash(
                                x = x + sinP * along + cosP * (side * lat),
                                z = z + cosP * along - sinP * (side * lat),
                                age = 0.0,
                            ),
                        )
                    }
                }
                while (splashes.size > 28) splashes.removeAt(0)
            }
        }

        val sailSpeed = if (fast) 12.5 else 3.6
        val rowSpeed = if (fast) 9.5 else 2.45
        val windBlend = AtmosphereMath.clamp((wind - 0.08) / 0.14, 0.0, 1.0)
        val speed = sailSpeed * windBlend + rowSpeed * (1.0 - windBlend) * (0.4 + 0.6 * oarDeploy)

        val wander = sin(nowSec * 0.14) * 0.016
        psi = wrapRad(psi + (curve + wander) * dt)

        val wdirRad = (90.0 - (windDir - camEff)) * PI / 180.0
        val sinP = sin(psi)
        val cosP = cos(psi)

        val hCenter = sampleSwellHeight(x, z, nowSec, wind, wdirRad)
        val hBow = sampleSwellHeight(x + sinP * 7.5, z + cosP * 7.5, nowSec, wind, wdirRad)
        val hStern = sampleSwellHeight(x - sinP * 7.5, z - cosP * 7.5, nowSec, wind, wdirRad)
        val hPort = sampleSwellHeight(x - cosP * 2.6, z + sinP * 2.6, nowSec, wind, wdirRad)
        val hStbd = sampleSwellHeight(x + cosP * 2.6, z - sinP * 2.6, nowSec, wind, wdirRad)

        val targetBob = hCenter * 0.90
        val targetPitch = AtmosphereMath.clamp(atan2(hBow - hStern, 15.0) * 1.2, -0.20, 0.20)
        val waveRoll = AtmosphereMath.clamp(atan2(hPort - hStbd, 5.2) * 0.9, -0.18, 0.18)
        val targetHeel = (0.04 + wind * 0.11) * windBlend + waveRoll

        val smooth = min(1.0, dt * 4.5)
        bob += (targetBob - bob) * smooth
        pitch += (targetPitch - pitch) * smooth
        heel += (targetHeel - heel) * smooth

        x += sinP * speed * dt
        z += cosP * speed * dt

        wakeT += dt
        if (wakeT > (if (fast) 0.08 else 0.16)) {
            wakeT = 0.0
            val sternOff = if (shipId == ShipId.VINGILOT_LARGE) 7.8 else 5.4
            wake.add(WakePoint(x - sinP * sternOff, z - cosP * sternOff, 0.0))
            if (wake.size > 44) wake.removeAt(0)
        }
        for (w in wake) w.age += dt
        val spIt = splashes.iterator()
        while (spIt.hasNext()) {
            val sp = spIt.next()
            sp.age += dt
            if (sp.age > 2.4) spIt.remove()
        }
    }

    companion object {
        fun spawn(near: Boolean, fast: Boolean, shipId: ShipId = ShipId.VINGILOT_LARGE, wind: Double = 0.22): ShipState {
            val dir = if (near) 1.0 else if (Random.nextDouble() < 0.5) -1.0 else 1.0
            val x0 = if (near) -14.0 else -dir * (180.0 + Random.nextDouble() * 80.0)
            val z0 = if (near) 86.0 else 220.0 + Random.nextDouble() * 100.0
            val xt = if (near) 44.0 else dir * (40.0 + Random.nextDouble() * 65.0)
            val zt = if (near) 58.0 else 74.0 + Random.nextDouble() * 55.0
            return ShipState(
                x = x0,
                z = z0,
                psi = atan2(xt - x0, zt - z0),
                shipId = shipId,
                fast = fast,
                oarDeploy = if (wind < 0.18) 1.0 else 0.0,
                curve = if (near) -0.014 else dir * 0.015,
            )
        }
    }
}
