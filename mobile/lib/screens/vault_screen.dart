import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/kiki_modal.dart';
import '../widgets/led_progress.dart';
import '../widgets/vault_icons.dart';

class VaultScreen extends StatefulWidget {
  final AppState appState;

  const VaultScreen({super.key, required this.appState});

  @override
  State<VaultScreen> createState() => _VaultScreenState();
}

class _VaultScreenState extends State<VaultScreen> {
  String _tab = 'files'; // files | zones
  bool _loading = true;
  String? _error;

  List<VaultFileItem> _files = const [];
  List<VaultGroup> _groups = const [];
  VaultQuota _quota = const VaultQuota(used: 0, limit: 2147483648, maxFile: 52428800);
  int? _selectedGroupId; // null = все, -1 = без группы
  final _searchCtrl = TextEditingController();

  List<VaultZone> _zones = const [];
  VaultZone? _selectedZone;
  List<VaultFileItem> _zoneFiles = const [];
  bool _zoneLoading = false;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final api = widget.appState.api;
      final filesFuture = api.getVaultFiles();
      final groupsFuture = api.getVaultGroups().catchError((_) => <VaultGroup>[]);
      final zonesFuture = api.getVaultZones().catchError((_) => <VaultZone>[]);

      final filesRes = await filesFuture;
      final groups = await groupsFuture;
      final zones = await zonesFuture;

      if (!mounted) return;
      setState(() {
        _files = filesRes.files;
        _quota = filesRes.quota;
        _groups = groups;
        _zones = zones.where((z) => z.myStatus != 'pending').toList();
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _openZone(VaultZone zone) async {
    setState(() {
      _selectedZone = zone;
      _zoneLoading = true;
    });
    try {
      final list = await widget.appState.api.getZoneFiles(zone.id);
      if (!mounted) return;
      setState(() {
        _zoneFiles = list;
        _zoneLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _zoneLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _openGroupModal({VaultGroup? group}) async {
    final isEdit = group != null;
    final ctrl = TextEditingController(text: group?.name ?? '');
    String color = group?.color ?? kSpaceColors[Random().nextInt(kSpaceColors.length)].keyName;
    String icon = group?.icon ?? '';
    bool busy = false;
    String? err;

    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 460,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) {
          final ext = KikiThemeExt.of(ctx);
          final col = spaceAccentByName(color, ext.isDark);
          return Padding(
            padding: const EdgeInsets.all(14),
            child: DotCard(
              borderRadius: 20,
              padding: const EdgeInsets.all(20),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Text(
                          isEdit ? 'Настроить группу' : 'Новая группа',
                          style: KikiTheme.tekturStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: ext.ink,
                          ),
                        ),
                        const Spacer(),
                        if (isEdit)
                          IconButton(
                            tooltip: 'Удалить группу',
                            onPressed: busy
                                ? null
                                : () async {
                                    setDlg(() => busy = true);
                                    try {
                                      await widget.appState.api.deleteVaultGroup(group.id);
                                      if (_selectedGroupId == group.id) _selectedGroupId = null;
                                      if (ctx.mounted) Navigator.of(ctx).pop(true);
                                    } catch (e) {
                                      setDlg(() {
                                        busy = false;
                                        err = e.toString();
                                      });
                                    }
                                  },
                            icon: Icon(Icons.delete_outline_rounded, color: ext.danger, size: 20),
                          ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(false),
                          icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: ctrl,
                      autofocus: !isEdit,
                      decoration: const InputDecoration(labelText: 'Название группы'),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Цвет',
                      style: KikiTheme.monoStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ext.ink2),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: kSpaceColors.map((spec) {
                        final c = spaceAccentByName(spec.keyName, ext.isDark);
                        final sel = color == spec.keyName;
                        return InkWell(
                          borderRadius: BorderRadius.circular(999),
                          onTap: () => setDlg(() => color = spec.keyName),
                          child: Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: c,
                              border: sel ? Border.all(color: ext.ink, width: 2.2) : null,
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Космическая иконка',
                      style: KikiTheme.monoStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ext.ink2),
                    ),
                    const SizedBox(height: 8),
                    VaultGroupIconPicker(
                      value: icon,
                      color: col,
                      onChanged: (next) => setDlg(() => icon = next),
                    ),
                    if (err != null) ...[
                      const SizedBox(height: 8),
                      Text(err!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
                    ],
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: busy
                          ? null
                          : () async {
                              final name = ctrl.text.trim();
                              if (name.isEmpty) {
                                setDlg(() => err = 'Введите название группы');
                                return;
                              }
                              setDlg(() {
                                busy = true;
                                err = null;
                              });
                              try {
                                if (isEdit) {
                                  await widget.appState.api.patchVaultGroup(
                                    group.id,
                                    name: name,
                                    color: color,
                                    icon: icon,
                                  );
                                } else {
                                  await widget.appState.api.createVaultGroup(
                                    name: name,
                                    color: color,
                                    icon: icon,
                                  );
                                }
                                if (ctx.mounted) Navigator.of(ctx).pop(true);
                              } catch (e) {
                                setDlg(() {
                                  busy = false;
                                  err = e.toString();
                                });
                              }
                            },
                      child: Text(isEdit ? 'Сохранить' : 'Создать группу'),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
    ctrl.dispose();
    if (changed == true) {
      await _loadAll(silent: true);
    }
  }

  Future<void> _renameFileDialog(VaultFileItem file) async {
    final ctrl = TextEditingController(text: file.name);
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Переименовать', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        content: TextField(controller: ctrl, autofocus: true),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          FilledButton(
            onPressed: () async {
              final name = ctrl.text.trim();
              if (name.isEmpty) return;
              try {
                await widget.appState.api.patchVaultFile(file.id, name: name);
                if (ctx.mounted) Navigator.of(ctx).pop(true);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.toString())));
                }
              }
            },
            child: const Text('Сохранить'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (saved == true) {
      await _loadAll(silent: true);
    }
  }

  Future<void> _moveFileGroupDialog(VaultFileItem file) async {
    if (_groups.isEmpty) return;
    final picked = await showDialog<int?>(
      context: context,
      builder: (ctx) {
        final ext = KikiThemeExt.of(ctx);
        return AlertDialog(
          title: Text('Группа файла', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink)),
          content: SizedBox(
            width: 300,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ListTile(
                  dense: true,
                  leading: VaultGroupHudIcon(iconId: 'none', color: ext.ink2, size: 16),
                  title: Text('Без группы', style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink)),
                  trailing: file.groupId == null ? Icon(Icons.check_rounded, size: 18, color: ext.o1) : null,
                  onTap: () => Navigator.of(ctx).pop(-1),
                ),
                for (final g in _groups)
                  ListTile(
                    dense: true,
                    leading: VaultGroupHudIcon(
                      iconId: g.icon.isEmpty ? 'none' : g.icon,
                      color: spaceAccentByName(g.color, ext.isDark),
                      size: 16,
                    ),
                    title: Text(g.name, style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink)),
                    trailing: file.groupId == g.id ? Icon(Icons.check_rounded, size: 18, color: ext.o1) : null,
                    onTap: () => Navigator.of(ctx).pop(g.id),
                  ),
              ],
            ),
          ),
        );
      },
    );
    if (picked == null) return;
    try {
      await widget.appState.api.patchVaultFile(
        file.id,
        groupId: picked == -1 ? null : picked,
        clearGroup: picked == -1,
      );
      await _loadAll(silent: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _deleteFile(VaultFileItem file) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Удалить файл?', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        content: Text(file.name),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          FilledButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Удалить')),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.appState.api.deleteVaultFile(file.id);
      await _loadAll(silent: true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  String _fmtBytes(int bytes) {
    if (bytes < 1024) return '$bytes Б';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} КБ';
    if (bytes < 1024 * 1024 * 1024) return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} МБ';
    return '${(bytes / (1024 * 1024 * 1024)).toStringAsFixed(2)} ГБ';
  }

  List<VaultFileItem> get _filteredFiles {
    final q = _searchCtrl.text.trim().toLowerCase();
    return _files.where((f) {
      if (_selectedGroupId == -1 && f.groupId != null) return false;
      if (_selectedGroupId != null && _selectedGroupId != -1 && f.groupId != _selectedGroupId) {
        return false;
      }
      if (q.isNotEmpty && !f.name.toLowerCase().contains(q)) return false;
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;

    return RefreshIndicator(
      color: accent,
      onRefresh: () => _loadAll(silent: true),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 860;
          final pad = isWide ? 24.0 : 16.0;

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              Wrap(
                spacing: 12,
                runSpacing: 10,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    'Хранилище',
                    style: KikiTheme.displayStyle(fontSize: isWide ? 30 : 25, color: ext.ink),
                  ),
                  KikiSegControl<String>(
                    value: _tab,
                    onChanged: (next) => setState(() {
                      _tab = next;
                      if (next == 'files') _selectedZone = null;
                    }),
                    options: [
                      KikiSegOption(value: 'files', label: 'Мои файлы', count: _files.length),
                      KikiSegOption(value: 'zones', label: 'Зоны', count: _zones.length),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 18),
              if (_loading)
                Padding(
                  padding: const EdgeInsets.only(top: 60),
                  child: Center(child: CircularProgressIndicator(color: accent)),
                )
              else if (_error != null)
                DotCard(
                  accentColor: ext.danger,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_error!, style: KikiTheme.monoStyle(fontSize: 13, color: ext.danger)),
                      const SizedBox(height: 10),
                      FilledButton(onPressed: _loadAll, child: const Text('Повторить')),
                    ],
                  ),
                )
              else if (_tab == 'zones')
                _buildZonesTab(ext, accent)
              else if (isWide)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(width: 294, child: _buildCockpitPassport(ext, accent)),
                    const SizedBox(width: 18),
                    Expanded(child: _buildFilesPanel(ext)),
                  ],
                )
              else ...[
                _buildCockpitPassport(ext, accent),
                const SizedBox(height: 14),
                _buildFilesPanel(ext),
              ],
              const SizedBox(height: 24),
            ],
          );
        },
      ),
    );
  }

  /// Левый паспорт «Бортового сейфа» (`.vs-passport` из `vault.css`).
  Widget _buildCockpitPassport(KikiThemeExt ext, Color accent) {
    final mint = spaceAccentByName('mint', ext.isDark);
    final usedMb = (_quota.used / (1024 * 1024)).round();
    final limitMb = (_quota.limit / (1024 * 1024)).round().clamp(1, 1000000);
    final pct = ((usedMb / limitMb) * 100).clamp(0, 100).round();
    final noGroupCount = _files.where((f) => f.groupId == null).length;

    return DotCard(
      flatSurface: true,
      borderRadius: 18,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Шапка паспорта + бейдж AES-256
          Row(
            children: [
              Text(
                'Бортовой сейф',
                style: KikiTheme.tekturStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w600,
                  color: ext.ink,
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(7),
                  color: mint.withValues(alpha: 0.13),
                  border: Border.all(color: mint.withValues(alpha: 0.32)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.shield_outlined, size: 12, color: mint),
                    const SizedBox(width: 4),
                    Text(
                      'AES-256',
                      style: KikiTheme.monoStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        color: mint,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // Квота и 20-сегментная пиксельная LED-шкала `.vs-quota`
          Row(
            children: [
              Text(
                '${_fmtBytes(_quota.used)} из ${_fmtBytes(_quota.limit)}',
                style: KikiTheme.monoStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ext.ink),
              ),
              const Spacer(),
              Text(
                '$pct%',
                style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
              ),
            ],
          ),
          const SizedBox(height: 7),
          LedProgress(
            completed: usedMb,
            total: limitMb,
            segments: 20,
            height: 11,
            showCounter: false,
          ),
          const SizedBox(height: 18),
          Text(
            'ГРУППЫ',
            style: KikiTheme.tekturStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: ext.ink2,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 8),
          _groupTile(
            ext,
            accent,
            iconId: 'all',
            label: 'Все файлы',
            count: _files.length,
            selected: _selectedGroupId == null,
            onTap: () => setState(() => _selectedGroupId = null),
          ),
          for (final g in _groups)
            _groupTile(
              ext,
              spaceAccentByName(g.color, ext.isDark),
              iconId: g.icon.isNotEmpty ? g.icon : 'contracts',
              label: g.name,
              count: _files.where((f) => f.groupId == g.id).length,
              selected: _selectedGroupId == g.id,
              onTap: () => setState(() => _selectedGroupId = g.id),
              onEdit: () => _openGroupModal(group: g),
            ),
          _groupTile(
            ext,
            ext.ink2,
            iconId: 'none',
            label: 'Без группы',
            count: noGroupCount,
            selected: _selectedGroupId == -1,
            onTap: () => setState(() => _selectedGroupId = -1),
          ),
          const SizedBox(height: 6),
          InkWell(
            borderRadius: BorderRadius.circular(11),
            onTap: () => _openGroupModal(),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 9),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(11),
                border: Border.all(
                  color: ext.line,
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.add_rounded, size: 15, color: ext.ink2),
                  const SizedBox(width: 6),
                  Text(
                    'Новая группа',
                    style: KikiTheme.monoStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: ext.ink2),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _groupTile(
    KikiThemeExt ext,
    Color col, {
    required String iconId,
    required String label,
    required int count,
    required bool selected,
    required VoidCallback onTap,
    VoidCallback? onEdit,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(11),
              onTap: onTap,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7.5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(11),
                  color: selected ? Color.lerp(ext.surface2, col, 0.16) : Colors.transparent,
                  border: Border.all(
                    color: selected ? col.withValues(alpha: 0.44) : Colors.transparent,
                  ),
                ),
                child: Row(
                  children: [
                    VaultGroupHudIcon(iconId: iconId, color: col, size: 16),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: KikiTheme.monoStyle(
                          fontSize: 12.5,
                          fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                          color: selected ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1.5),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        color: selected
                            ? col.withValues(alpha: 0.22)
                            : (ext.isDark
                                ? Colors.white.withValues(alpha: 0.07)
                                : const Color(0x17201C34)),
                      ),
                      child: Text(
                        '$count',
                        style: KikiTheme.monoStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: selected ? (ext.isDark ? Colors.white : ext.ink) : ext.ink2,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (onEdit != null) ...[
            const SizedBox(width: 4),
            InkWell(
              borderRadius: BorderRadius.circular(9),
              onTap: onEdit,
              child: SizedBox(
                width: 30,
                height: 30,
                child: Icon(
                  Icons.edit_outlined,
                  size: 15,
                  color: ext.ink2.withValues(alpha: selected ? 0.85 : 0.55),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  /// Правая панель файлов (`.vs-main` + `.vs-toolbar` + `.vs-panel`).
  Widget _buildFilesPanel(KikiThemeExt ext) {
    final files = _filteredFiles;
    final groupById = {for (final g in _groups) g.id: g};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: SizedBox(
                height: 40,
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (_) => setState(() {}),
                  style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink),
                  decoration: InputDecoration(
                    hintText: 'Поиск файлов по имени…',
                    prefixIcon: Icon(Icons.search_rounded, size: 18, color: ext.ink2),
                    fillColor: ext.surface,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Text(
              '${files.length} ф.',
              style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
            ),
          ],
        ),
        const SizedBox(height: 12),
        DotCard(
          flatSurface: true,
          borderRadius: 18,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: files.isEmpty
              ? Padding(
                  padding: const EdgeInsets.symmetric(vertical: 28),
                  child: Text(
                    'Файлов в этом разделе нет.',
                    textAlign: TextAlign.center,
                    style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink2),
                  ),
                )
              : Column(
                  children: files.map((f) {
                    final (_, extTag) = detectVaultFileType(f.name);
                    final grp = f.groupId != null ? groupById[f.groupId!] : null;
                    final grpCol = grp != null ? spaceAccentByName(grp.color, ext.isDark) : null;

                    return Container(
                      margin: const EdgeInsets.only(bottom: 4),
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        color: Colors.transparent,
                      ),
                      child: Row(
                        children: [
                          VaultFileSlot(filename: f.name),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  f.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: KikiTheme.monoStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w500,
                                    color: ext.ink,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 4,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 5.5, vertical: 1.5),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(5),
                                        color: ext.isDark
                                            ? Colors.white.withValues(alpha: 0.08)
                                            : const Color(0x17201C34),
                                      ),
                                      child: Text(
                                        extTag,
                                        style: KikiTheme.monoStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w600,
                                          color: ext.ink,
                                          letterSpacing: 0.4,
                                        ),
                                      ),
                                    ),
                                    Text(
                                      _fmtBytes(f.size),
                                      style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                                    ),
                                    if (grp != null && grpCol != null)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1.5),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(999),
                                          color: grpCol.withValues(alpha: 0.14),
                                          border: Border.all(color: grpCol.withValues(alpha: 0.34)),
                                        ),
                                        child: Text(
                                          grp.name,
                                          style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink),
                                        ),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          // Лаконичные иконки действий справа без рамок (`.vs-facts`)
                          if (_groups.isNotEmpty)
                            _fileActBtn(
                              ext,
                              Icons.drive_file_move_outlined,
                              'Переместить в группу',
                              () => _moveFileGroupDialog(f),
                            ),
                          _fileActBtn(
                            ext,
                            Icons.edit_outlined,
                            'Переименовать',
                            () => _renameFileDialog(f),
                          ),
                          _fileActBtn(
                            ext,
                            Icons.delete_outline_rounded,
                            'Удалить',
                            () => _deleteFile(f),
                            color: ext.danger,
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
        ),
      ],
    );
  }

  Widget _fileActBtn(
    KikiThemeExt ext,
    IconData icon,
    String tooltip,
    VoidCallback onTap, {
    Color? color,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: SizedBox(
          width: 30,
          height: 30,
          child: Icon(icon, size: 16.5, color: color ?? ext.ink2),
        ),
      ),
    );
  }

  Widget _buildZonesTab(KikiThemeExt ext, Color accent) {
    if (_selectedZone != null) {
      final zone = _selectedZone!;
      return DotCard(
        flatSurface: true,
        borderRadius: 18,
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                KikiQuietLink(
                  label: 'Все зоны',
                  leading: Icon(Icons.arrow_back_rounded, size: 16, color: ext.ink2),
                  onTap: () => setState(() => _selectedZone = null),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    zone.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (_zoneLoading)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 30),
                child: Center(child: CircularProgressIndicator(color: accent)),
              )
            else if (_zoneFiles.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 20),
                child: Text(
                  'В этой зоне пока нет файлов.',
                  textAlign: TextAlign.center,
                  style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                ),
              )
            else
              ..._zoneFiles.map((f) {
                final (_, extTag) = detectVaultFileType(f.name);
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      VaultFileSlot(filename: f.name),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              f.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: KikiTheme.monoStyle(fontSize: 13.5, fontWeight: FontWeight.w500, color: ext.ink),
                            ),
                            Text(
                              '$extTag · ${_fmtBytes(f.size)}${f.ownerName != null ? ' · ${f.ownerName}' : ''}',
                              style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              }),
          ],
        ),
      );
    }

    if (_zones.isEmpty) {
      return DotCard(
        flatSurface: true,
        borderRadius: 18,
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
        child: Text(
          'Общих зон пока нет.',
          textAlign: TextAlign.center,
          style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink2),
        ),
      );
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        final cols = constraints.maxWidth >= 900 ? 3 : (constraints.maxWidth >= 560 ? 2 : 1);
        return GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: _zones.length,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            mainAxisSpacing: 14,
            crossAxisSpacing: 14,
            mainAxisExtent: 152,
          ),
          itemBuilder: (context, i) {
            final z = _zones[i];
            final col = spaceAccentByName(z.color, ext.isDark);
            return DotCard(
              flatSurface: true,
              accentColor: col,
              borderRadius: 18,
              padding: const EdgeInsets.all(18),
              onTap: () => _openZone(z),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      VaultGroupHudIcon(iconId: 'secret', color: col, size: 18),
                      const Spacer(),
                      Text(
                        '${z.filesCount} ф.',
                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    z.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: KikiTheme.tekturStyle(fontSize: 16, fontWeight: FontWeight.w600, color: ext.ink),
                  ),
                  const Spacer(),
                  Row(
                    children: [
                      Text(
                        z.isOwner ? 'Ваша зона' : 'Общая зона',
                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                      ),
                      const Spacer(),
                      Text('Открыть →', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                    ],
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}
