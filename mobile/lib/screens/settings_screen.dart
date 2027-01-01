import 'package:material_ui/material_ui.dart';

import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/kiki_mascot.dart';
import '../widgets/user_avatar.dart';

const String kKikiAppVersion = '0.1';
const String kKikiReleaseDate = '01.01.2027';

enum _SettingsTab { profile, appearance, about }

class SettingsScreen extends StatefulWidget {
  final AppState appState;

  const SettingsScreen({
    super.key,
    required this.appState,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  _SettingsTab _tab = _SettingsTab.profile;
  late final TextEditingController _nameCtrl;
  bool _savingName = false;
  String? _nameFeedback;
  bool _nameError = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(
      text: widget.appState.user?.displayName ?? '',
    );
  }

  @override
  void didUpdateWidget(covariant SettingsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final currentName = widget.appState.user?.displayName ?? '';
    if (!_savingName && _nameCtrl.text.isEmpty && currentName.isNotEmpty) {
      _nameCtrl.text = currentName;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveName() async {
    final trimmed = _nameCtrl.text.trim();
    if (trimmed.isEmpty) {
      setState(() {
        _nameError = true;
        _nameFeedback = 'Введите имя';
      });
      return;
    }
    setState(() {
      _savingName = true;
      _nameFeedback = null;
      _nameError = false;
    });
    try {
      await widget.appState.updateProfileName(trimmed);
      if (!mounted) return;
      setState(() {
        _savingName = false;
        _nameError = false;
        _nameFeedback = 'Имя сохранено';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _savingName = false;
        _nameError = true;
        _nameFeedback = e.toString();
      });
    }
  }

  Future<void> _confirmLogout() async {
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
      await widget.appState.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final ext = KikiThemeExt.of(context);

        return LayoutBuilder(
          builder: (context, constraints) {
            final isWide = constraints.maxWidth >= 760;
            final pad = isWide ? 24.0 : 16.0;

            return Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 960),
                child: ListView(
                  padding: EdgeInsets.all(pad),
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Настройки',
                                style: KikiTheme.displayStyle(
                                  fontSize: isWide ? 30 : 25,
                                  color: ext.ink,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Профиль, тема оформления и сведения о приложении',
                                style: KikiTheme.monoStyle(
                                  fontSize: 12.5,
                                  color: ext.ink2,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: KikiSegControl<_SettingsTab>(
                        value: _tab,
                        onChanged: (v) => setState(() => _tab = v),
                        options: const [
                          KikiSegOption(value: _SettingsTab.profile, label: 'Профиль'),
                          KikiSegOption(value: _SettingsTab.appearance, label: 'Оформление'),
                          KikiSegOption(value: _SettingsTab.about, label: 'О программе'),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    if (_tab == _SettingsTab.profile) _buildProfileTab(ext),
                    if (_tab == _SettingsTab.appearance) _buildAppearanceTab(ext),
                    if (_tab == _SettingsTab.about) _buildAboutTab(ext),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildProfileTab(KikiThemeExt ext) {
    final user = widget.appState.user;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DotCard(
          flatSurface: true,
          borderRadius: 16,
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  KikiUserAvatar(
                    user: user,
                    api: widget.appState.api,
                    size: 72,
                    octagon: true,
                  ),
                  const SizedBox(width: 18),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.displayName.isNotEmpty == true
                              ? user!.displayName
                              : 'Пользователь KIKI',
                          style: KikiTheme.tekturStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w600,
                            color: ext.ink,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          user?.email ?? '',
                          style: KikiTheme.monoStyle(
                            fontSize: 13,
                            color: ext.ink2,
                          ),
                        ),
                        if (user?.isAdmin == true) ...[
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 9,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(999),
                              color: ext.o1.withValues(alpha: 0.16),
                              border: Border.all(
                                color: ext.o1.withValues(alpha: 0.36),
                              ),
                            ),
                            child: Text(
                              'Администратор',
                              style: KikiTheme.monoStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: ext.o1,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              Divider(height: 1, color: ext.line),
              const SizedBox(height: 18),
              Text(
                'Отображаемое имя',
                style: KikiTheme.monoStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: ext.ink2,
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _nameCtrl,
                      enabled: !_savingName,
                      textInputAction: TextInputAction.done,
                      onSubmitted: (_) => _saveName(),
                      style: KikiTheme.monoStyle(fontSize: 14, color: ext.ink),
                      decoration: InputDecoration(
                        hintText: 'Ваше имя',
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 11,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(11),
                          borderSide: BorderSide(color: ext.line),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(11),
                          borderSide: BorderSide(color: ext.line),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  KikiMatteButton(
                    label: _savingName ? 'Сохраняю…' : 'Сохранить',
                    height: 44,
                    onPressed: _savingName ? null : _saveName,
                  ),
                ],
              ),
              if (_nameFeedback != null) ...[
                const SizedBox(height: 8),
                Text(
                  _nameFeedback!,
                  style: KikiTheme.monoStyle(
                    fontSize: 12,
                    color: _nameError
                        ? ext.danger
                        : spaceAccentByName('mint', ext.isDark),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        DotCard(
          flatSurface: true,
          borderRadius: 16,
          padding: const EdgeInsets.all(20),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Сессия на устройстве',
                      style: KikiTheme.tekturStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: ext.ink,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      'Завершить текущую сессию и удалить токен с этого устройства',
                      style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 14),
              KikiMatteButton(
                icon: Icon(Icons.logout_rounded, size: 16, color: ext.danger),
                label: 'Выйти',
                accentColor: ext.danger,
                onPressed: _confirmLogout,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAppearanceTab(KikiThemeExt ext) {
    final accent = ext.o1;

    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Тема интерфейса',
            style: KikiTheme.tekturStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w600,
              color: ext.ink,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _SettingsChoiceTile(
                  icon: Icons.dark_mode_rounded,
                  title: 'Спокойный космос',
                  subtitle: 'Глубокий OLED для вечера',
                  selected: widget.appState.isDark,
                  accent: accent,
                  onTap: () {
                    if (!widget.appState.isDark) widget.appState.toggleTheme();
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _SettingsChoiceTile(
                  icon: Icons.light_mode_rounded,
                  title: 'Мягкие сумерки',
                  subtitle: 'Приглушённый дневной режим',
                  selected: !widget.appState.isDark,
                  accent: accent,
                  onTap: () {
                    if (widget.appState.isDark) widget.appState.toggleTheme();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Divider(height: 1, color: ext.line),
          const SizedBox(height: 18),
          Text(
            'Палитра неона',
            style: KikiTheme.tekturStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w600,
              color: ext.ink,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: kKikiPalettes.values.map((p) {
              final isSel = widget.appState.paletteId == p.id;
              final borderCol = isSel ? (ext.isDark ? p.c1 : p.c1l) : ext.line;
              return InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () => widget.appState.setPalette(p.id),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 13,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: isSel
                        ? p.c2.withValues(alpha: ext.isDark ? 0.22 : 0.16)
                        : ext.surface2.withValues(alpha: 0.72),
                    border: Border.all(
                      color: borderCol,
                      width: isSel ? 1.5 : 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 18,
                        height: 18,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: LinearGradient(colors: [p.c1, p.c2]),
                        ),
                      ),
                      const SizedBox(width: 9),
                      Text(
                        p.name,
                        style: KikiTheme.monoStyle(
                          fontSize: 12.5,
                          fontWeight: isSel ? FontWeight.w600 : FontWeight.w400,
                          color: ext.ink,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 20),
          Divider(height: 1, color: ext.line),
          const SizedBox(height: 18),
          Text(
            'Эффект Dot-Matrix',
            style: KikiTheme.tekturStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w600,
              color: ext.ink,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              DotMatrixMode.high,
              DotMatrixMode.low,
              DotMatrixMode.off,
            ].map((mode) {
              final selected = widget.appState.dotMatrix == mode;
              return Expanded(
                child: Padding(
                  padding: EdgeInsets.only(
                    right: mode == DotMatrixMode.off ? 0 : 8,
                  ),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(11),
                    onTap: () => widget.appState.setDotMatrix(mode),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        vertical: 11,
                        horizontal: 10,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(11),
                        color: selected
                            ? Color.lerp(ext.surface2, accent, 0.18)
                            : ext.surface2.withValues(alpha: 0.72),
                        border: Border.all(
                          color: selected
                              ? accent.withValues(alpha: 0.55)
                              : ext.line,
                          width: selected ? 1.3 : 1,
                        ),
                      ),
                      child: Text(
                        dotMatrixLabel(mode),
                        textAlign: TextAlign.center,
                        style: KikiTheme.monoStyle(
                          fontSize: 12.5,
                          fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                          color: selected ? ext.ink : ext.ink2,
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildAboutTab(KikiThemeExt ext) {
    final serverHost = Uri.tryParse(widget.appState.api.baseUrl)?.host ?? 'kiki.orwell-1.ru';

    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.all(22),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const KikiMascot(size: 62),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'KIKI',
                      style: KikiTheme.displayStyle(
                        fontSize: 26,
                        color: ext.ink,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      'Семейный менеджер дел, расписаний, заметок, вишлистов и защищённого хранилища.',
                      style: KikiTheme.monoStyle(
                        fontSize: 12.5,
                        color: ext.ink2,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Divider(height: 1, color: ext.line),
          const SizedBox(height: 16),
          _AboutInfoRow(label: 'Версия', value: kKikiAppVersion, highlight: true),
          _AboutInfoRow(label: 'Дата выпуска', value: kKikiReleaseDate),
          _AboutInfoRow(label: 'Платформа', value: 'Android · Flutter (120 Гц)'),
          _AboutInfoRow(label: 'Сервер', value: serverHost),
          const SizedBox(height: 16),
          Divider(height: 1, color: ext.line),
          const SizedBox(height: 14),
          Text(
            'История версий',
            style: KikiTheme.tekturStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w600,
              color: ext.ink,
            ),
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              color: ext.isDark
                  ? ext.surface2.withValues(alpha: 0.56)
                  : const Color(0xFFDCD9E7),
              border: Border.all(color: ext.line),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      'v$kKikiAppVersion',
                      style: KikiTheme.tekturStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                        color: ext.o1,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      kKikiReleaseDate,
                      style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Первый нативный релиз KIKI для Android: стиль «Спокойный космос» и «Мягкие сумерки», 120 Гц, экраны Сегодня, Списки задач, Календарь, Заметки, Вишлисты, Хранилище и Настройки.',
                  style: KikiTheme.monoStyle(
                    fontSize: 12,
                    color: ext.ink2,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SettingsChoiceTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final Color accent;
  final VoidCallback onTap;

  const _SettingsChoiceTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.accent,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: selected
              ? Color.lerp(ext.surface2, accent, 0.16)
              : ext.surface2.withValues(alpha: 0.72),
          border: Border.all(
            color: selected ? accent.withValues(alpha: 0.55) : ext.line,
            width: selected ? 1.4 : 1,
          ),
        ),
        child: Row(
          children: [
            Icon(icon, size: 20, color: selected ? accent : ext.ink2),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: KikiTheme.tekturStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: ext.ink,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: KikiTheme.monoStyle(fontSize: 11, color: ext.ink2),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AboutInfoRow extends StatelessWidget {
  final String label;
  final String value;
  final bool highlight;

  const _AboutInfoRow({
    required this.label,
    required this.value,
    this.highlight = false,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Text(
            label,
            style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
          ),
          const Spacer(),
          Text(
            value,
            style: KikiTheme.monoStyle(
              fontSize: 13,
              fontWeight: highlight ? FontWeight.w700 : FontWeight.w500,
              color: highlight ? ext.o1 : ext.ink,
            ),
          ),
        ],
      ),
    );
  }
}
