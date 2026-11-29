package com.example.simulation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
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
        val normBase = AtmosphereMath.computeNormScale(width, height)
        val cRl = cos(view.rl)
        val sRl = sin(view.rl)
        val tanPit = tan(view.pit) * 1.15

        fun proj(x: Double, y: Double, z: Double): DoubleArray {
            val safeZ = max(z, 2.0)
            val u = 1.15 * x / safeZ - view.tx * 0.12
            val v = 1.15 * y / safeZ + 0.10 - view.ty * 0.12 - tanPit
            return doubleArrayOf(
                wF * 0.5 + (u * cRl + v * sRl) * normBase,
                hF * 0.5 - (-u * sRl + v * cRl) * normBase,
                1.15 / safeZ * normBase,
            )
        }

        if (ship != null && shipOn && ship.z > 14.0) {
            drawShipWakeAndSplashes(g, ::proj, ship, light)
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
     * Water-surface wake ribbon, bow spray V-wave, and calm-water oar blade splash rings
     * synchronized with the 3D Vingilot ship rendered on the GPU.
     */
    private fun drawShipWakeAndSplashes(
        g: Canvas,
        proj: (Double, Double, Double) -> DoubleArray,
        s: ShipState,
        l: LightModel,
    ) {
        val bBasis = basis(s.psi, s.pitch, s.heel)
        val pOrigin = doubleArrayOf(s.x, -4.45 + s.bob, s.z)
        fun pt(f: Double, u: Double, r: Double): DoubleArray =
            V3.add(pOrigin, V3.add(V3.add(V3.mul(bBasis.f, f), V3.mul(bBasis.u, u)), V3.mul(bBasis.r, r)))

        fun sh(w: DoubleArray): DoubleArray = proj(w[0], w[1], w[2])
        val hz = AtmosphereMath.clamp((s.z - 65.0) / 850.0, 0.0, 0.78)
        val scP = sh(pt(0.0, 0.0, 0.0))[2]
        val fc = l.haze(l.shade(doubleArrayOf(0.90, 0.94, 0.98), 0.65), hz)

        if (s.wake.size > 2) {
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
            val bowF = if (s.shipId == ShipId.VINGILOT_LARGE) 8.8 else 6.0
            val sideF = if (s.shipId == ShipId.VINGILOT_LARGE) 2.5 else 1.8
            val sideR = if (s.shipId == ShipId.VINGILOT_LARGE) 2.4 else 1.9
            val bowTip = sh(pt(bowF, -0.04, 0.0))
            val bowWakeL = sh(pt(sideF, -0.08, -sideR))
            val bowWakeR = sh(pt(sideF, -0.08, sideR))
            roundStrokePaint.color = argb(fc, 0.24)
            roundStrokePaint.strokeWidth = max(1.0, 0.20 * scP).toFloat()
            path.reset()
            path.moveTo(bowWakeL[0].toFloat(), bowWakeL[1].toFloat())
            path.lineTo(bowTip[0].toFloat(), bowTip[1].toFloat())
            path.lineTo(bowWakeR[0].toFloat(), bowWakeR[1].toFloat())
            g.drawPath(path, roundStrokePaint)
        }

        for (sp in s.splashes) {
            val t = sp.age / 2.4
            if (t >= 1.0) continue
            val pC = proj(sp.x, -4.48 + s.bob * 0.6, sp.z)
            val radX = max(1.2, (0.35 + t * 1.45) * pC[2]).toFloat()
            val radY = max(0.5f, radX * 0.36f)
            val alpha = (1.0 - t) * (1.0 - t) * 0.34
            if (alpha < 0.01) continue
            strokePaint.color = argb(fc, alpha)
            strokePaint.strokeWidth = max(0.7f, (0.09f * pC[2].toFloat()))
            g.drawOval(
                pC[0].toFloat() - radX,
                pC[1].toFloat() - radY,
                pC[0].toFloat() + radX,
                pC[1].toFloat() + radY,
                strokePaint,
            )
        }
    }
}
