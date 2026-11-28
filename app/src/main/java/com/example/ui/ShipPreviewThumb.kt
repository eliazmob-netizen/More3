package com.example.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import com.example.simulation.ShipId

@Composable
fun ShipPreviewThumb(
    shipId: ShipId,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val wl = h * 0.72f

        // Night-sky & moonlit sea mini backdrop
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color(0xFF0A1628), Color(0xFF153052), Color(0xFF102840)),
                startY = 0f,
                endY = wl,
            ),
            size = Size(w, wl),
        )
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color(0xFF0B2239), Color(0xFF05101C)),
                startY = wl,
                endY = h,
            ),
            topLeft = Offset(0f, wl),
            size = Size(w, h - wl),
        )

        // Moonlit shimmer on mini horizon
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0x66FFF2C8), Color.Transparent),
                center = Offset(w * 0.80f, h * 0.24f),
                radius = w * 0.24f,
            ),
            center = Offset(w * 0.80f, h * 0.24f),
            radius = w * 0.24f,
        )
        drawCircle(
            color = Color(0xFFE8EEF8),
            radius = w * 0.055f,
            center = Offset(w * 0.80f, h * 0.24f),
        )

        val woodMain = Color(0xFFEEE8DC)
        val woodDark = Color(0xFFB5A996)
        val sailWhite = Color(0xFFF6F8FC)
        val sailShade = Color(0xFFD5E1F0)
        val goldTrim = Color(0xFFE5B94C)

        if (shipId == ShipId.VINGILOT_LARGE) {
            // Masts (fore, main, mizzen)
            val masts = floatArrayOf(w * 0.34f, w * 0.52f, w * 0.69f)
            val mastTops = floatArrayOf(h * 0.24f, h * 0.14f, h * 0.29f)
            for (i in masts.indices) {
                drawLine(
                    color = woodDark,
                    start = Offset(masts[i], wl - h * 0.05f),
                    end = Offset(masts[i], mastTops[i]),
                    strokeWidth = (w * 0.018f).coerceAtLeast(1.5f),
                    cap = StrokeCap.Round,
                )
            }

            // Silmaril star glow at mainmast crown
            drawCircle(
                color = Color(0x77FFF7CC),
                radius = w * 0.06f,
                center = Offset(w * 0.52f, h * 0.13f),
            )
            drawCircle(
                color = Color(0xFFFFFFFF),
                radius = w * 0.022f,
                center = Offset(w * 0.52f, h * 0.13f),
            )

            // 6 square & topsails (2 per mast)
            fun drawBillowSail(cx: Float, topY: Float, botY: Float, halfW: Float, heraldStar: Boolean) {
                val p = Path().apply {
                    moveTo(cx - halfW, topY)
                    quadraticBezierTo(cx, topY - h * 0.018f, cx + halfW, topY)
                    quadraticBezierTo(cx + halfW * 1.15f, (topY + botY) * 0.5f, cx + halfW * 0.94f, botY)
                    quadraticBezierTo(cx, botY + h * 0.015f, cx - halfW * 0.94f, botY)
                    quadraticBezierTo(cx - halfW * 0.72f, (topY + botY) * 0.5f, cx - halfW, topY)
                    close()
                }
                drawPath(
                    path = p,
                    brush = Brush.horizontalGradient(
                        colors = listOf(sailShade, sailWhite, sailShade),
                        startX = cx - halfW,
                        endX = cx + halfW,
                    ),
                )
                if (heraldStar) {
                    val cy = (topY + botY) * 0.52f
                    val r = halfW * 0.36f
                    drawLine(goldTrim, Offset(cx - r, cy), Offset(cx + r, cy), strokeWidth = 1.4f)
                    drawLine(goldTrim, Offset(cx, cy - r), Offset(cx, cy + r), strokeWidth = 1.4f)
                    drawCircle(goldTrim, radius = r * 0.28f, center = Offset(cx, cy))
                }
            }

            drawBillowSail(w * 0.34f, h * 0.39f, h * 0.56f, w * 0.085f, false)
            drawBillowSail(w * 0.34f, h * 0.27f, h * 0.37f, w * 0.062f, false)
            drawBillowSail(w * 0.52f, h * 0.34f, h * 0.55f, w * 0.115f, true)
            drawBillowSail(w * 0.52f, h * 0.19f, h * 0.32f, w * 0.085f, false)
            drawBillowSail(w * 0.69f, h * 0.42f, h * 0.57f, w * 0.072f, false)
            drawBillowSail(w * 0.69f, h * 0.31f, h * 0.40f, w * 0.052f, false)

            // Swan-winged hull with golden prow & tail
            val hull = Path().apply {
                moveTo(w * 0.16f, wl - h * 0.16f) // swan tail
                quadraticBezierTo(w * 0.24f, wl - h * 0.09f, w * 0.32f, wl - h * 0.08f)
                lineTo(w * 0.72f, wl - h * 0.08f)
                quadraticBezierTo(w * 0.80f, wl - h * 0.11f, w * 0.83f, wl - h * 0.22f) // swan neck
                quadraticBezierTo(w * 0.86f, wl - h * 0.24f, w * 0.88f, wl - h * 0.20f) // beak
                quadraticBezierTo(w * 0.78f, wl + h * 0.03f, w * 0.68f, wl + h * 0.04f)
                lineTo(w * 0.28f, wl + h * 0.04f)
                quadraticBezierTo(w * 0.20f, wl + h * 0.01f, w * 0.16f, wl - h * 0.16f)
                close()
            }
            drawPath(hull, brush = Brush.verticalGradient(listOf(woodMain, woodDark), wl - h * 0.15f, wl + h * 0.05f))
            drawPath(hull, color = Color(0x44FFFFFF), style = Stroke(width = 1.2f))

            // Carved side wing & 7 golden rowing oars
            val wing = Path().apply {
                moveTo(w * 0.40f, wl - h * 0.09f)
                quadraticBezierTo(w * 0.54f, wl - h * 0.16f, w * 0.66f, wl - h * 0.10f)
                quadraticBezierTo(w * 0.54f, wl - h * 0.05f, w * 0.40f, wl - h * 0.09f)
                close()
            }
            drawPath(wing, color = Color(0xFFE7EEF7))
            for (o in 0 until 7) {
                val ox = w * (0.34f + o * 0.052f)
                drawLine(
                    color = goldTrim,
                    start = Offset(ox, wl - h * 0.04f),
                    end = Offset(ox - w * 0.032f, wl + h * 0.12f),
                    strokeWidth = 1.6f,
                    cap = StrokeCap.Round,
                )
            }
        } else {
            // Mini Vingilot: single mast & square star sail
            val mastX = w * 0.52f
            drawLine(
                color = woodDark,
                start = Offset(mastX, wl - h * 0.04f),
                end = Offset(mastX, h * 0.19f),
                strokeWidth = (w * 0.02f).coerceAtLeast(1.6f),
                cap = StrokeCap.Round,
            )
            drawCircle(color = Color(0x66FFF7CC), radius = w * 0.05f, center = Offset(mastX, h * 0.18f))
            drawCircle(color = Color(0xFFFFFFFF), radius = w * 0.019f, center = Offset(mastX, h * 0.18f))

            val halfW = w * 0.155f
            val topY = h * 0.25f
            val botY = h * 0.56f
            val sail = Path().apply {
                moveTo(mastX - halfW, topY)
                quadraticBezierTo(mastX, topY - h * 0.02f, mastX + halfW, topY)
                quadraticBezierTo(mastX + halfW * 1.15f, (topY + botY) * 0.5f, mastX + halfW * 0.94f, botY)
                quadraticBezierTo(mastX, botY + h * 0.02f, mastX - halfW * 0.94f, botY)
                quadraticBezierTo(mastX - halfW * 0.7f, (topY + botY) * 0.5f, mastX - halfW, topY)
                close()
            }
            drawPath(
                path = sail,
                brush = Brush.horizontalGradient(
                    colors = listOf(sailShade, sailWhite, sailShade),
                    startX = mastX - halfW,
                    endX = mastX + halfW,
                ),
            )
            val cy = (topY + botY) * 0.52f
            val r = halfW * 0.36f
            drawLine(goldTrim, Offset(mastX - r, cy), Offset(mastX + r, cy), strokeWidth = 1.6f)
            drawLine(goldTrim, Offset(mastX, cy - r), Offset(mastX, cy + r), strokeWidth = 1.6f)
            drawCircle(goldTrim, radius = r * 0.3f, center = Offset(mastX, cy))

            // Compact swan boat hull
            val hull = Path().apply {
                moveTo(w * 0.23f, wl - h * 0.13f)
                quadraticBezierTo(w * 0.31f, wl - h * 0.07f, w * 0.37f, wl - h * 0.07f)
                lineTo(w * 0.68f, wl - h * 0.07f)
                quadraticBezierTo(w * 0.75f, wl - h * 0.10f, w * 0.77f, wl - h * 0.19f)
                quadraticBezierTo(w * 0.80f, wl - h * 0.21f, w * 0.82f, wl - h * 0.17f)
                quadraticBezierTo(w * 0.74f, wl + h * 0.03f, w * 0.64f, wl + h * 0.04f)
                lineTo(w * 0.34f, wl + h * 0.04f)
                quadraticBezierTo(w * 0.26f, wl + h * 0.01f, w * 0.23f, wl - h * 0.13f)
                close()
            }
            drawPath(hull, brush = Brush.verticalGradient(listOf(woodMain, woodDark), wl - h * 0.14f, wl + h * 0.05f))
            // Single gold oar pair
            drawLine(
                color = goldTrim,
                start = Offset(w * 0.49f, wl - h * 0.03f),
                end = Offset(w * 0.44f, wl + h * 0.12f),
                strokeWidth = 2.0f,
                cap = StrokeCap.Round,
            )
        }

        // Subtle shimmer line at waterline
        drawLine(
            color = Color(0x558AC7F2),
            start = Offset(w * 0.14f, wl + h * 0.04f),
            end = Offset(w * 0.88f, wl + h * 0.04f),
            strokeWidth = 1.2f,
        )
    }
}
