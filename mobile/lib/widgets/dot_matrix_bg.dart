import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

class DotMatrixBg extends StatelessWidget {
  final Widget child;
  final KikiPalette? palette;
  final DotMatrixMode? dotMatrix;
  final bool? isDark;

  const DotMatrixBg({
    super.key,
    required this.child,
    this.palette,
    this.dotMatrix,
    this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final effectiveDark = isDark ?? ext.isDark;
    final effectivePalette = palette ?? ext.palette;
    final effectiveMode = dotMatrix ?? ext.dotMatrix;

    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: CustomPaint(
            painter: _DotMatrixBgPainter(
              isDark: effectiveDark,
              palette: effectivePalette,
              mode: effectiveMode,
              bgColor: effectiveDark
                  ? const Color(0xFF000000)
                  : const Color(0xFFD8D6E2),
            ),
            isComplex: true,
            willChange: false,
          ),
        ),
        child,
      ],
    );
  }
}

class _DotMatrixBgPainter extends CustomPainter {
  final bool isDark;
  final KikiPalette palette;
  final DotMatrixMode mode;
  final Color bgColor;

  const _DotMatrixBgPainter({
    required this.isDark,
    required this.palette,
    required this.mode,
    required this.bgColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(rect, Paint()..color = bgColor);

    final boost = switch (mode) {
      DotMatrixMode.high => 1.28,
      DotMatrixMode.low => 1.08,
      DotMatrixMode.off => 0.90,
    };

    final shortSide = math.min(size.width, size.height);
    final longSide = math.max(size.width, size.height);
    final primaryGlow = isDark ? palette.c2 : palette.c1l;
    final secondaryGlow = isDark ? palette.c1 : palette.c2l;

    // Верхнее левое гравитационное свечение (синхронизировано с KIKI)
    final glow1Center = Offset(size.width * 0.14, size.height * 0.12);
    final glow1Radius = longSide * 0.56;
    final glow1Alpha = ((isDark ? 0.21 : 0.16) * boost).clamp(0.0, 0.38);
    final glow1Paint = Paint()
      ..shader = RadialGradient(
        colors: [
          primaryGlow.withValues(alpha: glow1Alpha),
          secondaryGlow.withValues(alpha: glow1Alpha * 0.40),
          Colors.transparent,
        ],
        stops: const [0.0, 0.46, 1.0],
      ).createShader(Rect.fromCircle(center: glow1Center, radius: glow1Radius));
    canvas.drawRect(rect, glow1Paint);

    // Нижнее правое свечение
    final glow2Center = Offset(size.width * 0.88, size.height * 0.86);
    final glow2Radius = longSide * 0.50;
    final glow2Alpha = ((isDark ? 0.15 : 0.13) * boost).clamp(0.0, 0.32);
    final glow2Paint = Paint()
      ..shader = RadialGradient(
        colors: [
          secondaryGlow.withValues(alpha: glow2Alpha),
          primaryGlow.withValues(alpha: glow2Alpha * 0.32),
          Colors.transparent,
        ],
        stops: const [0.0, 0.48, 1.0],
      ).createShader(Rect.fromCircle(center: glow2Center, radius: glow2Radius));
    canvas.drawRect(rect, glow2Paint);

    // Мягкие орбитальные дуги пространства
    final orbitCenter = Offset(size.width * 0.48, size.height * 0.40);
    final orbitPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0
      ..color = primaryGlow.withValues(alpha: isDark ? 0.055 : 0.08);
    canvas.drawCircle(orbitCenter, shortSide * 0.38, orbitPaint);
    canvas.drawCircle(orbitCenter, shortSide * 0.64, orbitPaint);

    if (mode == DotMatrixMode.off) return;

    // 6x6 LED-перфорация поверх свечения (без BackdropFilter)
    const double step = 6.0;
    if (isDark) {
      final maskAlpha = mode == DotMatrixMode.high ? 0.60 : 0.34;
      final gridPaint = Paint()
        ..color = Colors.black.withValues(alpha: maskAlpha)
        ..strokeWidth = mode == DotMatrixMode.high ? 1.8 : 1.3;

      for (double x = 0; x <= size.width; x += step) {
        canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
      }
      for (double y = 0; y <= size.height; y += step) {
        canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
      }
    } else {
      final gridAlpha = mode == DotMatrixMode.high ? 0.11 : 0.06;
      final linePaint = Paint()
        ..color = palette.c2l.withValues(alpha: gridAlpha)
        ..strokeWidth = 1.0;
      for (double x = 0; x <= size.width; x += step) {
        canvas.drawLine(Offset(x, 0), Offset(x, size.height), linePaint);
      }
      for (double y = 0; y <= size.height; y += step) {
        canvas.drawLine(Offset(0, y), Offset(size.width, y), linePaint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotMatrixBgPainter oldDelegate) {
    return oldDelegate.isDark != isDark ||
        oldDelegate.palette.id != palette.id ||
        oldDelegate.mode != mode ||
        oldDelegate.bgColor != bgColor;
  }
}
