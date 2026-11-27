package com.example.simulation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.RadialGradient
import android.graphics.Shader
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.tan

class OverlayCanvasRenderer {
    private var bitmap: Bitmap? = null
    private var canvas: Canvas? = null

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
    }
    private val roundStrokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val path = Path()

    data class ViewTransform(
        val tx: Double,
        val ty: Double,
        val pit: Double,
        val rl: Double,
    )

    private class Basis(val f: DoubleArray, val r: DoubleArray, val u: DoubleArray)

    private fun basis(psi: Double, th: Double, ph: Double): Basis {
        val f = doubleArrayOf(sin(psi) * cos(th), sin(th), cos(psi) * cos(th))
        val r0 = doubleArrayOf(cos(psi), 0.0, -sin(psi))
        val u0 = V3.cross(f, r0)
        val r = V3.add(V3.mul(r0, cos(ph)), V3.mul(u0, -sin(ph)))
        val u = V3.add(V3.mul(u0, cos(ph)), V3.mul(r0, sin(ph)))
        return Basis(f, r, u)
    }

    private fun argb(c: DoubleArray, alpha: Double = 1.0): Int {
        val a = (AtmosphereMath.clamp(alpha, 0.0, 1.0) * 255.0).toInt().coerceIn(0, 255)
        val r = (AtmosphereMath.clamp(c[0], 0.0, 1.0) * 255.0).toInt().coerceIn(0, 255)
        val g = (AtmosphereMath.clamp(c[1], 0.0, 1.0) * 255.0).toInt().coerceIn(0, 255)
        val b = (AtmosphereMath.clamp(c[2], 0.0, 1.0) * 255.0).toInt().coerceIn(0, 255)
        return Color.argb(a, r, g, b)
    }

    fun ensureSize(width: Int, height: Int): Bitmap {
        val existing = bitmap
        if (existing != null && existing.width == width && existing.height == height) {
            return existing
        }
        existing?.recycle()
        val created = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bitmap = created
        canvas = Canvas(created)
        return created
    }

    fun render(
        width: Int,
        height: Int,
        view: ViewTransform,
        light: LightModel,
        ship: ShipState?,
        shipOn: Boolean,
        windDir: Double,
        wind: Double,
        camEff: Double,
        timeSec: Double,
        birds: List<GullState>,
        birdsOn: Boolean,
    ): Bitmap {
        val bmp = ensureSize(width, height)
        val g = canvas!!
        g.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR)

        val wF = width.toDouble()
        val hF = height.toDouble()
        val cRl = cos(view.rl)
        val sRl = sin(view.rl)
        val tanPit = tan(view.pit) * 1.15

        fun proj(x: Double, y: Double, z: Double): DoubleArray {
            val safeZ = max(z, 2.0)
            val u = 1.15 * x / safeZ - view.tx * 0.12
            val v = 1.15 * y / safeZ + 0.10 - view.ty * 0.12 - tanPit
            return doubleArrayOf(
                wF * 0.5 + (u * cRl + v * sRl) * hF,
                hF * 0.5 - (-u * sRl + v * cRl) * hF,
                1.15 / safeZ * hF,
            )
        }

        if (ship != null && shipOn && ship.z > 14.0) {
            drawShip(g, ::proj, ship, light, windDir, wind, camEff, timeSec)
        }

        if (birdsOn) {
            val sorted = birds.filter { it.z > 9.0 }.sortedByDescending { it.z }
            for (b in sorted) {
                drawGull(g, ::proj, b, light)
            }
        }
        return bmp
    }

    private data class WingGeom(
        val pts: List<DoubleArray>,
        val n: DoubleArray,
        val depth: Double,
    )

    private fun drawGull(
        g: Canvas,
        proj: (Double, Double, Double) -> DoubleArray,
        b: GullState,
        l: LightModel,
    ) {
        if (l.dayF < 0.02) return

        val bBasis = basis(b.psi, b.th, b.ph)
        val sc = b.sc
        val pOrigin = doubleArrayOf(b.x, b.y, b.z)
        val amp = b.a
        val s = sin(b.fl)
        val hz = min(0.5, b.z / 380.0)
        val sun = l.sun
        val alphaMul = AtmosphereMath.clamp(l.dayF * (1.0 - hz * 0.3), 0.0, 1.0)

        fun pt(f: Double, u: Double, r: Double): DoubleArray =
            V3.add(
                pOrigin,
                V3.add(
                    V3.add(V3.mul(bBasis.f, f * sc), V3.mul(bBasis.u, u * sc)),
                    V3.mul(bBasis.r, r * sc),
                ),
            )

        val bob = -0.035 * amp * s

        fun wing(side: Double): WingGeom {
            val al = (1.0 - amp) * 0.26 + amp * (0.14 + 0.78 * s)
            val ah = (1.0 - amp) * -0.1 + amp * (0.12 + 1.0 * sin(b.fl - 0.9))
            val sw1 = 0.28 + 0.1 * (1.0 - amp)
            val sw2 = 0.55 - 0.25 * amp * max(0.0, s)
            val lh = 0.27 * (1.0 - 0.2 * amp * max(0.0, -s))
            val d1 = doubleArrayOf(-sin(sw1) * cos(al), sin(al), side * cos(sw1) * cos(al))
            val d2 = doubleArrayOf(-sin(sw2) * cos(ah), sin(ah), side * cos(sw2) * cos(ah))
            val s0 = doubleArrayOf(0.06, 0.03 + bob, side * 0.05)
            val w0 = V3.add(s0, V3.mul(d1, 0.38))
            val t0 = V3.add(w0, V3.mul(d2, lh))
            val sb = doubleArrayOf(s0[0] - 0.25, s0[1] - 0.012 - 0.04 * amp * s, s0[2])
            val wb = doubleArrayOf(w0[0] - 0.17, w0[1] - 0.02 - 0.05 * amp * s, w0[2])
            val tb = doubleArrayOf(t0[0] - 0.055, t0[1] - 0.01, t0[2])
            val mw = V3.lerp(s0, w0, 0.5)
            mw[1] += 0.012
            val nl = V3.norm(doubleArrayOf(0.0, side * d1[2], -side * d1[1]))
            val nW = V3.add(V3.add(V3.mul(bBasis.u, nl[1]), V3.mul(bBasis.r, nl[2])), V3.mul(bBasis.f, nl[0]))
            val pts = listOf(s0, mw, w0, t0, tb, wb, sb).map { pt(it[0], it[1], it[2]) }
            val c = V3.lerp(pts[0], pts[3], 0.5)
            return WingGeom(pts, nW, c[2])
        }

        val wr = wing(1.0)
        val wl = wing(-1.0)

        fun drawWing(w: WingGeom) {
            val sp = w.pts.map { proj(it[0], it[1], it[2]) }
            val vis = V3.dot(w.n, V3.sub(doubleArrayOf(0.0, 0.0, 0.0), w.pts[2])) > 0.0
            val lam = max(0.0, V3.dot(if (vis) w.n else V3.mul(w.n, -1.0), sun))
            val base = if (vis) {
                l.shade(doubleArrayOf(0.52, 0.57, 0.63), 0.35 + 0.65 * lam)
            } else {
                l.shade(doubleArrayOf(0.95, 0.96, 0.97), 0.45 + 0.4 * lam)
            }
            val dark = l.shade(doubleArrayOf(0.05, 0.05, 0.06), 0.5)
            val a = sp[0]
            val t = sp[3]
            val baseColor = argb(l.haze(base, hz), alphaMul)
            val darkColor = argb(l.haze(dark, hz), alphaMul)
            val dx = t[0] - a[0]
            val dy = t[1] - a[1]
            if (dx * dx + dy * dy > 1e-4) {
                fillPaint.shader = LinearGradient(
                    a[0].toFloat(),
                    a[1].toFloat(),
                    t[0].toFloat(),
                    t[1].toFloat(),
                    intArrayOf(baseColor, baseColor, darkColor, darkColor),
                    floatArrayOf(0f, 0.62f, 0.74f, 1f),
                    Shader.TileMode.CLAMP,
                )
            } else {
                fillPaint.shader = null
                fillPaint.color = baseColor
            }
            path.reset()
            path.moveTo(sp[0][0].toFloat(), sp[0][1].toFloat())
            path.quadTo(sp[1][0].toFloat(), sp[1][1].toFloat(), sp[2][0].toFloat(), sp[2][1].toFloat())
            path.lineTo(sp[3][0].toFloat(), sp[3][1].toFloat())
            path.lineTo(sp[4][0].toFloat(), sp[4][1].toFloat())
            path.quadTo(sp[5][0].toFloat(), sp[5][1].toFloat(), sp[6][0].toFloat(), sp[6][1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)
            fillPaint.shader = null
        }

        fun drawBody() {
            val nose = proj(pt(0.24, 0.045 + bob, 0.0)[0], pt(0.24, 0.045 + bob, 0.0)[1], pt(0.24, 0.045 + bob, 0.0)[2])
            val hd = proj(pt(0.15, 0.052 + bob, 0.0)[0], pt(0.15, 0.052 + bob, 0.0)[1], pt(0.15, 0.052 + bob, 0.0)[2])
            val ch = proj(pt(0.05, -0.05 + bob, 0.0)[0], pt(0.05, -0.05 + bob, 0.0)[1], pt(0.05, -0.05 + bob, 0.0)[2])
            val bk = proj(pt(0.02, 0.048 + bob, 0.0)[0], pt(0.02, 0.048 + bob, 0.0)[1], pt(0.02, 0.048 + bob, 0.0)[2])
            val tl = proj(pt(-0.29, 0.015 + bob, 0.0)[0], pt(-0.29, 0.015 + bob, 0.0)[1], pt(-0.29, 0.015 + bob, 0.0)[2])
            val wB = proj(pt(-0.27, 0.02 + bob, 0.055)[0], pt(-0.27, 0.02 + bob, 0.055)[1], pt(-0.27, 0.02 + bob, 0.055)[2])
            val wB2 = proj(pt(-0.27, 0.02 + bob, -0.055)[0], pt(-0.27, 0.02 + bob, -0.055)[1], pt(-0.27, 0.02 + bob, -0.055)[2])
            val scP = nose[2]

            val lam = AtmosphereMath.clamp(0.4 + 0.6 * max(0.0, V3.dot(bBasis.u, sun)), 0.0, 1.0)
            val bodyCol = l.haze(l.shade(doubleArrayOf(0.95, 0.96, 0.98), lam), hz)
            val backCol = l.haze(l.shade(doubleArrayOf(0.56, 0.61, 0.67), lam), hz)
            val bodyArgb = argb(bodyCol, alphaMul)
            val backArgb = argb(backCol, alphaMul)
            val dx = ch[0] - bk[0]
            val dy = ch[1] - bk[1]
            if (dx * dx + dy * dy > 1e-4) {
                fillPaint.shader = LinearGradient(
                    bk[0].toFloat(),
                    bk[1].toFloat(),
                    ch[0].toFloat(),
                    ch[1].toFloat(),
                    intArrayOf(backArgb, bodyArgb, bodyArgb),
                    floatArrayOf(0f, 0.45f, 1f),
                    Shader.TileMode.CLAMP,
                )
            } else {
                fillPaint.shader = null
                fillPaint.color = bodyArgb
            }
            path.reset()
            path.moveTo(tl[0].toFloat(), tl[1].toFloat())
            path.quadTo(bk[0].toFloat(), bk[1].toFloat(), hd[0].toFloat(), hd[1].toFloat())
            path.quadTo(ch[0].toFloat(), ch[1].toFloat(), tl[0].toFloat(), tl[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)
            fillPaint.shader = null

            fillPaint.color = bodyArgb
            path.reset()
            path.moveTo(tl[0].toFloat(), tl[1].toFloat())
            path.lineTo(wB[0].toFloat(), wB[1].toFloat())
            path.lineTo(wB2[0].toFloat(), wB2[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)

            roundStrokePaint.color = argb(l.haze(l.shade(doubleArrayOf(0.95, 0.76, 0.14), 0.7), hz), alphaMul)
            roundStrokePaint.strokeWidth = max(0.8, 0.018 * scP).toFloat()
            g.drawLine(hd[0].toFloat(), hd[1].toFloat(), nose[0].toFloat(), nose[1].toFloat(), roundStrokePaint)
        }

        if (wr.depth > wl.depth) {
            drawWing(wr)
            drawBody()
            drawWing(wl)
        } else {
            drawWing(wl)
            drawBody()
            drawWing(wr)
        }
    }

    /**
     * Clean, realistic white & light-toned classic sailboat with interior deck cabin,
     * subtle crew figures (Galadriel slowly waving farewell, Gandalf, Elrond, Frodo),
     * and a smoothly animated billowing square Elven sail with the Star of Earendil.
     */
    private fun drawShip(
        g: Canvas,
        proj: (Double, Double, Double) -> DoubleArray,
        s: ShipState,
        l: LightModel,
        windDir: Double,
        wind: Double,
        camEff: Double,
        timeSec: Double,
    ) {
        val bBasis = basis(s.psi, s.pitch, s.heel)
        val pOrigin = doubleArrayOf(s.x, -4.45 + s.bob, s.z)
        fun pt(f: Double, u: Double, r: Double): DoubleArray =
            V3.add(pOrigin, V3.add(V3.add(V3.mul(bBasis.f, f), V3.mul(bBasis.u, u)), V3.mul(bBasis.r, r)))

        fun sh(w: DoubleArray): DoubleArray = proj(w[0], w[1], w[2])
        val hz = AtmosphereMath.clamp((s.z - 65.0) / 850.0, 0.0, 0.78)
        val wA = (90.0 - (windDir - camEff)) * PI / 180.0
        val wd = doubleArrayOf(cos(wA), 0.0, sin(wA))
        val bell = if (V3.dot(wd, bBasis.r) >= 0.0) 1.0 else -1.0
        val nearSide = if (V3.dot(bBasis.r, V3.sub(doubleArrayOf(0.0, 0.0, 0.0), pOrigin)) > 0.0) 1.0 else -1.0
        val scP = sh(pt(0.0, 0.0, 0.0))[2]

        // 1. Smooth natural wake ribbon & bow spray
        if (s.wake.size > 2) {
            val fc = l.haze(l.shade(doubleArrayOf(0.90, 0.94, 0.98), 0.65), hz)
            for (i in 1 until s.wake.size) {
                val a = s.wake[i - 1]
                val b = s.wake[i]
                val life = max(0.0, 1.0 - b.age / 9.5)
                val al = life * life * 0.22
                if (al < 0.008) continue
                val p1 = proj(a.x, -4.48, a.z)
                val p2 = proj(b.x, -4.48, b.z)
                roundStrokePaint.color = argb(fc, al)
                roundStrokePaint.strokeWidth = max(0.8, (0.5 + b.age * 0.26) * p2[2]).toFloat()
                g.drawLine(p1[0].toFloat(), p1[1].toFloat(), p2[0].toFloat(), p2[1].toFloat(), roundStrokePaint)
            }
            val bowTip = sh(pt(9.6, -0.04, 0.0))
            val bowWakeL = sh(pt(3.0, -0.08, -2.6))
            val bowWakeR = sh(pt(3.0, -0.08, 2.6))
            roundStrokePaint.color = argb(fc, 0.26)
            roundStrokePaint.strokeWidth = max(1.0, 0.22 * scP).toFloat()
            path.reset()
            path.moveTo(bowWakeL[0].toFloat(), bowWakeL[1].toFloat())
            path.lineTo(bowTip[0].toFloat(), bowTip[1].toFloat())
            path.lineTo(bowWakeR[0].toFloat(), bowWakeR[1].toFloat())
            g.drawPath(path, roundStrokePaint)
        }

        // 2. Soft wave-broken water reflection
        run {
            val reflCol = l.haze(l.shade(doubleArrayOf(0.92, 0.90, 0.87), 0.5), hz)
            for (i in 0 until 5) {
                val uDepth = -0.55 - i * 1.25
                val sway = sin(timeSec * 2.4 + i * 1.3) * 0.55
                val leftR = sh(pt(-5.2 + sway, uDepth, 0.0))
                val rightR = sh(pt(5.8 + sway, uDepth, 0.0))
                roundStrokePaint.color = argb(reflCol, (1.0 - i / 5.0) * 0.11)
                roundStrokePaint.strokeWidth = max(1.0, 0.34 * scP).toFloat()
                g.drawLine(leftR[0].toFloat(), leftR[1].toFloat(), rightR[0].toFloat(), rightR[1].toFloat(), roundStrokePaint)
            }
        }

        // Soft white & light-toned palette
        val sideLight = AtmosphereMath.clamp(0.40 + 0.60 * max(0.0, V3.dot(V3.mul(bBasis.r, nearSide), l.sun)), 0.20, 1.0)
        val whiteTop = l.haze(l.shade(doubleArrayOf(0.95, 0.95, 0.93), sideLight), hz)
        val whiteMid = l.haze(l.shade(doubleArrayOf(0.85, 0.86, 0.86), sideLight * 0.82), hz)
        val whiteShade = l.haze(l.shade(doubleArrayOf(0.64, 0.67, 0.72), 0.55), hz)
        val deckOak = l.haze(l.shade(doubleArrayOf(0.80, 0.73, 0.62), 0.72), hz)
        val teakTrim = l.haze(l.shade(doubleArrayOf(0.64, 0.51, 0.37), sideLight), hz)

        // 3. Clean Classic White Clipper Hull & Pale-Oak Deck
        val bow = sh(pt(9.6, 1.55, 0.0))
        val bowW = sh(pt(7.6, -0.30, 0.0))
        val sprit = sh(pt(13.2, 2.30, 0.0))
        val stern = sh(pt(-8.4, 1.50, 0.0))
        val sternW = sh(pt(-7.5, -0.30, 0.0))
        val sideM = sh(pt(0.4, 1.12, nearSide * 2.25))
        val sideW = sh(pt(0.4, -0.35, nearSide * 1.85))
        val farM = sh(pt(0.4, 1.12, -nearSide * 2.25))

        // Smooth curved white hull
        run {
            val dx = sideW[0] - sideM[0]
            val dy = sideW[1] - sideM[1]
            if (dx * dx + dy * dy > 1e-4) {
                fillPaint.shader = LinearGradient(
                    sideM[0].toFloat(),
                    sideM[1].toFloat(),
                    sideW[0].toFloat(),
                    sideW[1].toFloat(),
                    intArrayOf(argb(whiteTop), argb(whiteMid), argb(whiteShade)),
                    floatArrayOf(0f, 0.6f, 1f),
                    Shader.TileMode.CLAMP,
                )
            } else {
                fillPaint.shader = null
                fillPaint.color = argb(whiteMid)
            }
            path.reset()
            path.moveTo(stern[0].toFloat(), stern[1].toFloat())
            path.quadTo(sideM[0].toFloat(), sideM[1].toFloat(), bow[0].toFloat(), bow[1].toFloat())
            path.lineTo(bowW[0].toFloat(), bowW[1].toFloat())
            path.quadTo(sideW[0].toFloat(), sideW[1].toFloat(), sternW[0].toFloat(), sternW[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)
            fillPaint.shader = null
        }

        // Subtle boot-top stripe & teak sheer rail
        val railA = sh(pt(-8.2, 1.44, nearSide * 0.1))
        val railM = sh(pt(0.4, 1.07, nearSide * 2.22))
        val railB = sh(pt(9.3, 1.48, nearSide * 0.1))
        roundStrokePaint.color = argb(teakTrim, 0.85)
        roundStrokePaint.strokeWidth = max(0.8, 0.12 * scP).toFloat()
        path.reset()
        path.moveTo(railA[0].toFloat(), railA[1].toFloat())
        path.quadTo(railM[0].toFloat(), railM[1].toFloat(), railB[0].toFloat(), railB[1].toFloat())
        g.drawPath(path, roundStrokePaint)

        // Open light-oak deck
        fillPaint.color = argb(deckOak)
        path.reset()
        path.moveTo(stern[0].toFloat(), stern[1].toFloat())
        path.quadTo(sideM[0].toFloat(), sideM[1].toFloat(), bow[0].toFloat(), bow[1].toFloat())
        path.quadTo(farM[0].toFloat(), farM[1].toFloat(), stern[0].toFloat(), stern[1].toFloat())
        path.close()
        g.drawPath(path, fillPaint)

        // 4. Clean Low-Profile White Deck Cabin
        run {
            val cF1 = -5.6
            val cF2 = -1.4
            val cSide = nearSide * 1.25
            val w00 = sh(pt(cF1, 1.28, cSide))
            val w10 = sh(pt(cF2, 1.22, cSide))
            val w11 = sh(pt(cF2, 2.35, cSide * 0.88))
            val w01 = sh(pt(cF1, 2.45, cSide * 0.88))
            val roofPeakA = sh(pt(cF1 + 0.2, 2.72, 0.0))
            val roofPeakB = sh(pt(cF2 - 0.2, 2.62, 0.0))
            val roofFarA = sh(pt(cF1, 2.42, -cSide * 0.85))
            val roofFarB = sh(pt(cF2, 2.32, -cSide * 0.85))

            fillPaint.color = argb(whiteMid)
            path.reset()
            path.moveTo(w00[0].toFloat(), w00[1].toFloat())
            path.lineTo(w10[0].toFloat(), w10[1].toFloat())
            path.lineTo(w11[0].toFloat(), w11[1].toFloat())
            path.lineTo(w01[0].toFloat(), w01[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)

            fillPaint.color = argb(whiteTop)
            path.reset()
            path.moveTo(w01[0].toFloat(), w01[1].toFloat())
            path.quadTo(roofPeakA[0].toFloat(), roofPeakA[1].toFloat(), roofFarA[0].toFloat(), roofFarA[1].toFloat())
            path.lineTo(roofFarB[0].toFloat(), roofFarB[1].toFloat())
            path.quadTo(roofPeakB[0].toFloat(), roofPeakB[1].toFloat(), w11[0].toFloat(), w11[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)

            val portGlow = if (l.night > 0.08) AtmosphereMath.clamp(0.45 + 0.5 * l.night, 0.45, 0.95) else 0.45
            val portCol = if (l.night > 0.08) doubleArrayOf(1.0, 0.84, 0.48) else doubleArrayOf(0.22, 0.30, 0.40)
            for (i in 0 until 3) {
                val pPos = sh(pt(cF1 + 0.85 + i * 1.25, 1.85, cSide * 0.93))
                val pRad = max(0.9, 0.22 * scP).toFloat()
                fillPaint.color = argb(portCol, portGlow)
                g.drawCircle(pPos[0].toFloat(), pPos[1].toFloat(), pRad, fillPaint)
                strokePaint.color = argb(teakTrim, 0.7)
                strokePaint.strokeWidth = max(0.4, 0.05 * scP).toFloat()
                g.drawCircle(pPos[0].toFloat(), pPos[1].toFloat(), pRad, strokePaint)
            }

            val fL = sh(pt(cF2, 1.22, cSide))
            val fR = sh(pt(cF2, 1.22, -cSide * 0.88))
            val fTR = sh(pt(cF2, 2.32, -cSide * 0.85))
            val fTL = sh(pt(cF2, 2.35, cSide * 0.88))
            fillPaint.color = argb(whiteShade)
            path.reset()
            path.moveTo(fL[0].toFloat(), fL[1].toFloat())
            path.lineTo(fR[0].toFloat(), fR[1].toFloat())
            path.lineTo(fTR[0].toFloat(), fTR[1].toFloat())
            path.quadTo(roofPeakB[0].toFloat(), roofPeakB[1].toFloat(), fTL[0].toFloat(), fTL[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)
        }

        // 5. Subtle Crew & Fellowship Figures on Deck
        val charVis = AtmosphereMath.clamp((225.0 - s.z) / 85.0, 0.0, 1.0)
        if (charVis > 0.04) {
            drawFellowshipFigures(g, ::pt, ::sh, bBasis, l, hz, scP, timeSec, nearSide, charVis)
        }

        // 6. Slender Bowsprit, Mast, Angled Yardarm & Rigging Stays
        roundStrokePaint.color = argb(teakTrim)
        roundStrokePaint.strokeWidth = max(1.0, 0.16 * scP).toFloat()
        g.drawLine(bow[0].toFloat(), bow[1].toFloat(), sprit[0].toFloat(), sprit[1].toFloat(), roundStrokePaint)

        val mastX = 0.0
        val mastBase = sh(pt(mastX, 1.2, 0.0))
        val mastTop = sh(pt(mastX, 18.8, 0.0))
        val yardY = 15.2
        val yardSpan = 5.6
        val yardYaw = 0.56 * bell
        val yardDir = V3.norm(V3.add(V3.mul(bBasis.r, cos(yardYaw)), V3.mul(bBasis.f, sin(yardYaw))))
        val sailNormal = V3.norm(V3.sub(V3.mul(bBasis.f, cos(yardYaw)), V3.mul(bBasis.r, sin(yardYaw))))
        val yardRoot = pt(mastX, yardY, 0.0)
        val yardL = sh(V3.add(yardRoot, V3.add(V3.mul(yardDir, -yardSpan), V3.mul(bBasis.u, -0.25))))
        val yardR = sh(V3.add(yardRoot, V3.add(V3.mul(yardDir, yardSpan), V3.mul(bBasis.u, 0.25))))

        roundStrokePaint.color = argb(whiteMid, 0.52)
        roundStrokePaint.strokeWidth = max(0.5, 0.055 * scP).toFloat()
        g.drawLine(mastTop[0].toFloat(), mastTop[1].toFloat(), sprit[0].toFloat(), sprit[1].toFloat(), roundStrokePaint)
        g.drawLine(mastTop[0].toFloat(), mastTop[1].toFloat(), stern[0].toFloat(), stern[1].toFloat(), roundStrokePaint)
        g.drawLine(mastTop[0].toFloat(), mastTop[1].toFloat(), yardL[0].toFloat(), yardL[1].toFloat(), roundStrokePaint)
        g.drawLine(mastTop[0].toFloat(), mastTop[1].toFloat(), yardR[0].toFloat(), yardR[1].toFloat(), roundStrokePaint)

        roundStrokePaint.color = argb(teakTrim)
        roundStrokePaint.strokeWidth = max(1.2, 0.22 * scP).toFloat()
        g.drawLine(mastBase[0].toFloat(), mastBase[1].toFloat(), mastTop[0].toFloat(), mastTop[1].toFloat(), roundStrokePaint)
        g.drawLine(yardL[0].toFloat(), yardL[1].toFloat(), yardR[0].toFloat(), yardR[1].toFloat(), roundStrokePaint)

        // Fluttering pennant at masthead
        run {
            val penCol = l.haze(l.shade(doubleArrayOf(0.95, 0.96, 0.99), 0.82), hz)
            val pPts = ArrayList<DoubleArray>(5)
            for (i in 0..4) {
                val t = i / 4.0
                val wave = sin(timeSec * 4.5 - t * 4.5) * (0.18 + wind * 0.42) * t
                pPts.add(sh(pt(mastX - t * 3.6, 18.75 + wave * 0.4 - t * 0.25, bell * (0.2 * t + wave))))
            }
            roundStrokePaint.color = argb(penCol, 0.9)
            roundStrokePaint.strokeWidth = max(0.9, 0.18 * scP).toFloat()
            path.reset()
            path.moveTo(pPts[0][0].toFloat(), pPts[0][1].toFloat())
            for (i in 1 until pPts.size) {
                path.lineTo(pPts[i][0].toFloat(), pPts[i][1].toFloat())
            }
            g.drawPath(path, roundStrokePaint)
        }

        // 7. Smooth Continuously Animated Billowing Sail + Star of Earendil
        run {
            val gust = 0.86 + 0.18 * sin(timeSec * 1.45) + 0.08 * sin(timeSec * 2.8)
            val bellyMax = (2.45 + wind * 2.15) * gust

            fun sail3D(u: Double, v: Double): DoubleArray {
                val span = 1.0 + 0.06 * v
                val archFoot = (1.0 - u * u) * 1.25 * v * v
                val dropU = yardY + u * 0.25 * (1.0 - v) - v * 10.6 + archFoot
                val ripple =
                    sin(timeSec * 2.6 - u * 2.8 - v * 2.4) *
                        (0.15 + wind * 0.35) * v *
                        (0.35 + 0.65 * sin(PI * ((u + 1.0) * 0.5)))
                val bellyProfile =
                    sin(PI * AtmosphereMath.clamp(0.08 + 0.84 * ((u + 1.0) * 0.5), 0.0, 1.0)) *
                        sin(PI * AtmosphereMath.clamp(0.06 + 0.86 * v, 0.0, 1.0)).pow(0.78)
                val outDist = bellyMax * bellyProfile + ripple
                val baseAlongYard = V3.add(pt(mastX, dropU, 0.0), V3.mul(yardDir, u * yardSpan * span))
                return V3.add(baseAlongYard, V3.mul(sailNormal, outDist))
            }

            val sailN = V3.norm(V3.add(sailNormal, V3.mul(bBasis.r, 0.2)))
            val sailLam = abs(V3.dot(sailN, l.sun)) * 0.65 + 0.35
            val sunThrough = max(0.0, V3.dot(V3.norm(pOrigin), l.sun)).pow(2.0) * (0.30 + 0.40 * l.sunsetStrength)
            val sailLit = l.haze(l.shade(doubleArrayOf(0.97, 0.95, 0.90), sailLam + sunThrough), hz)
            val sailBellyHighlight = l.haze(l.shade(doubleArrayOf(0.99, 0.97, 0.93), min(1.25, sailLam + 0.22 + sunThrough)), hz)
            val sailShadow = l.haze(l.shade(doubleArrayOf(0.74, 0.74, 0.75), sailLam * 0.72), hz)

            val steps = 10
            val topPts = ArrayList<DoubleArray>(steps + 1)
            val rightPts = ArrayList<DoubleArray>(steps)
            val botPts = ArrayList<DoubleArray>(steps)
            val leftPts = ArrayList<DoubleArray>(steps - 1)
            for (i in 0..steps) topPts.add(sh(sail3D(-1.0 + 2.0 * i / steps, 0.0)))
            for (i in 1..steps) rightPts.add(sh(sail3D(1.0, i.toDouble() / steps)))
            for (i in (steps - 1) downTo 0) botPts.add(sh(sail3D(-1.0 + 2.0 * i / steps, 1.0)))
            for (i in (steps - 1) downTo 1) leftPts.add(sh(sail3D(-1.0, i.toDouble() / steps)))

            val crestP = sh(sail3D(0.0, 0.55))
            val cornerTL = topPts[0]
            val cornerBR = rightPts[rightPts.size - 1]
            val sdx = cornerBR[0] - cornerTL[0]
            val sdy = cornerBR[1] - cornerTL[1]
            val midStop = (0.42 + 0.06 * sin(timeSec * 2.2)).toFloat().coerceIn(0.15f, 0.85f)
            if (sdx * sdx + sdy * sdy > 1e-4) {
                fillPaint.shader = LinearGradient(
                    cornerTL[0].toFloat(),
                    cornerTL[1].toFloat(),
                    cornerBR[0].toFloat(),
                    cornerBR[1].toFloat(),
                    intArrayOf(argb(sailLit), argb(sailBellyHighlight), argb(sailShadow)),
                    floatArrayOf(0f, midStop, 1f),
                    Shader.TileMode.CLAMP,
                )
            } else {
                fillPaint.shader = null
                fillPaint.color = argb(sailLit)
            }

            path.reset()
            path.moveTo(topPts[0][0].toFloat(), topPts[0][1].toFloat())
            for (i in 1 until topPts.size) path.lineTo(topPts[i][0].toFloat(), topPts[i][1].toFloat())
            for (p in rightPts) path.lineTo(p[0].toFloat(), p[1].toFloat())
            for (p in botPts) path.lineTo(p[0].toFloat(), p[1].toFloat())
            for (p in leftPts) path.lineTo(p[0].toFloat(), p[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)

            val foldRad = max(4.0, hypot(sdx, sdy) * 0.45).toFloat()
            fillPaint.shader = RadialGradient(
                crestP[0].toFloat(),
                crestP[1].toFloat(),
                foldRad,
                argb(sailBellyHighlight, 0.25),
                argb(sailShadow, 0.0),
                Shader.TileMode.CLAMP,
            )
            g.drawPath(path, fillPaint)
            fillPaint.shader = null

            // Blue Diamond & 8-Pointed Star of Earendil
            val emBlue = l.haze(l.shade(doubleArrayOf(0.15, 0.36, 0.72), sailLam * 0.9), hz)
            val emSky = l.haze(l.shade(doubleArrayOf(0.30, 0.56, 0.86), sailLam), hz)
            val starWhite = l.haze(l.shade(doubleArrayOf(0.98, 0.97, 0.93), max(0.7, sailLam)), hz)
            val starGold = l.haze(l.shade(doubleArrayOf(0.94, 0.82, 0.46), max(0.7, sailLam)), hz)

            val uc = 0.08
            val vc = 0.44
            val eC = sh(sail3D(uc, vc))
            val eU = sh(sail3D(uc, vc - 0.28))
            val eD = sh(sail3D(uc, vc + 0.28))
            val eL = sh(sail3D(uc - 0.34, vc))
            val eR = sh(sail3D(uc + 0.34, vc))

            fillPaint.color = argb(emBlue, 0.92)
            path.reset()
            path.moveTo(eU[0].toFloat(), eU[1].toFloat())
            path.lineTo(eR[0].toFloat(), eR[1].toFloat())
            path.lineTo(eD[0].toFloat(), eD[1].toFloat())
            path.lineTo(eL[0].toFloat(), eL[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)

            val axXx = (eR[0] - eL[0]) * 0.5
            val axXy = (eR[1] - eL[1]) * 0.5
            val axYx = (eU[0] - eD[0]) * 0.5
            val axYy = (eU[1] - eD[1]) * 0.5
            val medSpan = hypot(axXx, axXy)
            if (medSpan > 2.2) {
                fillPaint.color = argb(emSky, 0.94)
                path.reset()
                for (k in 0 until 16) {
                    val ang = (k / 16.0) * PI * 2.0
                    val px = eC[0] + axXx * 0.52 * cos(ang) + axYx * 0.56 * sin(ang)
                    val py = eC[1] + axXy * 0.52 * cos(ang) + axYy * 0.56 * sin(ang)
                    if (k == 0) path.moveTo(px.toFloat(), py.toFloat()) else path.lineTo(px.toFloat(), py.toFloat())
                }
                path.close()
                g.drawPath(path, fillPaint)

                fillPaint.color = argb(starWhite, 0.96)
                path.reset()
                for (k in 0 until 16) {
                    val ang = (k / 16.0) * PI * 2.0
                    val rad = if (k % 2 == 0) (if (k % 4 == 0) 0.48 else 0.40) else 0.13
                    val px = eC[0] + axXx * rad * cos(ang) + axYx * rad * 1.06 * sin(ang)
                    val py = eC[1] + axXy * rad * cos(ang) + axYy * rad * 1.06 * sin(ang)
                    if (k == 0) path.moveTo(px.toFloat(), py.toFloat()) else path.lineTo(px.toFloat(), py.toFloat())
                }
                path.close()
                g.drawPath(path, fillPaint)

                fillPaint.color = argb(starGold, 0.96)
                g.drawCircle(eC[0].toFloat(), eC[1].toFloat(), max(0.7, medSpan * 0.10).toFloat(), fillPaint)
            }
        }

        // 8. Soft subtle stern lantern at night (normal SRC_OVER alpha fade, no ADD halo)
        if (l.night > 0.12) {
            val sternLantern = sh(pt(-8.2, 2.1, 0.0))
            val rad = max(1.6, 0.5 * scP).toFloat()
            val outerR = max(2.0f, rad * 2.6f)
            fillPaint.shader = RadialGradient(
                sternLantern[0].toFloat(),
                sternLantern[1].toFloat(),
                outerR,
                intArrayOf(
                    Color.argb((0.82 * l.night * 255.0).toInt().coerceIn(0, 255), 255, 228, 162),
                    Color.argb((0.25 * l.night * 255.0).toInt().coerceIn(0, 255), 255, 188, 105),
                    Color.argb(0, 255, 160, 70),
                ),
                floatArrayOf(0f, 0.45f, 1f),
                Shader.TileMode.CLAMP,
            )
            g.drawCircle(sternLantern[0].toFloat(), sternLantern[1].toFloat(), outerR, fillPaint)
            fillPaint.shader = null
        }
    }

    private fun drawFellowshipFigures(
        g: Canvas,
        pt: (Double, Double, Double) -> DoubleArray,
        sh: (DoubleArray) -> DoubleArray,
        bBasis: Basis,
        l: LightModel,
        hz: Double,
        scP: Double,
        timeSec: Double,
        nearSide: Double,
        visAlpha: Double,
    ) {
        val railR = nearSide * 1.05
        val figBaseU = 1.25
        val sunF = AtmosphereMath.clamp(0.45 + 0.55 * max(0.0, V3.dot(bBasis.u, l.sun)), 0.3, 1.0)

        fun drawPerson(
            fPos: Double,
            uOffset: Double,
            rPos: Double,
            height: Double,
            shoulderW: Double,
            robeCol: DoubleArray,
            hairCol: DoubleArray,
            waveArm: Boolean = false,
            wizardHat: Boolean = false,
            staff: Boolean = false,
        ) {
            val baseU = figBaseU + uOffset
            val shL = sh(pt(fPos - shoulderW, baseU + height * 0.78, rPos))
            val shR = sh(pt(fPos + shoulderW, baseU + height * 0.78, rPos))
            val neck = sh(pt(fPos, baseU + height * 0.85, rPos))
            val head = sh(pt(fPos, baseU + height * 0.93, rPos))
            val hemL = sh(pt(fPos - shoulderW * 1.28, baseU, rPos))
            val hemR = sh(pt(fPos + shoulderW * 1.28, baseU, rPos))

            val col = l.haze(l.shade(robeCol, sunF), hz)
            val colDark = l.haze(l.shade(robeCol, sunF * 0.62), hz)
            val hCol = l.haze(l.shade(hairCol, sunF), hz)

            val dx = hemL[0] - shR[0]
            val dy = hemL[1] - shR[1]
            if (dx * dx + dy * dy > 1e-4) {
                fillPaint.shader = LinearGradient(
                    shR[0].toFloat(),
                    shR[1].toFloat(),
                    hemL[0].toFloat(),
                    hemL[1].toFloat(),
                    argb(col, visAlpha),
                    argb(colDark, visAlpha),
                    Shader.TileMode.CLAMP,
                )
            } else {
                fillPaint.shader = null
                fillPaint.color = argb(col, visAlpha)
            }
            path.reset()
            path.moveTo(hemL[0].toFloat(), hemL[1].toFloat())
            path.lineTo(shL[0].toFloat(), shL[1].toFloat())
            path.lineTo(neck[0].toFloat(), neck[1].toFloat())
            path.lineTo(shR[0].toFloat(), shR[1].toFloat())
            path.lineTo(hemR[0].toFloat(), hemR[1].toFloat())
            path.close()
            g.drawPath(path, fillPaint)
            fillPaint.shader = null

            val headR = max(0.8, height * 0.068 * scP).toFloat()
            fillPaint.color = argb(hCol, visAlpha)
            g.drawCircle(head[0].toFloat(), head[1].toFloat(), headR, fillPaint)

            if (waveArm) {
                val wavePhase = sin(timeSec * 1.15)
                val elbow = sh(pt(fPos + shoulderW * 1.35, baseU + height * 0.92 + wavePhase * 0.07, rPos + nearSide * 0.14))
                val hand = sh(pt(fPos + shoulderW * 1.15 + wavePhase * 0.22, baseU + height * 1.16 + wavePhase * 0.05, rPos + nearSide * 0.22))
                roundStrokePaint.color = argb(col, visAlpha)
                roundStrokePaint.strokeWidth = max(0.8, 0.10 * scP).toFloat()
                path.reset()
                path.moveTo(shR[0].toFloat(), shR[1].toFloat())
                path.lineTo(elbow[0].toFloat(), elbow[1].toFloat())
                path.lineTo(hand[0].toFloat(), hand[1].toFloat())
                g.drawPath(path, roundStrokePaint)
            }

            if (wizardHat) {
                val brimL = sh(pt(fPos - shoulderW * 1.0, baseU + height * 0.96, rPos))
                val brimR = sh(pt(fPos + shoulderW * 1.0, baseU + height * 0.96, rPos))
                val tip = sh(pt(fPos - shoulderW * 0.2, baseU + height * 1.25, rPos))
                fillPaint.color = argb(col, visAlpha)
                path.reset()
                path.moveTo(brimL[0].toFloat(), brimL[1].toFloat())
                path.lineTo(tip[0].toFloat(), tip[1].toFloat())
                path.lineTo(brimR[0].toFloat(), brimR[1].toFloat())
                path.close()
                g.drawPath(path, fillPaint)
            }

            if (staff) {
                val stB = sh(pt(fPos + shoulderW * 1.2, baseU, rPos + nearSide * 0.08))
                val stT = sh(pt(fPos + shoulderW * 1.4, baseU + height * 1.12, rPos + nearSide * 0.10))
                val staffCol = l.haze(l.shade(doubleArrayOf(0.82, 0.78, 0.66), 0.7), hz)
                roundStrokePaint.color = argb(staffCol, visAlpha)
                roundStrokePaint.strokeWidth = max(0.7, 0.07 * scP).toFloat()
                g.drawLine(stB[0].toFloat(), stB[1].toFloat(), stT[0].toFloat(), stT[1].toFloat(), roundStrokePaint)
            }
        }

        // Galadriel on foredeck, slowly waving farewell
        drawPerson(4.8, 0.08, railR * 0.85, 1.72, 0.20, doubleArrayOf(0.97, 0.97, 0.99), doubleArrayOf(0.95, 0.82, 0.46), waveArm = true)
        // Frodo beside Galadriel & Gandalf
        drawPerson(3.85, 0.06, railR * 0.80, 1.12, 0.15, doubleArrayOf(0.34, 0.42, 0.28), doubleArrayOf(0.24, 0.18, 0.13))
        // Gandalf near the foredeck rail
        drawPerson(2.8, 0.05, railR * 0.76, 1.82, 0.23, doubleArrayOf(0.80, 0.82, 0.85), doubleArrayOf(0.92, 0.93, 0.95), wizardHat = true, staff = true)
        // Elrond aft behind the deck cabin
        drawPerson(-6.8, 0.12, railR * 0.75, 1.74, 0.20, doubleArrayOf(0.20, 0.32, 0.56), doubleArrayOf(0.20, 0.19, 0.24))
    }
}
