import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';
import 'cover_backdrop.dart';

/// Матовая космическая карточка KIKI в стиле «Спокойный космос» (OLED) и «Мягкие сумерки» (Light).
/// Точные параметры из `appearance.css` / `notes.css` / `today.css`:
/// матовая ступенька, `1px` граница, `1px` верхний кант поверх обложки и лёгкая тень отрыва.
class DotCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;
  final BorderRadius? customBorderRadius;
  final Color? accentColor;
  final String? coverPreset;
  final VoidCallback? onTap;
  final bool selected;
  final bool flatSurface;

  const DotCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.borderRadius = 16,
    this.customBorderRadius,
    this.accentColor,
    this.coverPreset,
    this.onTap,
    this.selected = false,
    this.flatSurface = false,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = accentColor ?? ext.o1;
    final radius = customBorderRadius ?? BorderRadius.circular(borderRadius);

    final borderColor = selected
        ? accent.withValues(alpha: ext.isDark ? 0.65 : 0.70)
        : (accentColor != null
            ? Color.lerp(ext.line, accent, ext.isDark ? 0.22 : 0.24)!
            : ext.line);
    final topBevel = ext.topBevel;
    final hasCover = coverPreset != null && coverPreset!.isNotEmpty;

    Widget content = ClipRRect(
      borderRadius: radius,
      child: Stack(
        children: [
          if (hasCover)
            Positioned.fill(
              child: CoverBackdrop(
                preset: coverPreset!,
                accent: accent,
                isDark: ext.isDark,
              ),
            )
          else if (accentColor != null && !flatSurface)
            Positioned.fill(
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: const Alignment(0.85, -0.5),
                      radius: 1.15,
                      colors: [
                        accent.withValues(alpha: ext.isDark ? 0.07 : 0.08),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
            ),
          Padding(padding: padding, child: child),
          // Верхний 1px кант поверх обложки (как `.tile::after` / `.paper::after`).
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            child: IgnorePointer(child: ColoredBox(color: topBevel)),
          ),
        ],
      ),
    );

    if (onTap != null) {
      content = Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: radius,
          splashColor: accent.withValues(alpha: 0.10),
          highlightColor: accent.withValues(alpha: 0.05),
          child: content,
        ),
      );
    }

    final BoxDecoration decoration;
    if (flatSurface) {
      decoration = BoxDecoration(
        color: ext.surface,
        borderRadius: radius,
        border: Border.all(
          color: borderColor,
          width: selected ? 1.4 : 1.0,
        ),
        boxShadow: [
          BoxShadow(
            color: ext.isDark
                ? Colors.black.withValues(alpha: 0.50)
                : const Color(0xFF1A162E).withValues(alpha: 0.09),
            blurRadius: ext.isDark ? 20 : 14,
            offset: const Offset(0, 5),
          ),
        ],
      );
    } else {
      decoration = BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: ext.isDark
              ? const [Color(0xFF141520), Color(0xFF11121C)]
              : const [Color(0xFFEBE9F3), Color(0xFFE4E2EE)],
        ),
        borderRadius: radius,
        border: Border.all(
          color: borderColor,
          width: selected ? 1.4 : 1.0,
        ),
        boxShadow: [
          BoxShadow(
            color: ext.isDark
                ? Colors.black.withValues(alpha: 0.50)
                : const Color(0xFF1A162E).withValues(alpha: 0.09),
            blurRadius: ext.isDark ? 20 : 14,
            offset: const Offset(0, 5),
          ),
        ],
      );
    }

    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      curve: Curves.easeOut,
      decoration: decoration,
      child: content,
    );
  }
}
