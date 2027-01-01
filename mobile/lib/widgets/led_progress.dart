import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

/// Пиксельный сегментный LED-прогресс (один `CustomPaint` в `RepaintBoundary` на всю шкалу).
class LedProgress extends StatelessWidget {
  final int completed;
  final int total;
  final int segments;
  final double height;
  final KikiPalette? palette;
  final Color? accentColor;
  final bool showCounter;
  final bool inlinePercent;
  final String? label;

  const LedProgress({
    super.key,
    required this.completed,
    required this.total,
    this.segments = 20,
    this.height = 11,
    this.palette,
    this.accentColor,
    this.showCounter = true,
    this.inlinePercent = false,
    this.label,
  });

  int get litSegments {
    if (total <= 0 || completed <= 0) return 0;
    final ratio = (completed / total).clamp(0.0, 1.0);
    return (ratio * segments).round().clamp(0, segments);
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final effectivePalette = palette ?? ext.palette;
    final lit = litSegments;
    final pct = total <= 0 ? 0 : ((completed / total).clamp(0.0, 1.0) * 100).round();
    final ledBase = accentColor ?? (ext.isDark ? effectivePalette.c2 : effectivePalette.c1l);
    final ledHi = accentColor != null
        ? (ext.isDark
            ? Color.lerp(accentColor!, Colors.white, 0.45)!
            : accentColor!)
        : (ext.isDark ? effectivePalette.kh : effectivePalette.c2l);

    final segmentsStrip = RepaintBoundary(
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: CustomPaint(
          key: const ValueKey<String>('led_progress_strip'),
          painter: _LedStripPainter(
            segments: segments,
            lit: lit,
            isDark: ext.isDark,
            ledBase: ledBase,
            ledHi: ledHi,
          ),
        ),
      ),
    );

    if (inlinePercent) {
      return Row(
        children: [
          Expanded(child: segmentsStrip),
          const SizedBox(width: 10),
          SizedBox(
            width: 36,
            child: Text(
              '$pct%',
              textAlign: TextAlign.right,
              style: KikiTheme.monoStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: ext.ink2,
              ),
            ),
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (showCounter || label != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              children: [
                if (label != null)
                  Expanded(
                    child: Text(
                      label!,
                      style: KikiTheme.monoStyle(
                        fontSize: 12,
                        color: ext.ink2,
                      ),
                    ),
                  )
                else
                  const Spacer(),
                if (showCounter)
                  Text(
                    '$completed/$total · $pct%',
                    style: KikiTheme.monoStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: accentColor ?? ext.o1,
                    ),
                  ),
              ],
            ),
          ),
        segmentsStrip,
      ],
    );
  }
}

class _LedStripPainter extends CustomPainter {
  final int segments;
  final int lit;
  final bool isDark;
  final Color ledBase;
  final Color ledHi;

  const _LedStripPainter({
    required this.segments,
    required this.lit,
    required this.isDark,
    required this.ledBase,
    required this.ledHi,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (segments <= 0 || size.width <= 0 || size.height <= 0) return;

    const gap = 3.0;
    final totalGaps = (segments - 1) * gap;
    final segW = (size.width - totalGaps) / segments;
    if (segW <= 1.0) return;
    final segH = size.height;

    final litBgPaint = Paint()
      ..color = Color.lerp(
        isDark ? const Color(0xFF09080F) : const Color(0xFFE8E6F0),
        ledBase,
        0.28,
      )!;
    final offBgPaint = Paint()
      ..color = isDark
          ? Colors.white.withValues(alpha: 0.03)
          : const Color(0xFFD5D2E2);

    final litBorderPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0
      ..color = ledBase.withValues(alpha: isDark ? 0.65 : 0.78);
    final offBorderPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0
      ..color = isDark
          ? Colors.white.withValues(alpha: 0.08)
          : const Color(0x30201C34);

    final litGlowPaint = Paint()
      ..color = ledBase.withValues(alpha: isDark ? 0.24 : 0.16);
    final litDotPaint = Paint()..color = ledHi;
    final litHaloPaint = Paint()..color = ledBase.withValues(alpha: 0.50);
    final offDotPaint = Paint()
      ..color = isDark
          ? Colors.white.withValues(alpha: 0.15)
          : const Color(0x42201C34);

    // Симметричная матрица диодов внутри сегмента (с учётом 1px рамки)
    final innerW = segW - 2.0;
    final innerH = segH - 2.0;
    const step = 3.2;
    const minEdgePad = 1.4;
    final availW = innerW - minEdgePad * 2;
    final availH = innerH - minEdgePad * 2;
    final bool singleCenterDot = availW < 0 || availH < 0;
    final cols = singleCenterDot ? 1 : (availW / step).floor() + 1;
    final rows = singleCenterDot ? 1 : (availH / step).floor() + 1;
    final startLocalX = singleCenterDot
        ? segW * 0.5
        : 1.0 + (innerW - (cols - 1) * step) * 0.5;
    final startLocalY = singleCenterDot
        ? segH * 0.5
        : 1.0 + (innerH - (rows - 1) * step) * 0.5;

    for (int i = 0; i < segments; i++) {
      final isLit = i < lit;
      final left = i * (segW + gap);
      final rect = Rect.fromLTWH(left, 0, segW, segH);
      final rrect = RRect.fromRectAndRadius(rect, const Radius.circular(3));

      if (isLit) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(rect.inflate(1.5), const Radius.circular(4.5)),
          litGlowPaint,
        );
      }
      canvas.drawRRect(rrect, isLit ? litBgPaint : offBgPaint);

      final dotPaint = isLit ? litDotPaint : offDotPaint;
      final dotR = singleCenterDot
          ? (isLit ? 0.9 : 0.75)
          : (isLit ? 0.95 : 0.80);

      for (int r = 0; r < rows; r++) {
        final y = startLocalY + r * step;
        for (int c = 0; c < cols; c++) {
          final x = left + startLocalX + c * step;
          if (isLit) {
            canvas.drawCircle(Offset(x, y), singleCenterDot ? 1.35 : 1.4, litHaloPaint);
          }
          canvas.drawCircle(Offset(x, y), dotR, dotPaint);
        }
      }

      canvas.drawRRect(
        RRect.fromRectAndRadius(rect.deflate(0.5), const Radius.circular(2.5)),
        isLit ? litBorderPaint : offBorderPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _LedStripPainter old) =>
      old.segments != segments ||
      old.lit != lit ||
      old.isDark != isDark ||
      old.ledBase != ledBase ||
      old.ledHi != ledHi;
}
