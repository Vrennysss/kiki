import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/dot_card.dart';
import '../widgets/dot_matrix_bg.dart';
import '../widgets/kiki_mascot.dart';
import '../widgets/kiki_modal.dart';
import 'calendar_screen.dart';
import 'lists_screen.dart';
import 'notes_screen.dart';
import 'settings_screen.dart';
import 'today_screen.dart';
import '../widgets/user_avatar.dart';
import 'vault_screen.dart';
import 'wishlists_screen.dart';

class AppShell extends StatefulWidget {
  final AppState appState;

  const AppShell({
    super.key,
    required this.appState,
  });

  @override
  State<AppShell> createState() => _AppShellState();

  static const _titles = [
    'Сегодня',
    'Списки задач',
    'Заметки',
    'Календарь',
    'Вишлисты',
    'Хранилище',
    'Настройки',
  ];

  /// Порядок в боковой панели 1-в-1 с веб-версией `AppShell.tsx` (сохраняя реальные индексы вкладок `AppState`).
  static const List<(int tabIndex, IconData icon, IconData activeIcon, String label, String shortLabel)> _railItems = [
    (0, Icons.wb_sunny_outlined, Icons.wb_sunny_rounded, 'Сегодня', 'Сегодня'),
    (1, Icons.checklist_rounded, Icons.checklist_rtl_rounded, 'Списки задач', 'Списки'),
    (3, Icons.calendar_today_outlined, Icons.calendar_today_rounded, 'Календарь', 'Календ.'),
    (2, Icons.sticky_note_2_outlined, Icons.sticky_note_2_rounded, 'Заметки', 'Заметки'),
    (4, Icons.card_giftcard_outlined, Icons.card_giftcard_rounded, 'Вишлисты', 'Вишлист'),
    (5, Icons.shield_outlined, Icons.shield_rounded, 'Хранилище', 'Сейф'),
  ];

}

class _AppShellState extends State<AppShell> {
  final Map<int, Widget> _builtPages = {};

  AppState get appState => widget.appState;

  Widget _pageFor(int index) {
    return _builtPages.putIfAbsent(index, () {
      switch (index) {
        case 0:
          return TodayScreen(appState: appState);
        case 1:
          return ListsScreen(appState: appState);
        case 2:
          return NotesScreen(appState: appState);
        case 3:
          return CalendarScreen(appState: appState);
        case 4:
          return WishlistsScreen(appState: appState);
        case 5:
          return VaultScreen(appState: appState);
        case 6:
        default:
          return SettingsScreen(appState: appState);
      }
    });
  }

  void _openMoreSheet(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    showKikiModal<void>(
      context,
      maxWidth: 420,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: DotCard(
            accentColor: ext.o1,
            borderRadius: 20,
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Разделы KIKI',
                  style: KikiTheme.tekturStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                    color: ext.ink,
                  ),
                ),
                const SizedBox(height: 10),
                ListTile(
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  leading: Icon(Icons.card_giftcard_rounded, color: spaceAccentByName('rose', ext.isDark)),
                  title: Text('Вишлисты', style: KikiTheme.monoStyle(fontSize: 14, color: ext.ink)),
                  subtitle: Text('Витрина подарков и архив', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    appState.setTab(4);
                  },
                ),
                ListTile(
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  leading: Icon(Icons.shield_outlined, color: spaceAccentByName('mint', ext.isDark)),
                  title: Text('Хранилище', style: KikiTheme.monoStyle(fontSize: 14, color: ext.ink)),
                  subtitle: Text('Бортовой сейф AES-256 и зоны', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    appState.setTab(5);
                  },
                ),
                ListTile(
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  leading: Icon(Icons.settings_outlined, color: ext.o1),
                  title: Text('Настройки', style: KikiTheme.monoStyle(fontSize: 14, color: ext.ink)),
                  subtitle: Text('Профиль, оформление и о программе', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    appState.setTab(6);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _confirmLogout(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Выйти из KIKI?', style: KikiTheme.displayStyle(fontSize: 20)),
        content: const Text('Токен на этом устройстве будет удалён.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Отмена'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Выйти'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await appState.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        final ext = KikiThemeExt.of(context);
        final tabIndex = appState.activeTab.clamp(0, AppShell._titles.length - 1);
        _pageFor(tabIndex);
        final pages = List<Widget>.generate(
          AppShell._titles.length,
          (i) => _builtPages[i] ?? const SizedBox.shrink(),
        );

        return DotMatrixBg(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final isTablet = constraints.maxWidth >= 720;
              if (isTablet) {
                return Scaffold(
                  backgroundColor: Colors.transparent,
                  body: SafeArea(
                    child: Row(
                      children: [
                        _KikiSideRail(
                          appState: appState,
                          selectedTabIndex: tabIndex,
                          onSelect: appState.setTab,
                          onToggleTheme: appState.toggleTheme,
                          onOpenSettings: () => appState.setTab(6),
                          onLogout: () => _confirmLogout(context),
                        ),
                        Expanded(
                          child: IndexedStack(
                            index: tabIndex,
                            children: pages,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }

              return Scaffold(
                backgroundColor: Colors.transparent,
                appBar: AppBar(
                  backgroundColor: ext.railBgTop.withValues(alpha: 0.96),
                  surfaceTintColor: Colors.transparent,
                  elevation: 0,
                  toolbarHeight: 56,
                  bottom: PreferredSize(
                    preferredSize: const Size.fromHeight(1),
                    child: Container(height: 1, color: ext.railLine),
                  ),
                  title: Row(
                    children: [
                      const KikiMascot(size: 38),
                      const SizedBox(width: 10),
                      Text(
                        AppShell._titles[tabIndex],
                        style: KikiTheme.displayStyle(
                          fontSize: 21,
                          color: ext.ink,
                        ),
                      ),
                    ],
                  ),
                  actions: [
                    IconButton(
                      tooltip: ext.isDark ? 'Светлая тема' : 'OLED-тема',
                      onPressed: appState.toggleTheme,
                      icon: Icon(
                        ext.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                        color: ext.o1,
                        size: 20,
                      ),
                    ),
                    IconButton(
                      tooltip: 'Настройки',
                      onPressed: () => appState.setTab(6),
                      icon: Icon(
                        Icons.settings_outlined,
                        color: tabIndex == 6 ? ext.o1 : ext.ink2,
                        size: 20,
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.only(right: 10, left: 2),
                      child: KikiUserAvatar(
                        user: appState.user,
                        api: appState.api,
                        size: 32,
                        octagon: true,
                        activeBorder: tabIndex == 6,
                        tooltip: 'Настройки и профиль',
                        onTap: () => appState.setTab(6),
                      ),
                    ),
                  ],
                ),
                body: IndexedStack(
                  index: tabIndex,
                  children: pages,
                ),
                bottomNavigationBar: _MobileSlantedBottomBar(
                  activeTabIndex: tabIndex,
                  onSelect: (idx) {
                    if (idx == -1) {
                      _openMoreSheet(context);
                    } else {
                      appState.setTab(idx);
                    }
                  },
                ),
              );
            },
          ),
        );
      },
    );
  }
}

/// Боковая панель `.rail` 1-в-1 с `AppShell.tsx` + `global.css` (Вариант A «Скошенные слоты»):
/// - скошенная под 45° подложка (`18px`) с градиентом `railBgTop → railBgMid → railBgBot` и верхним dot-matrix;
/// - внешняя векторная рамка с неоновым кантом `rf-glow` (`--bg-o1`);
/// - свечение KIKI «Чёрная дыра» сверху;
/// - диагональные разделители `.rail-diag` с акцентным штрихом `rd-acc`;
/// - скошенные параллелограммные слоты `.nav-slot` с верхней/нижней подсветкой `sl-hi` и правой кромкой `sl-edge`;
/// - компактные скошенные кнопки темы/палитры/выхода и восьмиугольный аватар пользователя внизу.
class _KikiSideRail extends StatelessWidget {
  final AppState appState;
  final int selectedTabIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenSettings;
  final VoidCallback onLogout;

  const _KikiSideRail({
    required this.appState,
    required this.selectedTabIndex,
    required this.onSelect,
    required this.onToggleTheme,
    required this.onOpenSettings,
    required this.onLogout,
  });

  static const double _railW = 84.0;
  static const double _chamfer = 18.0;
  static const double _slant = 26.0;
  static const double _slotStep = 52.0;

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final items = AppShell._railItems;
    final totalNavH = items.length * _slotStep + _slant;

    return SizedBox(
      width: _railW,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // 1. Скошенная подложка + верхний 168px dot-matrix + внешняя векторная рамка с неоновым свечением
          RepaintBoundary(
            child: CustomPaint(
              painter: _RailPlatePainter(
                ext: ext,
                chamfer: _chamfer,
              ),
            ),
          ),
          // 2. Содержимое панели: KIKI, диагонали, скошенные слоты, футер
          Column(
            children: [
              // Верхняя область KIKI «Чёрная дыра» с радиальным свечением
              SizedBox(
                height: 94,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    IgnorePointer(
                      child: Container(
                        width: 76,
                        height: 76,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: RadialGradient(
                            colors: [
                              ext.o1.withValues(alpha: ext.isDark ? 0.24 : 0.16),
                              ext.o2.withValues(alpha: ext.isDark ? 0.10 : 0.06),
                              Colors.transparent,
                            ],
                          ),
                        ),
                      ),
                    ),
                    const Padding(
                      padding: EdgeInsets.only(top: 6),
                      child: KikiMascot(size: 56),
                    ),
                  ],
                ),
              ),
              // Верхняя диагональ `.rail-diag-top`
              SizedBox(
                width: _railW,
                height: _slant,
                child: CustomPaint(
                  painter: _RailDiagPainter(
                    edgeColor: ext.railEdge,
                    accentColor: ext.o1,
                  ),
                ),
              ),
              // Средняя навигация со скошенными параллелограммными слотами
              Expanded(
                child: LayoutBuilder(
                  builder: (context, box) {
                    final navStack = SizedBox(
                      width: _railW,
                      height: totalNavH,
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: List.generate(items.length, (i) {
                          final (tabIdx, icon, activeIcon, label, shortLabel) = items[i];
                          final active = tabIdx == selectedTabIndex;
                          return Positioned(
                            left: 0,
                            right: 0,
                            top: i * _slotStep,
                            height: _slotStep + _slant,
                            child: _SlantedNavSlot(
                              icon: active ? activeIcon : icon,
                              label: label,
                              shortLabel: shortLabel,
                              active: active,
                              showTopDiv: i == 0,
                              slant: _slant,
                              slotStep: _slotStep,
                              onTap: () => onSelect(tabIdx),
                            ),
                          );
                        }),
                      ),
                    );

                    if (box.maxHeight >= totalNavH) {
                      return Center(child: navStack);
                    }
                    return SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: navStack,
                    );
                  },
                ),
              ),
              // Нижняя диагональ `.rail-diag-bot`
              SizedBox(
                width: _railW,
                height: _slant,
                child: CustomPaint(
                  painter: _RailDiagPainter(
                    edgeColor: ext.railEdge,
                    accentColor: ext.o1,
                  ),
                ),
              ),
              // Нижний футер: компактные скошенные кнопки + восьмиугольный аватар
              Padding(
                padding: const EdgeInsets.fromLTRB(0, 4, 0, 14),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        _RailChamferBtn(
                          size: 32,
                          tooltip: ext.isDark ? 'Светлая тема' : 'OLED-тема',
                          onTap: onToggleTheme,
                          icon: Icon(
                            ext.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                            size: 16,
                            color: ext.o1,
                          ),
                        ),
                        const SizedBox(width: 6),
                        _RailChamferBtn(
                          size: 32,
                          tooltip: 'Настройки',
                          onTap: onOpenSettings,
                          icon: Icon(
                            Icons.settings_outlined,
                            size: 16,
                            color: selectedTabIndex == 6 ? ext.o1 : ext.ink2,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    KikiUserAvatar(
                      user: appState.user,
                      api: appState.api,
                      size: 44,
                      octagon: true,
                      activeBorder: selectedTabIndex == 6,
                      tooltip: appState.user?.displayName.isNotEmpty == true
                          ? '${appState.user!.displayName} · Настройки'
                          : 'Настройки KIKI',
                      onTap: onOpenSettings,
                    ),
                    const SizedBox(height: 6),
                    _RailChamferBtn(
                      size: 30,
                      tooltip: 'Выйти',
                      onTap: onLogout,
                      icon: Icon(Icons.logout_rounded, size: 15, color: ext.ink2),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _RailPlatePainter extends CustomPainter {
  final KikiThemeExt ext;
  final double chamfer;

  const _RailPlatePainter({
    required this.ext,
    required this.chamfer,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final c = chamfer;

    // Форма `.rail-bg-plate`: скошенные правые углы 18px
    final platePath = Path()
      ..moveTo(0, 0)
      ..lineTo(w - c, 0)
      ..lineTo(w, c)
      ..lineTo(w, h - c)
      ..lineTo(w - c, h)
      ..lineTo(0, h)
      ..close();

    // Вертикальный градиент 0% -> 44% -> 100%
    final bgPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [ext.railBgTop, ext.railBgMid, ext.railBgBot],
        stops: const [0.0, 0.44, 1.0],
      ).createShader(Offset.zero & size);
    canvas.drawPath(platePath, bgPaint);

    // Верхний 168px dot-matrix `.rail-dm` с плавным затуханием вниз
    if (ext.dotMatrix != DotMatrixMode.off) {
      canvas.save();
      canvas.clipPath(platePath);
      const dmHeight = 168.0;
      const step = 4.5;
      for (double y = 3; y < dmHeight && y < h; y += step) {
        final fade = (1.0 - (y / dmHeight)).clamp(0.0, 1.0);
        final alpha = 0.24 * fade * fade;
        if (alpha <= 0.01) continue;
        final dotPaint = Paint()..color = ext.o1.withValues(alpha: alpha);
        for (double x = 3; x < w; x += step) {
          canvas.drawCircle(Offset(x, y), 0.95, dotPaint);
        }
      }
      canvas.restore();
    }

    // Внешняя рамка `.rail-frame`
    final framePath = Path()
      ..moveTo(0, 0.75)
      ..lineTo(w - c, 0.75)
      ..lineTo(w - 0.75, c)
      ..lineTo(w - 0.75, h - c)
      ..lineTo(w - c, h - 0.75)
      ..lineTo(0, h - 0.75);
    canvas.drawPath(
      framePath,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = ext.railEdge,
    );

    // Неоновый акцент правой грани `.rf-glow`
    final glowPath = Path()
      ..moveTo(w - c, 0.75)
      ..lineTo(w - 0.75, c)
      ..lineTo(w - 0.75, h - c)
      ..lineTo(w - c, h - 0.75);
    canvas.drawPath(
      glowPath,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.1
        ..color = ext.o1.withValues(alpha: 0.55),
    );
  }

  @override
  bool shouldRepaint(covariant _RailPlatePainter old) =>
      old.ext.isDark != ext.isDark ||
      old.ext.palette.id != ext.palette.id ||
      old.ext.dotMatrix != ext.dotMatrix;
}

class _RailDiagPainter extends CustomPainter {
  final Color edgeColor;
  final Color accentColor;

  const _RailDiagPainter({
    required this.edgeColor,
    required this.accentColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    canvas.drawLine(
      Offset(0, h - 1),
      Offset(w, 1),
      Paint()
        ..color = edgeColor
        ..strokeWidth = 1.4,
    );
    // Правая акцентная треть `.rd-acc`
    canvas.drawLine(
      Offset(w * 0.66, (h - 1) * 0.34 + 0.6),
      Offset(w, 1),
      Paint()
        ..color = accentColor.withValues(alpha: 0.78)
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.square,
    );
  }

  @override
  bool shouldRepaint(covariant _RailDiagPainter old) =>
      old.edgeColor != edgeColor || old.accentColor != accentColor;
}

class _SlantedNavSlot extends StatelessWidget {
  final IconData icon;
  final String label;
  final String shortLabel;
  final bool active;
  final bool showTopDiv;
  final double slant;
  final double slotStep;
  final VoidCallback onTap;

  const _SlantedNavSlot({
    required this.icon,
    required this.label,
    required this.shortLabel,
    required this.active,
    required this.showTopDiv,
    required this.slant,
    required this.slotStep,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final iconColor = active ? ext.kh : ext.ink2;

    return Tooltip(
      message: label,
      child: ClipPath(
        clipper: _ParallelogramSlotClipper(slant: slant, slotStep: slotStep),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            splashColor: ext.o1.withValues(alpha: 0.18),
            highlightColor: ext.o1.withValues(alpha: 0.10),
            child: CustomPaint(
              painter: _SlotLinesPainter(
                ext: ext,
                active: active,
                showTopDiv: showTopDiv,
                slant: slant,
                slotStep: slotStep,
              ),
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(icon, size: 19, color: iconColor),
                    const SizedBox(height: 3),
                    Transform.rotate(
                      angle: -math.atan2(slant, _KikiSideRail._railW),
                      child: Text(
                        shortLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: KikiTheme.monoStyle(
                          fontSize: 9.5,
                          fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                          color: iconColor,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ParallelogramSlotClipper extends CustomClipper<Path> {
  final double slant;
  final double slotStep;

  const _ParallelogramSlotClipper({
    required this.slant,
    required this.slotStep,
  });

  @override
  Path getClip(Size size) {
    return Path()
      ..moveTo(0, slant)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, slotStep)
      ..lineTo(0, size.height)
      ..close();
  }

  @override
  bool shouldReclip(covariant _ParallelogramSlotClipper oldClipper) =>
      oldClipper.slant != slant || oldClipper.slotStep != slotStep;
}

class _SlotLinesPainter extends CustomPainter {
  final KikiThemeExt ext;
  final bool active;
  final bool showTopDiv;
  final double slant;
  final double slotStep;

  const _SlotLinesPainter({
    required this.ext,
    required this.active,
    required this.showTopDiv,
    required this.slant,
    required this.slotStep,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    if (active) {
      final fillRect = Offset.zero & size;
      final fillPaint = Paint()
        ..shader = LinearGradient(
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
          colors: ext.isDark
              ? [ext.o2.withValues(alpha: 0.18), ext.o1.withValues(alpha: 0.34)]
              : [ext.o1.withValues(alpha: 0.16), ext.o1.withValues(alpha: 0.32)],
        ).createShader(fillRect);
      canvas.drawRect(fillRect, fillPaint);
    }

    final divPaint = Paint()
      ..color = ext.railSlotDiv
      ..strokeWidth = 1.15;
    if (showTopDiv) {
      canvas.drawLine(Offset(0, slant), Offset(w, 0), divPaint);
    }
    canvas.drawLine(Offset(0, h), Offset(w, slotStep), divPaint);

    if (active) {
      // Диагональные неоновые подсветки `.sl-hi`
      final hiPaint = Paint()
        ..color = ext.o1.withValues(alpha: 0.90)
        ..strokeWidth = 1.45;
      canvas.drawLine(Offset(0, slant), Offset(w, 0), hiPaint);
      canvas.drawLine(Offset(0, h - 0.5), Offset(w, slotStep - 0.5), hiPaint);

      // Правая вертикальная неоновая кромка `.sl-edge`
      final edgePaint = Paint()
        ..color = ext.o1
        ..strokeWidth = 3.5;
      canvas.drawLine(Offset(w - 1.75, 0.8), Offset(w - 1.75, slotStep - 0.8), edgePaint);
    }
  }

  @override
  bool shouldRepaint(covariant _SlotLinesPainter old) =>
      old.active != active ||
      old.showTopDiv != showTopDiv ||
      old.ext.isDark != ext.isDark ||
      old.ext.palette.id != ext.palette.id;
}

/// Скошенная кнопка `.rail-btn` (срезанные противоположные углы 8px).
class _RailChamferBtn extends StatelessWidget {
  final double size;
  final String tooltip;
  final Widget icon;
  final VoidCallback onTap;

  const _RailChamferBtn({
    required this.size,
    required this.tooltip,
    required this.icon,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final bg = Color.lerp(ext.surface2, ext.o1, 0.12)!;
    final border = ext.o1.withValues(alpha: 0.30);

    return Tooltip(
      message: tooltip,
      child: ClipPath(
        clipper: const _ChamferBtnClipper(cut: 7),
        child: Material(
          color: bg,
          child: InkWell(
            onTap: onTap,
            splashColor: ext.o1.withValues(alpha: 0.22),
            child: CustomPaint(
              painter: _ChamferBtnBorderPainter(cut: 7, color: border),
              child: SizedBox(
                width: size,
                height: size,
                child: Center(child: icon),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ChamferBtnClipper extends CustomClipper<Path> {
  final double cut;

  const _ChamferBtnClipper({required this.cut});

  @override
  Path getClip(Size size) {
    return Path()
      ..moveTo(cut, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height - cut)
      ..lineTo(size.width - cut, size.height)
      ..lineTo(0, size.height)
      ..lineTo(0, cut)
      ..close();
  }

  @override
  bool shouldReclip(covariant _ChamferBtnClipper old) => old.cut != cut;
}

class _ChamferBtnBorderPainter extends CustomPainter {
  final double cut;
  final Color color;

  const _ChamferBtnBorderPainter({required this.cut, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(cut, 0.5)
      ..lineTo(size.width - 0.5, 0.5)
      ..lineTo(size.width - 0.5, size.height - cut)
      ..lineTo(size.width - cut, size.height - 0.5)
      ..lineTo(0.5, size.height - 0.5)
      ..lineTo(0.5, cut)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0
        ..color = color,
    );
  }

  @override
  bool shouldRepaint(covariant _ChamferBtnBorderPainter old) => old.color != color;
}

/// Мобильная нижняя полоса навигации в стиле `@media (max-width: 720px)` `.rail`.
class _MobileSlantedBottomBar extends StatelessWidget {
  final int activeTabIndex;
  final ValueChanged<int> onSelect;

  const _MobileSlantedBottomBar({
    required this.activeTabIndex,
    required this.onSelect,
  });

  static const _items = [
    (0, Icons.wb_sunny_outlined, Icons.wb_sunny_rounded, 'Сегодня'),
    (1, Icons.checklist_rounded, Icons.checklist_rtl_rounded, 'Списки'),
    (3, Icons.calendar_today_outlined, Icons.calendar_today_rounded, 'Календ.'),
    (2, Icons.sticky_note_2_outlined, Icons.sticky_note_2_rounded, 'Заметки'),
    (-1, Icons.grid_view_outlined, Icons.grid_view_rounded, 'Ещё'),
  ];

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [ext.railBgTop, ext.railBgBot],
        ),
        border: Border(top: BorderSide(color: ext.railEdge, width: 1.4)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 60,
          child: Row(
            children: _items.map((item) {
              final (idx, icon, activeIcon, label) = item;
              final active = idx == -1
                  ? (activeTabIndex == 4 || activeTabIndex == 5)
                  : activeTabIndex == idx;

              return Expanded(
                child: InkWell(
                  onTap: () => onSelect(idx),
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: active
                          ? LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                ext.o1.withValues(alpha: 0.28),
                                ext.o2.withValues(alpha: 0.10),
                              ],
                            )
                          : null,
                      border: active
                          ? Border(top: BorderSide(color: ext.o1, width: 2.5))
                          : null,
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          active ? activeIcon : icon,
                          size: 20,
                          color: active ? ext.kh : ext.ink2,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: KikiTheme.monoStyle(
                            fontSize: 10,
                            fontWeight: active ? FontWeight.w600 : FontWeight.w400,
                            color: active ? ext.kh : ext.ink2,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
      ),
    );
  }
}

