import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// 20 минималистичных созвездий для карточек списков задач.
const List<String> kTaskCoverKeys = [
  'orion', 'lyra', 'cassiopeia', 'ursa_major', 'scorpius',
  'cygnus', 'pegasus', 'leo', 'taurus', 'andromeda',
  'draco', 'aquila', 'gemini', 'corona', 'phoenix',
  'perseus', 'sagittarius', 'aquarius', 'libra', 'crux',
];

/// 20 минималистичных космических мотивов для карточек заметок и вишлистов.
const List<String> kNoteCoverKeys = [
  'orbits', 'horizon', 'eclipse', 'saturn', 'moon',
  'spiral', 'comet', 'pulsar', 'gravity', 'compass',
  'supernova', 'wormhole', 'observatory', 'quasar', 'meteor',
  'binary', 'station', 'sail', 'phases', 'deepspace',
];

const Map<String, String> kNoteCoverLabels = {
  'orbits': 'Орбиты',
  'horizon': 'Горизонт',
  'eclipse': 'Затмение',
  'saturn': 'Сатурн',
  'moon': 'Луна',
  'spiral': 'Спираль',
  'comet': 'Комета',
  'pulsar': 'Пульсар',
  'gravity': 'Гравитация',
  'compass': 'Компас',
  'supernova': 'Сверхновая',
  'wormhole': 'Червоточина',
  'observatory': 'Купол',
  'quasar': 'Квазар',
  'meteor': 'Метеоры',
  'binary': 'Двойная',
  'station': 'Станция',
  'sail': 'Парус',
  'phases': 'Фазы Луны',
  'deepspace': 'Сетка',
};

/// Координаты звёзд (нормализованы 0..1 в правой части карточки) и рёбра созвездий.
class _ConstellationSpec {
  final List<Offset> stars;
  final List<(int, int)> edges;
  final int primaryIndex;

  const _ConstellationSpec(this.stars, this.edges, [this.primaryIndex = 0]);
}

const Map<String, _ConstellationSpec> _kConstellations = {
  'orion': _ConstellationSpec(
    [
      Offset(0.62, 0.20), Offset(0.84, 0.16), Offset(0.69, 0.48),
      Offset(0.74, 0.50), Offset(0.79, 0.52), Offset(0.64, 0.84), Offset(0.86, 0.80),
    ],
    [(0, 2), (1, 4), (2, 3), (3, 4), (2, 5), (4, 6), (5, 6), (0, 1)],
    1,
  ),
  'lyra': _ConstellationSpec(
    [
      Offset(0.64, 0.22), Offset(0.76, 0.34), Offset(0.88, 0.28),
      Offset(0.84, 0.72), Offset(0.70, 0.78),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 1)],
    0,
  ),
  'cassiopeia': _ConstellationSpec(
    [
      Offset(0.56, 0.34), Offset(0.66, 0.68), Offset(0.76, 0.42),
      Offset(0.85, 0.70), Offset(0.93, 0.32),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4)],
    2,
  ),
  'ursa_major': _ConstellationSpec(
    [
      Offset(0.54, 0.36), Offset(0.63, 0.32), Offset(0.70, 0.42),
      Offset(0.77, 0.52), Offset(0.89, 0.48), Offset(0.87, 0.74), Offset(0.75, 0.76),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 3)],
    4,
  ),
  'scorpius': _ConstellationSpec(
    [
      Offset(0.60, 0.22), Offset(0.66, 0.36), Offset(0.74, 0.48),
      Offset(0.78, 0.64), Offset(0.84, 0.78), Offset(0.92, 0.72), Offset(0.90, 0.58),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)],
    1,
  ),
  'cygnus': _ConstellationSpec(
    [
      Offset(0.76, 0.16), Offset(0.74, 0.48), Offset(0.72, 0.84),
      Offset(0.56, 0.44), Offset(0.92, 0.52),
    ],
    [(0, 1), (1, 2), (3, 1), (1, 4)],
    0,
  ),
  'pegasus': _ConstellationSpec(
    [
      Offset(0.64, 0.26), Offset(0.88, 0.24), Offset(0.86, 0.74),
      Offset(0.62, 0.76), Offset(0.54, 0.18), Offset(0.94, 0.84),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 0), (0, 4), (2, 5)],
    1,
  ),
  'leo': _ConstellationSpec(
    [
      Offset(0.60, 0.26), Offset(0.68, 0.20), Offset(0.74, 0.34),
      Offset(0.66, 0.52), Offset(0.70, 0.74), Offset(0.88, 0.66), Offset(0.92, 0.48),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 3)],
    4,
  ),
  'taurus': _ConstellationSpec(
    [
      Offset(0.58, 0.22), Offset(0.70, 0.46), Offset(0.78, 0.52),
      Offset(0.86, 0.32), Offset(0.74, 0.74), Offset(0.90, 0.76),
    ],
    [(0, 1), (1, 2), (2, 3), (1, 4), (2, 5)],
    2,
  ),
  'andromeda': _ConstellationSpec(
    [
      Offset(0.58, 0.72), Offset(0.70, 0.56), Offset(0.82, 0.40),
      Offset(0.92, 0.22), Offset(0.76, 0.72),
    ],
    [(0, 1), (1, 2), (2, 3), (1, 4)],
    2,
  ),
  'draco': _ConstellationSpec(
    [
      Offset(0.62, 0.24), Offset(0.72, 0.20), Offset(0.74, 0.34),
      Offset(0.64, 0.38), Offset(0.78, 0.52), Offset(0.88, 0.62), Offset(0.80, 0.80),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 0), (2, 4), (4, 5), (5, 6)],
    1,
  ),
  'aquila': _ConstellationSpec(
    [
      Offset(0.76, 0.22), Offset(0.74, 0.46), Offset(0.72, 0.74),
      Offset(0.58, 0.56), Offset(0.90, 0.40),
    ],
    [(0, 1), (1, 2), (3, 1), (1, 4), (0, 4)],
    1,
  ),
  'gemini': _ConstellationSpec(
    [
      Offset(0.66, 0.18), Offset(0.82, 0.20), Offset(0.64, 0.50),
      Offset(0.80, 0.52), Offset(0.60, 0.82), Offset(0.86, 0.80),
    ],
    [(0, 1), (0, 2), (2, 4), (1, 3), (3, 5), (2, 3)],
    1,
  ),
  'corona': _ConstellationSpec(
    [
      Offset(0.58, 0.44), Offset(0.64, 0.64), Offset(0.74, 0.74),
      Offset(0.84, 0.68), Offset(0.90, 0.50), Offset(0.88, 0.32),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5)],
    2,
  ),
  'phoenix': _ConstellationSpec(
    [
      Offset(0.74, 0.18), Offset(0.60, 0.46), Offset(0.74, 0.54),
      Offset(0.90, 0.44), Offset(0.76, 0.82),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 0), (2, 4)],
    0,
  ),
  'perseus': _ConstellationSpec(
    [
      Offset(0.74, 0.16), Offset(0.70, 0.42), Offset(0.82, 0.50),
      Offset(0.62, 0.68), Offset(0.86, 0.78),
    ],
    [(0, 1), (1, 2), (1, 3), (2, 4)],
    1,
  ),
  'sagittarius': _ConstellationSpec(
    [
      Offset(0.64, 0.34), Offset(0.76, 0.22), Offset(0.86, 0.40),
      Offset(0.84, 0.74), Offset(0.66, 0.74), Offset(0.58, 0.56),
    ],
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 5), (5, 4)],
    1,
  ),
  'aquarius': _ConstellationSpec(
    [
      Offset(0.60, 0.26), Offset(0.74, 0.36), Offset(0.88, 0.28),
      Offset(0.72, 0.58), Offset(0.84, 0.70), Offset(0.64, 0.80),
    ],
    [(0, 1), (1, 2), (1, 3), (3, 4), (3, 5)],
    1,
  ),
  'libra': _ConstellationSpec(
    [
      Offset(0.74, 0.20), Offset(0.60, 0.52), Offset(0.88, 0.50),
      Offset(0.68, 0.80), Offset(0.84, 0.78),
    ],
    [(0, 1), (0, 2), (1, 2), (1, 3), (2, 4)],
    0,
  ),
  'crux': _ConstellationSpec(
    [
      Offset(0.76, 0.18), Offset(0.76, 0.82), Offset(0.60, 0.46), Offset(0.90, 0.44),
    ],
    [(0, 1), (2, 3)],
    1,
  ),
};

class CoverBackdrop extends StatelessWidget {
  final String preset;
  final Color accent;
  final bool isDark;
  final double opacity;

  const CoverBackdrop({
    super.key,
    required this.preset,
    required this.accent,
    required this.isDark,
    this.opacity = 1.0,
  });

  @override
  Widget build(BuildContext context) {
    if (preset.isEmpty) return const SizedBox.shrink();
    return IgnorePointer(
      child: RepaintBoundary(
        child: CustomPaint(
          painter: _CoverBackdropPainter(
            preset: preset,
            accent: accent,
            isDark: isDark,
            opacity: opacity,
          ),
          size: Size.infinite,
        ),
      ),
    );
  }
}

class _CoverBackdropPainter extends CustomPainter {
  final String preset;
  final Color accent;
  final bool isDark;
  final double opacity;

  const _CoverBackdropPainter({
    required this.preset,
    required this.accent,
    required this.isDark,
    required this.opacity,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;

    // 1. Мягкое локальное радиальное свечение справа (как в minimal-covers-preview.html)
    final glowCenter = Offset(size.width * 0.78, size.height * 0.42);
    final glowRadius = math.max(size.width, size.height) * 0.65;
    final glowPaint = Paint()
      ..shader = RadialGradient(
        colors: [
          accent.withValues(alpha: (isDark ? 0.17 : 0.14) * opacity),
          accent.withValues(alpha: (isDark ? 0.04 : 0.03) * opacity),
          Colors.transparent,
        ],
        stops: const [0.0, 0.55, 1.0],
      ).createShader(Rect.fromCircle(center: glowCenter, radius: glowRadius));
    canvas.drawRect(Offset.zero & size, glowPaint);

    // 2. Рисуем либо созвездие, либо космический мотив
    final constellation = _kConstellations[preset];
    if (constellation != null) {
      _paintConstellation(canvas, size, constellation);
    } else {
      _paintCosmicMotif(canvas, size, preset);
    }

    // 3. Деликатный защитный градиент слева для 100% читаемости текста
    final scrimBase = isDark ? const Color(0xFF12131D) : const Color(0xFFE8E6F0);
    final scrimPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.centerLeft,
        end: Alignment.centerRight,
        colors: [
          scrimBase.withValues(alpha: isDark ? 0.72 : 0.68),
          scrimBase.withValues(alpha: isDark ? 0.28 : 0.24),
          Colors.transparent,
        ],
        stops: const [0.0, 0.48, 0.85],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, scrimPaint);
  }

  void _paintConstellation(Canvas canvas, Size size, _ConstellationSpec spec) {
    final pts = spec.stars
        .map((p) => Offset(p.dx * size.width, p.dy * size.height))
        .toList();

    final linePaint = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.34 : 0.30) * opacity)
      ..strokeWidth = 1.05
      ..style = PaintingStyle.stroke;

    for (final (a, b) in spec.edges) {
      if (a < pts.length && b < pts.length) {
        canvas.drawLine(pts[a], pts[b], linePaint);
      }
    }

    // Лёгкие фоновые звёздочки
    final dustPaint = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.22 : 0.18) * opacity);
    final rnd = math.Random(preset.hashCode);
    for (int i = 0; i < 10; i++) {
      final dx = (0.45 + rnd.nextDouble() * 0.52) * size.width;
      final dy = (0.08 + rnd.nextDouble() * 0.84) * size.height;
      canvas.drawCircle(Offset(dx, dy), 0.9 + rnd.nextDouble() * 0.7, dustPaint);
    }

    // Основные звёзды созвездия
    final starPaint = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.85 : 0.78) * opacity);
    final haloPaint = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.22 : 0.18) * opacity)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    for (int i = 0; i < pts.length; i++) {
      final isMain = i == spec.primaryIndex;
      final r = isMain ? 3.2 : 2.0;
      if (isMain) {
        canvas.drawCircle(pts[i], 7.5, haloPaint);
      }
      canvas.drawCircle(pts[i], r, starPaint);
    }
  }

  void _paintCosmicMotif(Canvas canvas, Size size, String key) {
    final stroke = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.34 : 0.28) * opacity)
      ..strokeWidth = 1.1
      ..style = PaintingStyle.stroke;
    final faintStroke = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.18 : 0.15) * opacity)
      ..strokeWidth = 0.9
      ..style = PaintingStyle.stroke;
    final fill = Paint()
      ..color = accent.withValues(alpha: (isDark ? 0.55 : 0.45) * opacity);

    final cx = size.width * 0.78;
    final cy = size.height * 0.50;
    final r = math.min(size.width, size.height) * 0.34;

    switch (key) {
      case 'saturn':
        canvas.drawCircle(Offset(cx, cy), r * 0.55, stroke);
        canvas.save();
        canvas.translate(cx, cy);
        canvas.rotate(-0.35);
        canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: r * 2.5, height: r * 0.75), stroke);
        canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: r * 2.0, height: r * 0.55), faintStroke);
        canvas.restore();
        break;
      case 'eclipse':
        canvas.drawCircle(Offset(cx, cy), r * 0.82, stroke);
        canvas.drawCircle(Offset(cx, cy), r * 1.15, faintStroke);
        canvas.drawCircle(Offset(cx - r * 0.2, cy - r * 0.12), r * 0.72, fill..color = (isDark ? const Color(0xFF12131D) : const Color(0xFFE8E6F0)));
        canvas.drawCircle(Offset(cx + r * 0.76, cy - r * 0.28), 3.0, Paint()..color = accent.withValues(alpha: 0.85 * opacity));
        break;
      case 'moon':
      case 'phases':
        for (int i = -1; i <= 1; i++) {
          final x = cx + i * r * 0.72;
          canvas.drawCircle(Offset(x, cy), r * 0.28, i == 0 ? stroke : faintStroke);
        }
        canvas.drawArc(Rect.fromCircle(center: Offset(cx, cy), radius: r * 0.85), -0.8, 2.5, false, stroke);
        break;
      case 'spiral':
      case 'wormhole':
        final path = Path();
        for (int i = 0; i <= 64; i++) {
          final t = i / 64.0 * 4.2 * math.pi;
          final rr = r * 0.08 + r * 1.05 * (i / 64.0);
          final px = cx + math.cos(t) * rr;
          final py = cy + math.sin(t) * rr * 0.72;
          if (i == 0) {
            path.moveTo(px, py);
          } else {
            path.lineTo(px, py);
          }
        }
        canvas.drawPath(path, stroke);
        canvas.drawCircle(Offset(cx, cy), 3.0, fill);
        break;
      case 'comet':
      case 'meteor':
        for (int i = 0; i < 3; i++) {
          final yOff = (i - 1) * r * 0.48;
          final p1 = Offset(cx + r * 0.7 - i * 10, cy - r * 0.55 + yOff);
          final p2 = Offset(cx - r * 1.1 - i * 8, cy + r * 0.55 + yOff);
          canvas.drawLine(p1, p2, i == 0 ? stroke : faintStroke);
          canvas.drawCircle(p1, i == 0 ? 3.2 : 2.0, fill);
        }
        break;
      case 'horizon':
        canvas.drawArc(
          Rect.fromCenter(center: Offset(cx, size.height * 1.18), width: size.width * 0.9, height: size.height * 1.25),
          math.pi,
          math.pi,
          false,
          stroke,
        );
        canvas.drawCircle(Offset(cx, size.height * 0.46), 3.5, fill);
        canvas.drawCircle(Offset(cx, size.height * 0.46), 10, faintStroke);
        break;
      case 'compass':
      case 'pulsar':
      case 'supernova':
      case 'quasar':
        canvas.drawCircle(Offset(cx, cy), r * 0.85, faintStroke);
        canvas.drawCircle(Offset(cx, cy), r * 0.45, stroke);
        canvas.drawLine(Offset(cx - r * 1.1, cy), Offset(cx + r * 1.1, cy), faintStroke);
        canvas.drawLine(Offset(cx, cy - r * 1.1), Offset(cx, cy + r * 1.1), faintStroke);
        canvas.drawCircle(Offset(cx, cy), 3.2, fill);
        break;
      case 'deepspace':
      case 'gravity':
      case 'station':
      case 'sail':
      case 'observatory':
      case 'binary':
      case 'orbits':
      default:
        canvas.drawCircle(Offset(cx, cy), r * 1.15, faintStroke);
        canvas.drawCircle(Offset(cx, cy), r * 0.72, stroke);
        canvas.drawCircle(Offset(cx, cy), r * 0.30, faintStroke);
        canvas.drawCircle(Offset(cx + r * 0.72 * math.cos(-0.6), cy + r * 0.72 * math.sin(-0.6)), 3.2, fill);
        canvas.drawCircle(Offset(cx + r * 1.15 * math.cos(2.2), cy + r * 1.15 * math.sin(2.2)), 2.2, fill);
        break;
    }
  }

  @override
  bool shouldRepaint(covariant _CoverBackdropPainter old) =>
      old.preset != preset ||
      old.accent != accent ||
      old.isDark != isDark ||
      old.opacity != opacity;
}
