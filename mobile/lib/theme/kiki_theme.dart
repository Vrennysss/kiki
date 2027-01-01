import 'package:material_ui/material_ui.dart';

enum KikiPaletteId { oled, led, cyber, gargantua, uv }

enum DotMatrixMode { off, low, high }

enum SpaceColorId { lilac, mint, peach, sky, butter, rose }

class KikiPalette {
  final KikiPaletteId id;
  final String name;
  final Color c1;
  final Color c2;
  final Color kd;
  final Color kh;
  final Color c1l;
  final Color c2l;

  const KikiPalette({
    required this.id,
    required this.name,
    required this.c1,
    required this.c2,
    required this.kd,
    required this.kh,
    required this.c1l,
    required this.c2l,
  });
}

class SpaceColorSpec {
  final SpaceColorId id;
  final String keyName;
  final String label;
  final Color color;

  const SpaceColorSpec({
    required this.id,
    required this.keyName,
    required this.label,
    required this.color,
  });
}

/// Палитры, 1-в-1 синхронизированные с `background.css` (`--bg-k1..k2l`).
const Map<KikiPaletteId, KikiPalette> kKikiPalettes = {
  KikiPaletteId.oled: KikiPalette(
    id: KikiPaletteId.oled,
    name: 'Сирень OLED',
    c1: Color(0xFFD5C6FA),
    c2: Color(0xFF9F85FF),
    kd: Color(0xFF5D3AE8),
    kh: Color(0xFFF5F0FF),
    c1l: Color(0xFF7E57F2),
    c2l: Color(0xFF5532CC),
  ),
  KikiPaletteId.led: KikiPalette(
    id: KikiPaletteId.led,
    name: 'Тёплый LED',
    c1: Color(0xFFFFF4E0),
    c2: Color(0xFFFF9E57),
    kd: Color(0xFFD8621E),
    kh: Color(0xFFFFFDF8),
    c1l: Color(0xFFC96A1B),
    c2l: Color(0xFF9E470D),
  ),
  KikiPaletteId.cyber: KikiPalette(
    id: KikiPaletteId.cyber,
    name: 'Кибер-неон',
    c1: Color(0xFF7DF9FF),
    c2: Color(0xFFC77DFF),
    kd: Color(0xFF00A8CC),
    kh: Color(0xFFE8FFFF),
    c1l: Color(0xFF0093B5),
    c2l: Color(0xFF8B3DFF),
  ),
  KikiPaletteId.gargantua: KikiPalette(
    id: KikiPaletteId.gargantua,
    name: 'Гаргантюа',
    c1: Color(0xFFFFB86C),
    c2: Color(0xFFFF6FB5),
    kd: Color(0xFFFF5E3A),
    kh: Color(0xFFFFF2DF),
    c1l: Color(0xFFDC7619),
    c2l: Color(0xFFD63384),
  ),
  KikiPaletteId.uv: KikiPalette(
    id: KikiPaletteId.uv,
    name: 'Ультрафиолет',
    c1: Color(0xFFB388FF),
    c2: Color(0xFFFF5CA8),
    kd: Color(0xFF7928E8),
    kh: Color(0xFFFCE8FF),
    c1l: Color(0xFF7B3FE4),
    c2l: Color(0xFFD81B7A),
  ),
};

const List<SpaceColorSpec> kSpaceColors = [
  SpaceColorSpec(
    id: SpaceColorId.lilac,
    keyName: 'lilac',
    label: 'Сирень',
    color: Color(0xFFD5C6FA),
  ),
  SpaceColorSpec(
    id: SpaceColorId.mint,
    keyName: 'mint',
    label: 'Мята',
    color: Color(0xFFB7EAD3),
  ),
  SpaceColorSpec(
    id: SpaceColorId.peach,
    keyName: 'peach',
    label: 'Персик',
    color: Color(0xFFFFCDBA),
  ),
  SpaceColorSpec(
    id: SpaceColorId.sky,
    keyName: 'sky',
    label: 'Небо',
    color: Color(0xFFBADFFA),
  ),
  SpaceColorSpec(
    id: SpaceColorId.butter,
    keyName: 'butter',
    label: 'Лимон',
    color: Color(0xFFFFEBA3),
  ),
  SpaceColorSpec(
    id: SpaceColorId.rose,
    keyName: 'rose',
    label: 'Роза',
    color: Color(0xFFF8C3D9),
  ),
];

Color spaceColorByName(String? name) {
  for (final spec in kSpaceColors) {
    if (spec.keyName == name) return spec.color;
  }
  return kSpaceColors.first.color;
}

/// Чистые разнесённые акцентные цвета «Спокойного космоса» (OLED) и «Мягких сумерек» (Light).
Color spaceAccentByName(String? name, bool isDark) {
  switch (name) {
    case 'mint':
      return isDark ? const Color(0xFF34D399) : const Color(0xFF059669);
    case 'sky':
      return isDark ? const Color(0xFF38BDF8) : const Color(0xFF0284C7);
    case 'peach':
      return isDark ? const Color(0xFFFB923C) : const Color(0xFFEA580C);
    case 'butter':
      return isDark ? const Color(0xFFFACC15) : const Color(0xFFCA8A04);
    case 'rose':
      return isDark ? const Color(0xFFF472B6) : const Color(0xFFDB2777);
    case 'lilac':
    default:
      return isDark ? const Color(0xFFA78BFA) : const Color(0xFF7C3AED);
  }
}

KikiPaletteId parsePaletteId(String? raw) {
  for (final id in KikiPaletteId.values) {
    if (id.name == raw) return id;
  }
  return KikiPaletteId.oled;
}

DotMatrixMode parseDotMatrixMode(String? raw) {
  for (final mode in DotMatrixMode.values) {
    if (mode.name == raw) return mode;
  }
  return DotMatrixMode.high;
}

String dotMatrixLabel(DotMatrixMode mode) {
  switch (mode) {
    case DotMatrixMode.high:
      return 'Выразительно';
    case DotMatrixMode.low:
      return 'Тонко';
    case DotMatrixMode.off:
      return 'Выкл';
  }
}

class KikiThemeExt extends ThemeExtension<KikiThemeExt> {
  final bool isDark;
  final KikiPalette palette;
  final DotMatrixMode dotMatrix;
  final Color bg;
  final Color surface;
  final Color surface2;
  final Color ink;
  final Color ink2;
  final Color line;
  final Color danger;

  const KikiThemeExt({
    required this.isDark,
    required this.palette,
    required this.dotMatrix,
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.ink,
    required this.ink2,
    required this.line,
    required this.danger,
  });

  /// Активный неоновый акцент `--bg-o1` (OLED: `c1`, Light: `c1l`).
  Color get o1 => isDark ? palette.c1 : palette.c1l;

  /// Вторичный акцент `--bg-o2` (OLED: `c2`, Light: `c2l`).
  Color get o2 => isDark ? palette.c2 : palette.c2l;

  /// Подсветка активного текста/иконки `--bg-kh` на OLED или `ink` на светлой теме.
  Color get kh => isDark ? palette.kh : ink;

  /// Верхний 1px кант матовых пластин (`glass-edge`).
  Color get topBevel => isDark
      ? Colors.white.withValues(alpha: 0.11)
      : Colors.white.withValues(alpha: 0.65);

  /// Цвета боковой панели `.rail` 1-в-1 из `global.css`.
  Color get railBgTop => isDark
      ? Color.lerp(const Color(0xFF080712), palette.c2, 0.13)!
      : Color.lerp(const Color(0xFFD2CEE0), o1, 0.08)!;

  Color get railBgMid =>
      isDark ? const Color(0xFF07060F) : const Color(0xFFCDC9DB);

  Color get railBgBot => isDark
      ? Color.lerp(const Color(0xFF06050D), palette.kd, 0.11)!
      : Color.lerp(const Color(0xFFC5C0D5), o1, 0.06)!;

  Color get railLine => isDark
      ? Color.lerp(const Color(0x14FFFFFF), o1, 0.24)!
      : Color.lerp(const Color(0x3D201C34), o1, 0.22)!;

  Color get railEdge => isDark
      ? Color.lerp(const Color(0x24FFFFFF), o1, 0.52)!
      : Color.lerp(const Color(0x52201C34), o1, 0.38)!;

  Color get railSlotDiv => isDark
      ? Color.lerp(const Color(0x14FFFFFF), o1, 0.20)!
      : Color.lerp(const Color(0x33201C34), o1, 0.16)!;

  static KikiThemeExt of(BuildContext context) {
    final ext = Theme.of(context).extension<KikiThemeExt>();
    if (ext != null) return ext;
    return KikiTheme.extFor(
      isDark: Theme.of(context).brightness == Brightness.dark,
      palette: kKikiPalettes[KikiPaletteId.oled]!,
      dotMatrix: DotMatrixMode.high,
    );
  }

  @override
  KikiThemeExt copyWith({
    bool? isDark,
    KikiPalette? palette,
    DotMatrixMode? dotMatrix,
    Color? bg,
    Color? surface,
    Color? surface2,
    Color? ink,
    Color? ink2,
    Color? line,
    Color? danger,
  }) {
    return KikiThemeExt(
      isDark: isDark ?? this.isDark,
      palette: palette ?? this.palette,
      dotMatrix: dotMatrix ?? this.dotMatrix,
      bg: bg ?? this.bg,
      surface: surface ?? this.surface,
      surface2: surface2 ?? this.surface2,
      ink: ink ?? this.ink,
      ink2: ink2 ?? this.ink2,
      line: line ?? this.line,
      danger: danger ?? this.danger,
    );
  }

  @override
  KikiThemeExt lerp(ThemeExtension<KikiThemeExt>? other, double t) {
    if (other is! KikiThemeExt) return this;
    return KikiThemeExt(
      isDark: t < 0.5 ? isDark : other.isDark,
      palette: t < 0.5 ? palette : other.palette,
      dotMatrix: t < 0.5 ? dotMatrix : other.dotMatrix,
      bg: Color.lerp(bg, other.bg, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surface2: Color.lerp(surface2, other.surface2, t)!,
      ink: Color.lerp(ink, other.ink, t)!,
      ink2: Color.lerp(ink2, other.ink2, t)!,
      line: Color.lerp(line, other.line, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
    );
  }
}

class KikiTheme {
  /// «Спокойный космос» (OLED) и «Мягкие сумерки» (Light).
  static KikiThemeExt extFor({
    required bool isDark,
    required KikiPalette palette,
    required DotMatrixMode dotMatrix,
  }) {
    if (isDark) {
      return KikiThemeExt(
        isDark: true,
        palette: palette,
        dotMatrix: dotMatrix,
        bg: const Color(0xFF000000),
        surface: const Color(0xFF12131D),
        surface2: const Color(0xFF1A1B28),
        ink: const Color(0xFFF3EFF7),
        ink2: const Color(0xFFA09AB2),
        line: const Color(0x29E2DEF8),
        danger: const Color(0xFFF27488),
      );
    }
    return KikiThemeExt(
      isDark: false,
      palette: palette,
      dotMatrix: dotMatrix,
      bg: const Color(0xFFD8D6E2),
      surface: const Color(0xFFE8E6F0),
      surface2: const Color(0xFFDCD9E7),
      ink: const Color(0xFF1C192B),
      ink2: const Color(0xFF56506E),
      line: const Color(0x33201C34),
      danger: const Color(0xFFC42748),
    );
  }

  static TextStyle displayStyle({
    double fontSize = 24,
    FontWeight fontWeight = FontWeight.w600,
    Color? color,
    double letterSpacing = 0.25,
    double? height,
  }) {
    return TextStyle(
      fontFamily: 'PixelifySans',
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static TextStyle tekturStyle({
    double fontSize = 18,
    FontWeight fontWeight = FontWeight.w500,
    Color? color,
    double letterSpacing = 0.25,
    double? height,
  }) {
    return TextStyle(
      fontFamily: 'Tektur',
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
    );
  }

  static TextStyle monoStyle({
    double fontSize = 13.5,
    FontWeight fontWeight = FontWeight.w400,
    Color? color,
    double letterSpacing = -0.2,
    double? height,
    TextDecoration? decoration,
  }) {
    return TextStyle(
      fontFamily: 'JetBrainsMono',
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
      decoration: decoration,
    );
  }

  static ThemeData build({
    required bool isDark,
    required KikiPaletteId paletteId,
    required DotMatrixMode dotMatrix,
  }) {
    final palette = kKikiPalettes[paletteId] ?? kKikiPalettes[KikiPaletteId.oled]!;
    final ext = extFor(isDark: isDark, palette: palette, dotMatrix: dotMatrix);

    final textTheme = TextTheme(
      displayLarge: displayStyle(fontSize: 34, color: ext.ink),
      displayMedium: displayStyle(fontSize: 28, color: ext.ink),
      displaySmall: displayStyle(fontSize: 24, color: ext.ink),
      headlineLarge: displayStyle(fontSize: 26, color: ext.ink),
      headlineMedium: tekturStyle(fontSize: 21, fontWeight: FontWeight.w600, color: ext.ink),
      headlineSmall: tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink),
      titleLarge: tekturStyle(fontSize: 17, fontWeight: FontWeight.w600, color: ext.ink),
      titleMedium: monoStyle(fontSize: 15, fontWeight: FontWeight.w600, color: ext.ink),
      titleSmall: monoStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: ext.ink),
      bodyLarge: monoStyle(fontSize: 14.5, color: ext.ink),
      bodyMedium: monoStyle(fontSize: 13.5, color: ext.ink),
      bodySmall: monoStyle(fontSize: 12, color: ext.ink2),
      labelLarge: monoStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: ext.ink),
      labelMedium: monoStyle(fontSize: 12, fontWeight: FontWeight.w500, color: ext.ink2),
      labelSmall: monoStyle(fontSize: 11, fontWeight: FontWeight.w500, color: ext.ink2),
    );

    final o1 = ext.o1;
    // Матовая кнопка `.btn` из glass.css: мягкая акцентная тонировка без кислотного свечения.
    final btnBg = isDark
        ? Color.lerp(const Color(0xFF12131D), o1, 0.18)!
        : Color.lerp(const Color(0xFFE8E6F0), palette.c1l, 0.20)!;
    final btnBgHover = isDark
        ? Color.lerp(const Color(0xFF12131D), o1, 0.26)!
        : Color.lerp(const Color(0xFFE8E6F0), palette.c1l, 0.28)!;
    final btnFg = isDark ? const Color(0xFFF4F1FF) : const Color(0xFF1C192B);
    final btnBorder = o1.withValues(alpha: isDark ? 0.44 : 0.45);

    final chipSelectedBg = isDark
        ? Color.lerp(const Color(0xFF1A1B28), o1, 0.18)!
        : Color.lerp(const Color(0xFFDCD9E7), palette.c1l, 0.18)!;

    final colorScheme = ColorScheme(
      brightness: isDark ? Brightness.dark : Brightness.light,
      primary: o1,
      onPrimary: btnFg,
      secondary: ext.o2,
      onSecondary: btnFg,
      error: ext.danger,
      onError: Colors.white,
      surface: ext.surface,
      onSurface: ext.ink,
      surfaceContainerHighest: ext.surface2,
      outline: ext.line,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: isDark ? Brightness.dark : Brightness.light,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: Colors.transparent,
      textTheme: textTheme,
      extensions: [ext],
      dividerColor: ext.line,
      scrollbarTheme: ScrollbarThemeData(
        thickness: const WidgetStatePropertyAll(6),
        radius: const Radius.circular(999),
        crossAxisMargin: 2,
        mainAxisMargin: 4,
        thumbColor: WidgetStateProperty.resolveWith((states) {
          final active = states.contains(WidgetState.hovered) ||
              states.contains(WidgetState.dragged);
          if (isDark) {
            return o1.withValues(alpha: active ? 0.62 : 0.36);
          }
          return const Color(0xFF3A3452).withValues(alpha: active ? 0.50 : 0.30);
        }),
        trackColor: WidgetStatePropertyAll(
          isDark ? Colors.white.withValues(alpha: 0.04) : Colors.transparent,
        ),
        trackBorderColor: const WidgetStatePropertyAll(Colors.transparent),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: ext.surface2,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: ext.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: ext.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: o1.withValues(alpha: 0.68), width: 1.4),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: ext.danger),
        ),
        hintStyle: monoStyle(fontSize: 13.5, color: ext.ink2.withValues(alpha: 0.85)),
        labelStyle: monoStyle(fontSize: 13, color: ext.ink2),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: ButtonStyle(
          elevation: const WidgetStatePropertyAll(0),
          minimumSize: const WidgetStatePropertyAll(Size(0, 40)),
          padding: const WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          ),
          textStyle: WidgetStatePropertyAll(
            monoStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
          ),
          backgroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) {
              return btnBg.withValues(alpha: 0.45);
            }
            if (states.contains(WidgetState.hovered) ||
                states.contains(WidgetState.pressed)) {
              return btnBgHover;
            }
            return btnBg;
          }),
          foregroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) {
              return btnFg.withValues(alpha: 0.5);
            }
            return btnFg;
          }),
          side: WidgetStateProperty.resolveWith((states) {
            final hover = states.contains(WidgetState.hovered) ||
                states.contains(WidgetState.pressed);
            return BorderSide(
              color: hover ? o1.withValues(alpha: 0.64) : btnBorder,
              width: 1,
            );
          }),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: ButtonStyle(
          elevation: const WidgetStatePropertyAll(0),
          minimumSize: const WidgetStatePropertyAll(Size(0, 40)),
          padding: const WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          ),
          textStyle: WidgetStatePropertyAll(
            monoStyle(fontSize: 13, fontWeight: FontWeight.w500),
          ),
          backgroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.hovered) ||
                states.contains(WidgetState.pressed)) {
              return ext.surface2;
            }
            return ext.surface;
          }),
          foregroundColor: WidgetStatePropertyAll(ext.ink),
          side: WidgetStateProperty.resolveWith((states) {
            final hover = states.contains(WidgetState.hovered);
            return BorderSide(
              color: hover
                  ? (isDark
                      ? const Color(0x47E2DEF8)
                      : const Color(0x52201C34))
                  : ext.line,
              width: 1,
            );
          }),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: ButtonStyle(
          foregroundColor: WidgetStatePropertyAll(ext.ink2),
          overlayColor: WidgetStatePropertyAll(ext.ink.withValues(alpha: 0.06)),
          textStyle: WidgetStatePropertyAll(
            monoStyle(fontSize: 13, fontWeight: FontWeight.w500),
          ),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: ext.surface2,
        selectedColor: chipSelectedBg,
        disabledColor: ext.surface2.withValues(alpha: 0.5),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        pressElevation: 0,
        showCheckmark: false,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        labelPadding: const EdgeInsets.symmetric(horizontal: 2),
        labelStyle: monoStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: ext.ink2),
        secondaryLabelStyle: monoStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: ext.ink),
        side: WidgetStateBorderSide.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return BorderSide(color: o1.withValues(alpha: 0.50), width: 1);
          }
          return BorderSide(color: ext.line, width: 1);
        }),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: isDark ? const Color(0xFF1A1B28) : const Color(0xFF1C192B),
        contentTextStyle: monoStyle(fontSize: 13, color: const Color(0xFFF3EFF7)),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: ext.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: ext.line),
        ),
      ),
    );
  }
}
