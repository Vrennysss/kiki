import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

/// Кэш повторяющегося GPU-шейдера (`ImageShader`) для dot-matrix маски KIKI.
/// Один `drawRect` вместо сотен `drawCircle` на каждом кадре.
class _DotMaskShaderCache {
  static final Map<String, ui.ImageShader> _cache = {};

  static ui.ImageShader get({
    required double step,
    required double dotRadius,
    required double floorAlpha,
  }) {
    final s = (step * 4).round() / 4;
    final r = (dotRadius * 10).round() / 10;
    final f = (floorAlpha * 100).round();
    final key = '${s}_${r}_$f';
    final existing = _cache[key];
    if (existing != null) return existing;

    // Рендерим тайл в 2× разрешении для чёткого сглаживания на HiDPI
    const scale = 2.0;
    final tilePx = math.max(2, (s * scale).round());
    final recorder = ui.PictureRecorder();
    final c = Canvas(recorder);
    final tileSize = tilePx.toDouble();

    if (floorAlpha > 0) {
      c.drawRect(
        Rect.fromLTWH(0, 0, tileSize, tileSize),
        Paint()..color = Colors.white.withValues(alpha: floorAlpha),
      );
    }
    c.drawCircle(
      Offset(tileSize * 0.5, tileSize * 0.5),
      r * scale,
      Paint()
        ..color = Colors.white
        ..isAntiAlias = true,
    );

    final pic = recorder.endRecording();
    final img = pic.toImageSync(tilePx, tilePx);
    pic.dispose();

    final inv = 1.0 / scale;
    final matrix = Float64List.fromList(<double>[
      inv, 0, 0, 0,
      0, inv, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ]);
    final shader = ui.ImageShader(
      img,
      TileMode.repeated,
      TileMode.repeated,
      matrix,
    );
    if (_cache.length > 24) {
      _cache.clear();
    }
    _cache[key] = shader;
    return shader;
  }
}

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

    return RepaintBoundary(
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _triggerWink,
        child: SizedBox(
          width: widget.size,
          height: widget.size,
          child: AnimatedBuilder(
            animation: Listenable.merge([_orbitController, _blinkController]),
            builder: (context, _) {
              // Квантизуем фазу до 360 шагов (~36 FPS для плавной орбиты без лишних перерисовок на 120 Гц)
              final quantizedPhase = (_orbitController.value * 360).floor() / 360.0;
              return CustomPaint(
                painter: _KikiBlackHolePainter(
                  phase: quantizedPhase,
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

  /// Применяет кэшированную GPU-маску LED dot-matrix (`ImageShader` + `BlendMode.dstIn`).
  void _withDotMatrixMask(
    Canvas canvas,
    Rect bounds, {
    required bool enabled,
    required double step,
    required double dotRadius,
    required double floorAlpha,
    required VoidCallback drawContent,
  }) {
    if (!enabled) {
      drawContent();
      return;
    }

    canvas.saveLayer(bounds, Paint());
    drawContent();

    final shader = _DotMaskShaderCache.get(
      step: step,
      dotRadius: dotRadius,
      floorAlpha: floorAlpha,
    );
    canvas.drawRect(
      bounds,
      Paint()
        ..shader = shader
        ..blendMode = BlendMode.dstIn,
    );
    canvas.restore();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final unit = math.min(size.width, size.height);
    if (unit <= 0) return;

    final angle = phase * 2 * math.pi;
    final floatDy = math.sin(angle * 2) * unit * 0.016;
    final c = Offset(size.width / 2, size.height / 2 + floatDy);
    final coreR = unit * 0.285;
    final bounds = Offset.zero & size;

    final dmActive = dotMatrix != DotMatrixMode.off;
    final dmLow = dotMatrix == DotMatrixMode.low;

    final double ledStep = unit >= 72
        ? math.max(3.0, unit * 0.044)
        : (unit >= 48 ? math.max(2.6, unit * 0.052) : math.max(2.2, unit * 0.058));
    final double ledDotR = ledStep * (dmLow ? 0.38 : 0.345);
    final double ledFloor = dmLow ? 0.26 : 0.03;

    final double eyeStep = math.max(1.85, ledStep * 0.68);
    final double eyeDotR = eyeStep * (dmLow ? 0.39 : 0.355);
    final double eyeFloor = dmLow ? 0.34 : 0.05;

    final c1 = isDark ? palette.c1 : palette.c1l;
    final c2 = isDark ? palette.c2 : palette.c2l;
    final hot = isDark ? palette.kh : palette.c1;

    if (!isDark) {
      canvas.drawCircle(
        Offset(c.dx, c.dy + unit * 0.04),
        unit * 0.38,
        Paint()
          ..shader = RadialGradient(
            colors: [
              const Color(0xFF1C123A).withValues(alpha: 0.32),
              const Color(0xFF1C123A).withValues(alpha: 0.10),
              Colors.transparent,
            ],
            stops: const [0.0, 0.58, 1.0],
          ).createShader(Rect.fromCircle(center: c, radius: unit * 0.38)),
      );
    }

    // 1. Задний слой в dot-matrix: аура + задняя дуга + дальние частицы
    _withDotMatrixMask(
      canvas,
      bounds,
      enabled: dmActive,
      step: ledStep,
      dotRadius: ledDotR,
      floorAlpha: ledFloor,
      drawContent: () {
        final haloPaint = Paint()
          ..shader = RadialGradient(
            colors: [
              c2.withValues(alpha: dmActive ? (isDark ? 0.62 : 0.48) : (isDark ? 0.42 : 0.34)),
              c1.withValues(alpha: dmActive ? (isDark ? 0.30 : 0.22) : (isDark ? 0.16 : 0.14)),
              Colors.transparent,
            ],
            stops: const [0.28, 0.66, 1.0],
          ).createShader(Rect.fromCircle(center: c, radius: unit * 0.50));
        canvas.drawCircle(c, unit * 0.50, haloPaint);

        _drawAccretionHalf(
          canvas,
          c,
          unit,
          isFront: false,
          angle: angle,
          c1: c1,
          c2: c2,
          hot: hot,
          dmBoost: dmActive,
        );
        _drawParticles(
          canvas,
          c,
          unit,
          angle: angle,
          frontOnly: false,
          c1: c1,
          c2: c2,
          dmBoost: dmActive,
        );
      },
    );

    // 2. Сплошное чёрное ядро
    final corePaint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.08, -0.14),
        radius: 1.08,
        colors: const [
          Color(0xFF010104),
          Color(0xFF030308),
          Color(0xFF070712),
          Color(0xFF191330),
        ],
        stops: const [0.0, 0.66, 0.90, 1.0],
      ).createShader(Rect.fromCircle(center: c, radius: coreR));
    canvas.drawCircle(c, coreR, corePaint);

    // 3. Фотонное кольцо (без тяжёлого MaskFilter.blur — мягкий двойной контур)
    _withDotMatrixMask(
      canvas,
      bounds,
      enabled: dmActive && !dmLow,
      step: ledStep,
      dotRadius: ledDotR,
      floorAlpha: ledFloor,
      drawContent: () {
        final rimRect = Rect.fromCircle(center: c, radius: coreR * 1.06);
        final rimPaint = Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1.8, unit * (dmActive ? 0.046 : 0.032))
          ..shader = SweepGradient(
            colors: [
              hot,
              c1,
              c2,
              c1.withValues(alpha: 0.85),
              c2,
              hot,
            ],
            transform: GradientRotation(angle),
          ).createShader(rimRect);

        canvas.drawCircle(
          c,
          coreR * 1.08,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = unit * (dmActive ? 0.11 : 0.08)
            ..color = c2.withValues(alpha: dmActive ? 0.22 : 0.14),
        );
        canvas.drawCircle(c, coreR * 1.04, rimPaint);
      },
    );

    // 4. Передний слой в dot-matrix: передняя дуга + ближние частицы
    _withDotMatrixMask(
      canvas,
      bounds,
      enabled: dmActive,
      step: ledStep,
      dotRadius: ledDotR,
      floorAlpha: ledFloor,
      drawContent: () {
        _drawAccretionHalf(
          canvas,
          c,
          unit,
          isFront: true,
          angle: angle,
          c1: c1,
          c2: c2,
          hot: hot,
          dmBoost: dmActive,
        );
        _drawParticles(
          canvas,
          c,
          unit,
          angle: angle,
          frontOnly: true,
          c1: c1,
          c2: c2,
          dmBoost: dmActive,
        );
      },
    );

    // 5. LED-глаза KIKI с мелкой кэшированной dot-matrix маской
    final eyeBounds = Rect.fromCircle(center: c, radius: coreR * 1.15);
    _withDotMatrixMask(
      canvas,
      eyeBounds,
      enabled: dmActive,
      step: eyeStep,
      dotRadius: eyeDotR,
      floorAlpha: eyeFloor,
      drawContent: () => _drawLedEyes(canvas, c, coreR, unit, c1: c1, c2: c2, hot: hot, dmBoost: dmActive),
    );
  }

  void _drawAccretionHalf(
    Canvas canvas,
    Offset c,
    double unit, {
    required bool isFront,
    required double angle,
    required Color c1,
    required Color c2,
    required Color hot,
    required bool dmBoost,
  }) {
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(-0.27);

    final rx = unit * 0.455;
    final ry = unit * 0.145;
    final rect = Rect.fromCenter(center: Offset.zero, width: rx * 2, height: ry * 2);

    final startAngle = isFront ? 0.06 : math.pi + 0.06;
    const sweepAngle = math.pi - 0.12;

    // Внешний мягкий ореол без MaskFilter.blur
    canvas.drawArc(
      rect,
      startAngle,
      sweepAngle,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = math.max(4.0, unit * (dmBoost ? 0.13 : 0.095))
        ..color = (isFront ? c1 : c2).withValues(alpha: isFront ? (dmBoost ? 0.24 : 0.15) : (dmBoost ? 0.16 : 0.10)),
    );
    canvas.drawArc(
      rect,
      startAngle,
      sweepAngle,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = math.max(2.6, unit * (dmBoost ? 0.08 : 0.055))
        ..color = (isFront ? c1 : c2).withValues(alpha: isFront ? (dmBoost ? 0.42 : 0.26) : (dmBoost ? 0.28 : 0.18)),
    );

    final ringPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = math.max(1.8, unit * (dmBoost ? 0.044 : 0.028))
      ..shader = LinearGradient(
        colors: isFront
            ? [c2, c1, hot.withValues(alpha: 0.98), c1, c2]
            : [c2.withValues(alpha: 0.65), c1.withValues(alpha: 0.85), c2.withValues(alpha: 0.65)],
      ).createShader(rect);
    canvas.drawArc(rect, startAngle, sweepAngle, false, ringPaint);

    canvas.restore();
  }

  void _drawParticles(
    Canvas canvas,
    Offset c,
    double unit, {
    required double angle,
    required bool frontOnly,
    required Color c1,
    required Color c2,
    required bool dmBoost,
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
      final pr = math.max(1.3, unit * (i % 2 == 0 ? (dmBoost ? 0.026 : 0.018) : (dmBoost ? 0.020 : 0.013)));
      final color = i.isEven ? c1 : c2;

      canvas.drawCircle(
        pos,
        pr * 2.1,
        Paint()..color = color.withValues(alpha: dmBoost ? 0.42 : 0.28),
      );
      canvas.drawCircle(
        pos,
        pr,
        Paint()..color = color.withValues(alpha: 0.98),
      );
    }
  }

  void _drawLedEyes(
    Canvas canvas,
    Offset c,
    double coreR,
    double unit, {
    required Color c1,
    required Color c2,
    required Color hot,
    required bool dmBoost,
  }) {
    final eyeOffsetX = coreR * 0.36;
    final eyeY = c.dy - coreR * 0.08;
    final leftCenter = Offset(c.dx - eyeOffsetX, eyeY);
    final rightCenter = Offset(c.dx + eyeOffsetX, eyeY);

    final eyeFill = Paint()..color = c1;
    final eyeHot = Paint()..color = hot.withValues(alpha: 0.96);

    void drawClosedEye(Offset center, {bool smileUp = false}) {
      final w = coreR * 0.40;
      final h = coreR * 0.17;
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
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(3.2, coreR * (dmBoost ? 0.26 : 0.18))
          ..strokeCap = StrokeCap.round
          ..color = c1.withValues(alpha: 0.35),
      );
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1.8, coreR * (dmBoost ? 0.15 : 0.11))
          ..strokeCap = StrokeCap.round
          ..color = hot,
      );
    }

    void drawOpenEye(Offset center, double openness) {
      final w = coreR * (dmBoost ? 0.32 : 0.28);
      final h = math.max(coreR * 0.10, coreR * (dmBoost ? 0.42 : 0.38) * openness);

      // Мягкий ореол глаза без MaskFilter.blur
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: center, width: w * 1.45, height: h * 1.32),
          Radius.circular(w * 0.72),
        ),
        Paint()..color = c2.withValues(alpha: dmBoost ? 0.32 : 0.22),
      );
      final rrect = RRect.fromRectAndRadius(
        Rect.fromCenter(center: center, width: w, height: h),
        Radius.circular(w * 0.5),
      );
      canvas.drawRRect(rrect, eyeFill);

      if (openness > 0.45) {
        final innerRect = RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset(center.dx, center.dy - h * 0.08), width: w * 0.62, height: h * 0.62),
          Radius.circular(w * 0.31),
        );
        canvas.drawRRect(innerRect, eyeHot);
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
