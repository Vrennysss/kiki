import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

/// Элемент сегментированного переключателя `KikiSegControl`.
class KikiSegOption<T> {
  final T value;
  final String label;
  final int? count;

  const KikiSegOption({
    required this.value,
    required this.label,
    this.count,
  });
}

/// Единый сегментированный переключатель `.seg` из `glass.css` / `notes.css`:
/// матовая подложка `12px`, `1px` граница, активная пластина `9px` с мягкой акцентной тонировкой.
class KikiSegControl<T> extends StatelessWidget {
  final T value;
  final List<KikiSegOption<T>> options;
  final ValueChanged<T> onChanged;
  final Color? accentColor;
  final bool dense;

  const KikiSegControl({
    super.key,
    required this.value,
    required this.options,
    required this.onChanged,
    this.accentColor,
    this.dense = false,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = accentColor ?? ext.o1;

    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: ext.isDark
            ? ext.surface2.withValues(alpha: 0.78)
            : ext.surface2,
        border: Border.all(color: ext.line, width: 1),
      ),
      child: Wrap(
        spacing: 3,
        runSpacing: 3,
        children: options.map((opt) {
          final selected = opt.value == value;
          final activeBg = ext.isDark
              ? Color.lerp(const Color(0xFF141522), accent, 0.18)!
              : const Color(0xFFEAE8F2);
          final activeBorder = ext.isDark
              ? accent.withValues(alpha: 0.38)
              : Colors.white.withValues(alpha: 0.75);

          return InkWell(
            borderRadius: BorderRadius.circular(9),
            onTap: () => onChanged(opt.value),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              curve: Curves.easeOut,
              padding: EdgeInsets.symmetric(
                horizontal: dense ? 10 : 12,
                vertical: dense ? 5.5 : 7,
              ),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(9),
                color: selected ? activeBg : Colors.transparent,
                border: selected
                    ? Border.all(color: activeBorder, width: 1)
                    : Border.all(color: Colors.transparent, width: 1),
                boxShadow: selected && !ext.isDark
                    ? [
                        BoxShadow(
                          color: const Color(0xFF28145A).withValues(alpha: 0.12),
                          blurRadius: 6,
                          offset: const Offset(0, 2),
                        ),
                      ]
                    : null,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    opt.label,
                    style: KikiTheme.monoStyle(
                      fontSize: dense ? 12 : 12.5,
                      fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                      color: selected ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
                    ),
                  ),
                  if (opt.count != null) ...[
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        color: selected
                            ? accent.withValues(alpha: ext.isDark ? 0.28 : 0.24)
                            : ext.ink.withValues(alpha: 0.08),
                      ),
                      child: Text(
                        '${opt.count}',
                        style: KikiTheme.displayStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: selected
                              ? (ext.isDark ? accent : ext.ink)
                              : ext.ink2,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

/// Единая матовая кнопка KIKI (`.btn` из `glass.css`): `11px` радиус, `1px` граница,
/// `1px` верхний кант и мягкая акцентная тонировка без кислотного свечения.
class KikiMatteButton extends StatelessWidget {
  final Widget? icon;
  final String? label;
  final VoidCallback? onPressed;
  final Color? accentColor;
  final bool ghost;
  final double height;
  final double? width;
  final double borderRadius;
  final String? tooltip;

  const KikiMatteButton({
    super.key,
    this.icon,
    this.label,
    required this.onPressed,
    this.accentColor,
    this.ghost = false,
    this.height = 38,
    this.width,
    this.borderRadius = 11,
    this.tooltip,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = accentColor ?? ext.o1;
    final disabled = onPressed == null;

    final bg = ghost
        ? ext.surface
        : (ext.isDark
            ? Color.lerp(const Color(0xFF12131D), accent, 0.18)!
            : Color.lerp(const Color(0xFFE8E6F0), accent, 0.20)!);
    final border = ghost
        ? ext.line
        : accent.withValues(alpha: ext.isDark ? 0.44 : 0.46);
    final fg = ghost
        ? ext.ink
        : (ext.isDark ? const Color(0xFFF4F1FF) : const Color(0xFF1C192B));

    Widget btn = Opacity(
      opacity: disabled ? 0.48 : 1.0,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onPressed,
          borderRadius: BorderRadius.circular(borderRadius),
          splashColor: accent.withValues(alpha: 0.14),
          child: Container(
            width: width,
            height: height,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(borderRadius),
              color: bg,
              border: Border.all(color: border, width: 1),
              boxShadow: disabled
                  ? null
                  : [
                      BoxShadow(
                        color: ext.isDark
                            ? (ghost
                                ? Colors.black.withValues(alpha: 0.32)
                                : accent.withValues(alpha: 0.18))
                            : const Color(0xFF1A162E).withValues(alpha: 0.08),
                        blurRadius: ghost ? 8 : 12,
                        offset: const Offset(0, 3),
                      ),
                    ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(borderRadius - 1),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Positioned(
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 1,
                    child: IgnorePointer(
                      child: ColoredBox(
                        color: ext.isDark
                            ? Colors.white.withValues(alpha: ghost ? 0.08 : 0.13)
                            : Colors.white.withValues(alpha: 0.65),
                      ),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.symmetric(
                      horizontal: label == null ? 0 : 14,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (icon != null)
                          IconTheme(
                            data: IconThemeData(color: fg, size: 17),
                            child: icon!,
                          ),
                        if (icon != null && label != null)
                          const SizedBox(width: 7),
                        if (label != null)
                          Text(
                            label!,
                            style: KikiTheme.monoStyle(
                              fontSize: 13,
                              fontWeight: ghost ? FontWeight.w500 : FontWeight.w600,
                              color: fg,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    if (tooltip != null) {
      btn = Tooltip(message: tooltip!, child: btn);
    }
    return btn;
  }
}

/// Компактная кнопка `+` (24×24 как `.sec-add-btn` в «Сегодня»).
class KikiMiniAddButton extends StatelessWidget {
  final VoidCallback onPressed;
  final String tooltip;
  final double size;

  const KikiMiniAddButton({
    super.key,
    required this.onPressed,
    required this.tooltip,
    this.size = 24,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Tooltip(
      message: tooltip,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onPressed,
          borderRadius: BorderRadius.circular(6),
          child: Container(
            width: size,
            height: size,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(6),
              color: ext.surface2.withValues(alpha: ext.isDark ? 0.68 : 0.90),
              border: Border.all(color: ext.line, width: 1),
            ),
            child: Icon(Icons.add_rounded, size: size * 0.64, color: ext.ink2),
          ),
        ),
      ),
    );
  }
}

/// Тихая текстовая ссылка без рамки (`.sec-action` / `.cal-quiet`).
class KikiQuietLink extends StatelessWidget {
  final String label;
  final Widget? leading;
  final bool showArrow;
  final VoidCallback onTap;

  const KikiQuietLink({
    super.key,
    required this.label,
    this.leading,
    this.showArrow = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (leading != null) ...[
                leading!,
                const SizedBox(width: 5),
              ],
              Text(
                label,
                style: KikiTheme.monoStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                  color: ext.ink2,
                ),
              ),
              if (showArrow) ...[
                const SizedBox(width: 4),
                Text(
                  '→',
                  style: KikiTheme.monoStyle(
                    fontSize: 12,
                    color: ext.ink2.withValues(alpha: 0.72),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Бесшовная dot-matrix заливка многодневных периодов / отпусков (4×4px точки, 0.85px радиус),
/// 1-в-1 соответствующая `.mcal-span-band` в `today.css` и `.msp` в `calendar.css`.
class DotMatrixSpanBg extends StatelessWidget {
  final Color color;
  final bool isDark;
  final bool roundLeft;
  final bool roundRight;
  final double radius;

  const DotMatrixSpanBg({
    super.key,
    required this.color,
    required this.isDark,
    this.roundLeft = true,
    this.roundRight = true,
    this.radius = 8,
  });

  @override
  Widget build(BuildContext context) {
    final br = BorderRadius.horizontal(
      left: roundLeft ? Radius.circular(radius) : Radius.zero,
      right: roundRight ? Radius.circular(radius) : Radius.zero,
    );
    final borderCol = color.withValues(alpha: isDark ? 0.22 : 0.30);
    final fillCol = color.withValues(alpha: isDark ? 0.08 : 0.13);

    return ClipRRect(
      borderRadius: br,
      child: CustomPaint(
        painter: _DotMatrixSpanPainter(
          fillColor: fillCol,
          dotColor: color.withValues(alpha: isDark ? 0.24 : 0.32),
          borderColor: borderCol,
          roundLeft: roundLeft,
          roundRight: roundRight,
          radius: radius,
        ),
        child: const SizedBox.expand(),
      ),
    );
  }
}

class _DotMatrixSpanPainter extends CustomPainter {
  final Color fillColor;
  final Color dotColor;
  final Color borderColor;
  final bool roundLeft;
  final bool roundRight;
  final double radius;

  const _DotMatrixSpanPainter({
    required this.fillColor,
    required this.dotColor,
    required this.borderColor,
    required this.roundLeft,
    required this.roundRight,
    required this.radius,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(rect, Paint()..color = fillColor);

    // 4×4px точечная матрица
    const step = 4.0;
    final dotPaint = Paint()..color = dotColor;
    for (double y = 2.0; y < size.height; y += step) {
      for (double x = 2.0; x < size.width; x += step) {
        canvas.drawCircle(Offset(x, y), 0.85, dotPaint);
      }
    }

    // Тонкая 1px граница сверху/снизу (и по краям начала/конца полосы)
    final bPaint = Paint()
      ..color = borderColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    if (roundLeft && roundRight) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect.deflate(0.5), Radius.circular(radius)),
        bPaint,
      );
    } else {
      canvas.drawLine(const Offset(0, 0.5), Offset(size.width, 0.5), bPaint);
      canvas.drawLine(
        Offset(0, size.height - 0.5),
        Offset(size.width, size.height - 0.5),
        bPaint,
      );
      if (roundLeft) {
        canvas.drawLine(const Offset(0.5, 0), Offset(0.5, size.height), bPaint);
      }
      if (roundRight) {
        canvas.drawLine(
          Offset(size.width - 0.5, 0),
          Offset(size.width - 0.5, size.height),
          bPaint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotMatrixSpanPainter old) =>
      old.fillColor != fillColor ||
      old.dotColor != dotColor ||
      old.borderColor != borderColor ||
      old.roundLeft != roundLeft ||
      old.roundRight != roundRight;
}
