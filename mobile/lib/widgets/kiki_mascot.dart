import 'dart:async';
import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

class KikiMascot extends StatefulWidget {
  final double size;
  final KikiPalette? palette;
  final DotMatrixMode? dotMatrix;
  final bool closeEyes;
  final VoidCallback? onTap;

  const KikiMascot({
    super.key,
    this.size = 80,
    this.palette,
    this.dotMatrix,
    this.closeEyes = false,
    this.onTap,
  });

  @override
  State<KikiMascot> createState() => _KikiMascotState();
}

class _KikiMascotState extends State<KikiMascot> with TickerProviderStateMixin {
  late final AnimationController _orbitController;
  late final AnimationController _blinkController;
  Timer? _blinkTimer;
  Timer? _winkTimer;
  bool _winking = false;

  @override
  void initState() {
    super.initState();
    _orbitController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 10),
    )..repeat();

    _blinkController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 160),
    );

    _scheduleNextBlink();
  }

  void _scheduleNextBlink() {
    _blinkTimer?.cancel();
    _blinkTimer = Timer(const Duration(milliseconds: 3600), () async {
      if (!mounted) return;
      if (!widget.closeEyes && !_winking) {
        try {
          await _blinkController.forward();
          if (mounted) await _blinkController.reverse();
        } catch (_) {}
      }
      if (mounted) _scheduleNextBlink();
    });
  }

  void _triggerWink() {
    widget.onTap?.call();
    _winkTimer?.cancel();
    setState(() => _winking = true);
    _winkTimer = Timer(const Duration(milliseconds: 650), () {
      if (mounted) setState(() => _winking = false);
    });
  }

  @override
  void dispose() {
    _blinkTimer?.cancel();
    _winkTimer?.cancel();
    _orbitController.dispose();
    _blinkController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final effectivePalette = widget.palette ?? ext.palette;
    final effectiveDotMatrix = widget.dotMatrix ?? ext.dotMatrix;

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: _triggerWink,
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: AnimatedBuilder(
          animation: Listenable.merge([_orbitController, _blinkController]),
          builder: (context, _) {
            return CustomPaint(
              painter: _KikiBlackHolePainter(
                phase: _orbitController.value,
                blink: widget.closeEyes ? 1.0 : _blinkController.value,
                closeEyes: widget.closeEyes,
                winking: _winking,
                palette: effectivePalette,
                dotMatrix: effectiveDotMatrix,
                isDark: ext.isDark,
              ),
            );
          },
        ),
      ),
    );
  }
}

class _KikiBlackHolePainter extends CustomPainter {
  final double phase;
  final double blink;
  final bool closeEyes;
  final bool winking;
  final KikiPalette palette;
  final DotMatrixMode dotMatrix;
  final bool isDark;

  const _KikiBlackHolePainter({
    required this.phase,
    required this.blink,
    required this.closeEyes,
    required this.winking,
    required this.palette,
    required this.dotMatrix,
    required this.isDark,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final unit = math.min(size.width, size.height);
    final coreR = unit * 0.285;
    final angle = phase * 2 * math.pi;

    // 1. Внешнее неоновое свечение
    final haloPaint = Paint()
      ..shader = RadialGradient(
        colors: [
          palette.c2.withValues(alpha: isDark ? 0.42 : 0.34),
          palette.c1.withValues(alpha: isDark ? 0.16 : 0.14),
          Colors.transparent,
        ],
        stops: const [0.25, 0.65, 1.0],
      ).createShader(Rect.fromCircle(center: c, radius: unit * 0.5));
    canvas.drawCircle(c, unit * 0.5, haloPaint);

    // 2. Задняя часть наклонного аккреционного кольца
    _drawAccretionHalf(canvas, c, unit, isFront: false, angle: angle);

    // 3. Вращающиеся неоновые частицы (дальние)
    _drawParticles(canvas, c, unit, angle: angle, frontOnly: false);

    // 4. Фотонное кольцо + абсолютно чёрное ядро
    final rimRect = Rect.fromCircle(center: c, radius: coreR * 1.06);
    final rimPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.6, unit * 0.032)
      ..shader = SweepGradient(
        colors: [
          palette.c1,
          palette.c2,
          palette.c1.withValues(alpha: 0.75),
          palette.c2,
          palette.c1,
        ],
        transform: GradientRotation(angle),
      ).createShader(rimRect);

    // Мягкий внешний ореол фотонного кольца
    canvas.drawCircle(
      c,
      coreR * 1.08,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = unit * 0.06
        ..color = palette.c2.withValues(alpha: 0.25)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, unit * 0.045),
    );

    canvas.drawCircle(c, coreR, Paint()..color = const Color(0xFF000000));
    canvas.drawCircle(c, coreR * 1.04, rimPaint);

    // 5. Передняя часть аккреционного кольца (пересекает нижнюю часть ядра)
    _drawAccretionHalf(canvas, c, unit, isFront: true, angle: angle);

    // 6. Ближние орбитальные частицы
    _drawParticles(canvas, c, unit, angle: angle, frontOnly: true);

    // 7. LED-глаза KIKI
    _drawLedEyes(canvas, c, coreR, unit);
  }

  void _drawAccretionHalf(
    Canvas canvas,
    Offset c,
    double unit, {
    required bool isFront,
    required double angle,
  }) {
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(-0.27);

    final rx = unit * 0.455;
    final ry = unit * 0.145;
    final rect = Rect.fromCenter(center: Offset.zero, width: rx * 2, height: ry * 2);

    final startAngle = isFront ? 0.08 : math.pi + 0.08;
    const sweepAngle = math.pi - 0.16;

    // Свечение дуги
    final glowPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = math.max(2.6, unit * 0.065)
      ..color = (isFront ? palette.c1 : palette.c2)
          .withValues(alpha: isFront ? 0.34 : 0.22)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, unit * 0.032);
    canvas.drawArc(rect, startAngle, sweepAngle, false, glowPaint);

    // Основная неоновая линия кольца
    final ringPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = math.max(1.4, unit * 0.028)
      ..shader = LinearGradient(
        colors: isFront
            ? [palette.c2, palette.c1, Colors.white.withValues(alpha: 0.92), palette.c2]
            : [palette.c2.withValues(alpha: 0.55), palette.c1.withValues(alpha: 0.7), palette.c2.withValues(alpha: 0.55)],
      ).createShader(rect);
    canvas.drawArc(rect, startAngle, sweepAngle, false, ringPaint);

    // Точечный LED-эффект по дуге аккреционного диска
    if (dotMatrix != DotMatrixMode.off) {
      final dotCount = dotMatrix == DotMatrixMode.high ? 14 : 9;
      final dotR = math.max(0.9, unit * (dotMatrix == DotMatrixMode.high ? 0.015 : 0.012));
      for (int i = 0; i <= dotCount; i++) {
        final t = i / dotCount;
        final theta = startAngle + t * sweepAngle + (angle * 0.12) % (sweepAngle / dotCount);
        if (theta < startAngle || theta > startAngle + sweepAngle) continue;
        final px = rx * math.cos(theta);
        final py = ry * math.sin(theta);
        final ledColor = Color.lerp(palette.c1, palette.c2, (i.isEven ? 0.2 : 0.8))!;
        canvas.drawCircle(
          Offset(px, py),
          dotR,
          Paint()..color = ledColor.withValues(alpha: isFront ? 0.95 : 0.55),
        );
      }
    }

    canvas.restore();
  }

  void _drawParticles(
    Canvas canvas,
    Offset c,
    double unit, {
    required double angle,
    required bool frontOnly,
  }) {
    const count = 6;
    for (int i = 0; i < count; i++) {
      final seed = i * (2 * math.pi / count);
      final speed = i.isEven ? 1.0 : -0.75;
      final theta = seed + angle * speed;
      final isFront = math.sin(theta) >= 0;
      if (isFront != frontOnly) continue;

      final orbitRx = unit * (0.37 + (i % 3) * 0.045);
      final orbitRy = unit * (0.14 + (i % 2) * 0.05);
      final tilt = -0.27 + (i % 2 == 0 ? 0.14 : -0.18);

      final lx = orbitRx * math.cos(theta);
      final ly = orbitRy * math.sin(theta);
      final rx = lx * math.cos(tilt) - ly * math.sin(tilt);
      final ry = lx * math.sin(tilt) + ly * math.cos(tilt);

      final pos = Offset(c.dx + rx, c.dy + ry);
      final pr = math.max(1.1, unit * (i % 2 == 0 ? 0.018 : 0.013));
      final color = i.isEven ? palette.c1 : palette.c2;

      canvas.drawCircle(
        pos,
        pr * 1.9,
        Paint()..color = color.withValues(alpha: 0.28),
      );
      canvas.drawCircle(
        pos,
        pr,
        Paint()..color = color.withValues(alpha: 0.95),
      );
    }
  }

  void _drawLedEyes(Canvas canvas, Offset c, double coreR, double unit) {
    final eyeOffsetX = coreR * 0.36;
    final eyeY = c.dy - coreR * 0.08;
    final leftCenter = Offset(c.dx - eyeOffsetX, eyeY);
    final rightCenter = Offset(c.dx + eyeOffsetX, eyeY);

    final eyeGlow = Paint()
      ..color = palette.c1.withValues(alpha: 0.55)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, math.max(1.5, unit * 0.03));

    final eyeFill = Paint()..color = palette.c1;
    final eyeHot = Paint()..color = Colors.white.withValues(alpha: 0.92);

    void drawClosedEye(Offset center, {bool smileUp = false}) {
      final w = coreR * 0.38;
      final h = coreR * 0.16;
      final path = Path();
      if (smileUp) {
        path.moveTo(center.dx - w / 2, center.dy + h * 0.35);
        path.quadraticBezierTo(
          center.dx,
          center.dy - h * 0.85,
          center.dx + w / 2,
          center.dy + h * 0.35,
        );
      } else {
        path.moveTo(center.dx - w / 2, center.dy - h * 0.15);
        path.quadraticBezierTo(
          center.dx,
          center.dy + h * 0.95,
          center.dx + w / 2,
          center.dy - h * 0.15,
        );
      }
      final stroke = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.6, coreR * 0.11)
        ..strokeCap = StrokeCap.round
        ..color = palette.c1;
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(2.4, coreR * 0.16)
          ..strokeCap = StrokeCap.round
          ..color = palette.c1.withValues(alpha: 0.45)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, unit * 0.025),
      );
      canvas.drawPath(path, stroke);
    }

    void drawOpenEye(Offset center, double openness) {
      final w = coreR * 0.28;
      final h = math.max(coreR * 0.09, coreR * 0.38 * openness);
      final rrect = RRect.fromRectAndRadius(
        Rect.fromCenter(center: center, width: w, height: h),
        Radius.circular(w * 0.5),
      );
      canvas.drawRRect(rrect, eyeGlow);
      canvas.drawRRect(rrect, eyeFill);

      // Точечный LED-эффект внутри глаза (2-3 ярких светодиода)
      if (dotMatrix != DotMatrixMode.off && openness > 0.5) {
        final dotR = math.max(0.75, w * 0.24);
        canvas.drawCircle(
          Offset(center.dx, center.dy - h * 0.22),
          dotR,
          eyeHot,
        );
        canvas.drawCircle(
          Offset(center.dx, center.dy + h * 0.20),
          dotR * 0.85,
          Paint()..color = palette.c2.withValues(alpha: 0.55),
        );
      } else if (openness > 0.5) {
        canvas.drawCircle(
          Offset(center.dx - w * 0.12, center.dy - h * 0.22),
          math.max(0.8, w * 0.2),
          eyeHot,
        );
      }
    }

    if (closeEyes || blink > 0.85) {
      drawClosedEye(leftCenter, smileUp: false);
      drawClosedEye(rightCenter, smileUp: false);
      return;
    }

    final openness = (1.0 - blink).clamp(0.15, 1.0);
    drawOpenEye(leftCenter, openness);
    if (winking) {
      drawClosedEye(rightCenter, smileUp: true);
    } else {
      drawOpenEye(rightCenter, openness);
    }
  }

  @override
  bool shouldRepaint(covariant _KikiBlackHolePainter oldDelegate) {
    return oldDelegate.phase != phase ||
        oldDelegate.blink != blink ||
        oldDelegate.closeEyes != closeEyes ||
        oldDelegate.winking != winking ||
        oldDelegate.palette.id != palette.id ||
        oldDelegate.dotMatrix != dotMatrix ||
        oldDelegate.isDark != isDark;
  }
}