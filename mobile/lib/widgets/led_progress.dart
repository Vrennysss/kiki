import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

/// Пиксельный сегментный LED-прогресс (симметричная диодная матрица внутри каждого сегмента),
/// соответствующий `.dm-prog-dots` / `.list-led` / `.vs-led` / `.wv-led` из веб-версии KIKI.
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

    final children = <Widget>[];
    for (int index = 0; index < segments; index++) {
      if (index > 0) {
        children.add(const SizedBox(width: 3));
      }
      final isLit = index < lit;
      final segBorder = isLit
          ? ledBase.withValues(alpha: ext.isDark ? 0.65 : 0.78)
          : (ext.isDark
              ? Colors.white.withValues(alpha: 0.08)
              : const Color(0x30201C34));
      final segBg = isLit
          ? Color.lerp(
              ext.isDark ? const Color(0xFF09080F) : const Color(0xFFE8E6F0),
              ledBase,
              0.28,
            )!
          : (ext.isDark
              ? Colors.white.withValues(alpha: 0.03)
              : const Color(0xFFD5D2E2));

      children.add(
        Expanded(
          child: AnimatedContainer(
            key: ValueKey<String>('led_segment_$index'),
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOutCubic,
            height: height,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(3),
              color: segBg,
              border: Border.all(color: segBorder, width: 1),
              boxShadow: isLit
                  ? [
                      BoxShadow(
                        color: ledBase.withValues(
                          alpha: ext.isDark ? 0.52 : 0.34,
                        ),
                        blurRadius: ext.isDark ? 7 : 5,
                      ),
                    ]
                  : null,
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: CustomPaint(
                painter: _LedMatrixPainter(
                  isLit: isLit,
                  isDark: ext.isDark,
                  dotColor: isLit
                      ? ledHi
                      : (ext.isDark
                          ? Colors.white.withValues(alpha: 0.15)
                          : const Color(0x42201C34)),
                  haloColor: isLit ? ledBase.withValues(alpha: 0.50) : null,
                ),
              ),
            ),
          ),
        ),
      );
    }

    final segmentsRow = Row(children: children);

    if (inlinePercent) {
      return Row(
        children: [
          Expanded(child: segmentsRow),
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
        segmentsRow,
      ],
    );
  }
}

class _LedMatrixPainter extends CustomPainter {
  final bool isLit;
  final bool isDark;
  final Color dotColor;
  final Color? haloColor;

  const _LedMatrixPainter({
    required this.isLit,
    required this.isDark,
    required this.dotColor,
    this.haloColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (size.width <= 0 || size.height <= 0) return;

    final paint = Paint()..color = dotColor;
    final haloPaint = haloColor != null ? (Paint()..color = haloColor!) : null;

    const step = 3.2;
    const minEdgePad = 1.4;
    final availW = size.width - minEdgePad * 2;
    final availH = size.height - minEdgePad * 2;
    if (availW < 0 || availH < 0) {
      // Очень узкая ячейка: ставим одну диодную точку строго по центру.
      final center = Offset(size.width * 0.5, size.height * 0.5);
      if (haloPaint != null) {
        canvas.drawCircle(center, 1.35, haloPaint);
      }
      canvas.drawCircle(center, isLit ? 0.9 : 0.75, paint);
      return;
    }

    final cols = (availW / step).floor() + 1;
    final rows = (availH / step).floor() + 1;
    final gridW = (cols - 1) * step;
    final gridH = (rows - 1) * step;
    final startX = (size.width - gridW) * 0.5;
    final startY = (size.height - gridH) * 0.5;
    final dotR = isLit ? 0.95 : 0.80;

    for (int r = 0; r < rows; r++) {
      final y = startY + r * step;
      for (int c = 0; c < cols; c++) {
        final x = startX + c * step;
        if (haloPaint != null) {
          canvas.drawCircle(Offset(x, y), 1.4, haloPaint);
        }
        canvas.drawCircle(Offset(x, y), dotR, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _LedMatrixPainter old) =>
      old.isLit != isLit ||
      old.isDark != isDark ||
      old.dotColor != dotColor ||
      old.haloColor != haloColor;
}
