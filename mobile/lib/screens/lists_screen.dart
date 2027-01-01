import 'package:material_ui/material_ui.dart';

import '../api/kiki_api.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../utils/regular_logic.dart';
import '../widgets/cover_backdrop.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/led_progress.dart';
import '../widgets/regular_timeline.dart';

enum _ListsFilter { all, personal, shared, archived }

enum _DetailTaskFilter { all, active, done }

class ListsScreen extends StatefulWidget {
  final AppState appState;

  const ListsScreen({
    super.key,
    required this.appState,
  });

  @override
  State<ListsScreen> createState() => _ListsScreenState();
}

class _ListsScreenState extends State<ListsScreen> {
  _ListsFilter _filter = _ListsFilter.all;
  bool _loading = true;
  String? _error;
  List<TaskList> _lists = const [];
  int? _openedListId;
  int _lastSeenVersion = -1;

  @override
  void initState() {
    super.initState();
    _lastSeenVersion = widget.appState.listsVersion;
    widget.appState.addListener(_onAppStateChanged);
    _loadLists();
  }

  void _onAppStateChanged() {
    if (!mounted) return;
    final pending = widget.appState.consumePendingListId();
    if (pending != null) {
      setState(() => _openedListId = pending);
    }
    if (widget.appState.listsVersion != _lastSeenVersion) {
      _lastSeenVersion = widget.appState.listsVersion;
      _loadLists(silent: true);
    }
  }

  @override
  void dispose() {
    widget.appState.removeListener(_onAppStateChanged);
    super.dispose();
  }

  Future<void> _loadLists({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final fetched = await widget.appState.api.getLists();
      if (!mounted) return;
      final pending = widget.appState.consumePendingListId();
      setState(() {
        _lists = fetched;
        _loading = false;
        _error = null;
        if (pending != null && fetched.any((l) => l.id == pending)) {
          _openedListId = pending;
        }
      });
    } on KikiApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Не удалось загрузить списки задач.';
        _loading = false;
      });
    }
  }

  TaskList? get _regularList {
    for (final l in _lists) {
      if (l.isRegular && l.myStatus != 'pending') return l;
    }
    return null;
  }

  TaskList? get _openedList {
    final id = _openedListId;
    if (id == null) return null;
    for (final l in _lists) {
      if (l.id == id) return l;
    }
    return null;
  }

  List<TaskList> get _filteredLists {
    return _lists.where((l) {
      if (l.isRegular || l.myStatus == 'pending') return false;
      switch (_filter) {
        case _ListsFilter.all:
          return !l.archived;
        case _ListsFilter.personal:
          return !l.archived && l.isPersonal;
        case _ListsFilter.shared:
          return !l.archived && l.isShared;
        case _ListsFilter.archived:
          return l.archived;
      }
    }).toList();
  }

  Future<void> _openRegularList() async {
    final existing = _regularList;
    if (existing != null) {
      setState(() => _openedListId = existing.id);
      return;
    }
    try {
      final reg = await widget.appState.api.getRegularList();
      if (!mounted) return;
      setState(() {
        _lists = [reg, ..._lists.where((l) => l.id != reg.id)];
        _openedListId = reg.id;
      });
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _toggleArchiveList(TaskList list) async {
    if (list.isRegular) return;
    final next = !list.archived;
    try {
      final updated = await widget.appState.api.archiveList(list.id, archived: next);
      if (!mounted) return;
      setState(() {
        _lists = _lists.map((l) => l.id == list.id ? updated : l).toList();
      });
      widget.appState.notifyDataChanged();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            updated.archived ? 'Список убран в архив' : 'Список возвращён из архива',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  void _updateListCounters(int listId, int done, int total) {
    setState(() {
      _lists = _lists.map((l) {
        if (l.id == listId) {
          return l.copyWith(doneCount: done, totalCount: total);
        }
        return l;
      }).toList();
    });
  }

  Future<void> _openCreateListDialog() async {
    final nameController = TextEditingController();
    String selectedColor = kSpaceColors.first.keyName;
    bool creating = false;
    String? dialogError;

    final created = await showDialog<TaskList>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            final ext = KikiThemeExt.of(ctx);
            return AlertDialog(
              title: Text(
                'Новый список',
                style: KikiTheme.tekturStyle(fontSize: 19, fontWeight: FontWeight.w600, color: ext.ink),
              ),
              content: SizedBox(
                width: 340,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      controller: nameController,
                      autofocus: true,
                      enabled: !creating,
                      decoration: const InputDecoration(
                        labelText: 'Название списка',
                        hintText: 'Например: Покупки или Дом',
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Цвет',
                      style: KikiTheme.monoStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: ext.ink2,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: kSpaceColors.map((spec) {
                        final isSel = spec.keyName == selectedColor;
                        final col = spaceAccentByName(spec.keyName, ext.isDark);
                        return InkWell(
                          borderRadius: BorderRadius.circular(999),
                          onTap: creating
                              ? null
                              : () => setDialogState(() => selectedColor = spec.keyName),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 150),
                            width: 34,
                            height: 34,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: col,
                              border: Border.all(
                                color: isSel ? ext.ink : Colors.transparent,
                                width: 2.2,
                              ),
                            ),
                            child: isSel
                                ? const Icon(Icons.check_rounded, size: 17, color: Color(0xFF14111F))
                                : null,
                          ),
                        );
                      }).toList(),
                    ),
                    if (dialogError != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        dialogError!,
                        style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger),
                      ),
                    ],
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: creating ? null : () => Navigator.of(ctx).pop(),
                  child: const Text('Отмена'),
                ),
                FilledButton(
                  onPressed: creating
                      ? null
                      : () async {
                          final trimmed = nameController.text.trim();
                          if (trimmed.isEmpty) {
                            setDialogState(() => dialogError = 'Введите название списка');
                            return;
                          }
                          setDialogState(() {
                            creating = true;
                            dialogError = null;
                          });
                          try {
                            final res = await widget.appState.api.createList(
                              name: trimmed,
                              color: selectedColor,
                            );
                            if (ctx.mounted) Navigator.of(ctx).pop(res);
                          } on KikiApiException catch (e) {
                            setDialogState(() {
                              creating = false;
                              dialogError = e.message;
                            });
                          } catch (_) {
                            setDialogState(() {
                              creating = false;
                              dialogError = 'Не удалось создать список.';
                            });
                          }
                        },
                  child: creating
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Создать'),
                ),
              ],
            );
          },
        );
      },
    );

    nameController.dispose();
    if (created != null && mounted) {
      setState(() {
        _lists = [created, ..._lists];
      });
      widget.appState.notifyDataChanged();
    }
  }

  @override
  Widget build(BuildContext context) {
    final opened = _openedList;
    if (opened != null) {
      return _ListDetailCockpit(
        key: ValueKey<int>(opened.id),
        appState: widget.appState,
        list: opened,
        onBack: () => setState(() => _openedListId = null),
        onToggleArchive: () => _toggleArchiveList(opened),
        onCountersChanged: (done, total) => _updateListCounters(opened.id, done, total),
      );
    }

    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;
    final archivedCount = _lists.where((l) => !l.isRegular && l.myStatus != 'pending' && l.archived).length;
    final filtered = _filteredLists;

    return RefreshIndicator(
      color: accent,
      onRefresh: () => _loadLists(silent: true),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 840;
          final pad = isWide ? 24.0 : 16.0;
          final cols = constraints.maxWidth >= 1060
              ? 3
              : (constraints.maxWidth >= 560 ? 2 : 1);

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              Text(
                'Списки задач',
                style: KikiTheme.displayStyle(fontSize: isWide ? 30 : 25, color: ext.ink),
              ),
              const SizedBox(height: 16),
              // Панель фильтра + компактная кнопка `+` справа (как `.lists-bar` в Lists.tsx)
              Wrap(
                spacing: 10,
                runSpacing: 10,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  KikiSegControl<_ListsFilter>(
                    value: _filter,
                    onChanged: (v) => setState(() => _filter = v),
                    options: [
                      const KikiSegOption(value: _ListsFilter.all, label: 'Все'),
                      const KikiSegOption(value: _ListsFilter.personal, label: 'Личные'),
                      const KikiSegOption(value: _ListsFilter.shared, label: 'Общие'),
                      KikiSegOption(
                        value: _ListsFilter.archived,
                        label: 'Архив',
                        count: archivedCount > 0 ? archivedCount : null,
                      ),
                    ],
                  ),
                  KikiMatteButton(
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    tooltip: 'Новый список',
                    onPressed: _openCreateListDialog,
                    icon: const Icon(Icons.add_rounded, size: 19),
                  ),
                ],
              ),
              if (!_loading && _error == null && _filter != _ListsFilter.archived) ...[
                const SizedBox(height: 16),
                RegularTimelineCard(
                  appState: widget.appState,
                  regularList: _regularList,
                  mode: RegularTimelineMode.full,
                  onOpenAll: _openRegularList,
                ),
              ],
              const SizedBox(height: 16),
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
                      Text(_error!, style: KikiTheme.monoStyle(color: ext.danger)),
                      const SizedBox(height: 12),
                      FilledButton(onPressed: _loadLists, child: const Text('Повторить')),
                    ],
                  ),
                )
              else if (filtered.isEmpty)
                DotCard(
                  flatSurface: true,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      _filter == _ListsFilter.archived
                          ? 'В архиве пока пусто.'
                          : 'В этом фильтре списков пока нет.',
                      textAlign: TextAlign.center,
                      style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                    ),
                  ),
                )
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filtered.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: cols,
                    mainAxisSpacing: 14,
                    crossAxisSpacing: 14,
                    mainAxisExtent: 174,
                  ),
                  itemBuilder: (context, index) {
                    final list = filtered[index];
                    final c = spaceAccentByName(list.color, ext.isDark);
                    final preset = list.coverPreset.isNotEmpty
                        ? list.coverPreset
                        : kTaskCoverKeys[list.id % kTaskCoverKeys.length];
                    final open = (list.totalCount - list.doneCount).clamp(0, 9999);
                    final sub = list.totalCount == 0
                        ? 'Задач пока нет.'
                        : (open == 0
                            ? 'Всё сделано.'
                            : 'Осталось $open из ${list.totalCount}.');
                    final segs = list.totalCount == 0 ? 8 : list.totalCount.clamp(1, 12);

                    return DotCard(
                      accentColor: c,
                      coverPreset: preset,
                      borderRadius: 16,
                      padding: const EdgeInsets.fromLTRB(18, 16, 16, 16),
                      onTap: () => setState(() => _openedListId = list.id),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Text(
                                  list.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: KikiTheme.tekturStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                    color: ext.ink,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              InkWell(
                                borderRadius: BorderRadius.circular(8),
                                onTap: () => _toggleArchiveList(list),
                                child: Padding(
                                  padding: const EdgeInsets.all(4),
                                  child: Icon(
                                    list.archived ? Icons.unarchive_outlined : Icons.archive_outlined,
                                    size: 16,
                                    color: ext.ink2.withValues(alpha: 0.78),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 3),
                          Text(
                            sub,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(10),
                                  color: c.withValues(alpha: ext.isDark ? 0.14 : 0.15),
                                  border: Border.all(
                                    color: c.withValues(alpha: ext.isDark ? 0.28 : 0.34),
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      list.isShared ? Icons.group_outlined : Icons.lock_outline_rounded,
                                      size: 12.5,
                                      color: c,
                                    ),
                                    const SizedBox(width: 5),
                                    Text(
                                      list.isShared ? 'Общий' : 'Личный',
                                      style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink),
                                    ),
                                  ],
                                ),
                              ),
                              if (list.myRole == 'view')
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    color: ext.surface2.withValues(alpha: 0.8),
                                    border: Border.all(color: ext.line),
                                  ),
                                  child: Text(
                                    'Только просмотр',
                                    style: KikiTheme.monoStyle(fontSize: 11, color: ext.ink2),
                                  ),
                                ),
                            ],
                          ),
                          const Spacer(),
                          LedProgress(
                            completed: list.doneCount,
                            total: list.totalCount,
                            segments: segs,
                            height: 10,
                            accentColor: c,
                            showCounter: false,
                          ),
                        ],
                      ),
                    );
                  },
                ),
              const SizedBox(height: 24),
            ],
          );
        },
      ),
    );
  }
}

/// Двухколоночный «Бортовой пульт» (Вариант C из `tasks.css` — `.ld-console` / `.ld-passport` / `.ld-panel`).
class _ListDetailCockpit extends StatefulWidget {
  final AppState appState;
  final TaskList list;
  final VoidCallback onBack;
  final VoidCallback onToggleArchive;
  final void Function(int done, int total) onCountersChanged;

  const _ListDetailCockpit({
    super.key,
    required this.appState,
    required this.list,
    required this.onBack,
    required this.onToggleArchive,
    required this.onCountersChanged,
  });

  @override
  State<_ListDetailCockpit> createState() => _ListDetailCockpitState();
}

class _ListDetailCockpitState extends State<_ListDetailCockpit> {
  final _addController = TextEditingController();
  bool _loading = true;
  bool _adding = false;
  String? _error;
  List<TaskItem> _tasks = const [];
  _DetailTaskFilter _taskFilter = _DetailTaskFilter.all;

  @override
  void initState() {
    super.initState();
    _loadTasks();
  }

  @override
  void dispose() {
    _addController.dispose();
    super.dispose();
  }

  void _syncCounters() {
    final total = _tasks.length;
    final done = _tasks.where((t) => t.done).length;
    widget.onCountersChanged(done, total);
  }

  Future<void> _loadTasks({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final fetched = await widget.appState.api.getListTasks(
        widget.list.id,
        dateYmd: widget.list.isRegular ? formatYmd(DateTime.now()) : null,
      );
      if (!mounted) return;
      setState(() {
        _tasks = fetched;
        _loading = false;
        _error = null;
      });
      _syncCounters();
    } on KikiApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Не удалось загрузить задачи списка.';
        _loading = false;
      });
    }
  }

  Future<void> _addTask() async {
    final title = _addController.text.trim();
    if (title.isEmpty || _adding) return;

    setState(() => _adding = true);
    try {
      final created = await widget.appState.api.createTask(
        widget.list.id,
        title: title,
      );
      if (!mounted) return;
      _addController.clear();
      setState(() => _tasks = [created, ..._tasks]);
      _syncCounters();
      widget.appState.notifyDataChanged();
    } on KikiApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Не удалось добавить задачу.')),
      );
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _toggleTask(TaskItem task) async {
    if (!widget.list.canEdit) return;
    final idx = _tasks.indexWhere((t) => t.id == task.id);
    if (idx == -1) return;
    final nextDone = !task.done;
    final todayIso = formatYmd(DateTime.now());

    setState(() {
      final next = List<TaskItem>.from(_tasks);
      next[idx] = task.copyWith(done: nextDone);
      _tasks = next;
    });
    _syncCounters();

    try {
      final updated = await widget.appState.api.patchTask(
        task.id,
        done: nextDone,
        occurrence: task.isRecurring ? (task.occurrence ?? todayIso) : null,
        dateYmd: task.isRecurring ? todayIso : null,
      );
      if (!mounted) return;
      setState(() {
        _tasks = _tasks.map((t) => t.id == task.id ? updated : t).toList();
      });
      _syncCounters();
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _tasks = _tasks.map((t) => t.id == task.id ? task : t).toList();
      });
      _syncCounters();
      final msg = e is KikiApiException ? e.message : 'Не удалось обновить задачу.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
  }

  Future<void> _deleteTask(TaskItem task) async {
    if (!widget.list.canEdit) return;
    final prev = List<TaskItem>.from(_tasks);
    setState(() => _tasks = _tasks.where((t) => t.id != task.id).toList());
    _syncCounters();

    try {
      await widget.appState.api.deleteTask(task.id);
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      setState(() => _tasks = prev);
      _syncCounters();
      final msg = e is KikiApiException ? e.message : 'Не удалось удалить задачу.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final listColor = spaceAccentByName(widget.list.color, ext.isDark);
    final activeTasks = _tasks.where((t) => !t.done).toList();
    final completedTasks = _tasks.where((t) => t.done).toList();
    final List<TaskItem> visibleTasks;
    switch (_taskFilter) {
      case _DetailTaskFilter.all:
        visibleTasks = [...activeTasks, ...completedTasks];
      case _DetailTaskFilter.active:
        visibleTasks = activeTasks;
      case _DetailTaskFilter.done:
        visibleTasks = completedTasks;
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 860;
        final pad = isWide ? 24.0 : 14.0;

        final topBar = Row(
          children: [
            KikiQuietLink(
              label: 'Списки задач',
              leading: Icon(Icons.arrow_back_rounded, size: 16, color: ext.ink2),
              onTap: widget.onBack,
            ),
            const Spacer(),
            Text(
              widget.list.isRegular ? 'РЕГУЛЯРНЫЕ ПРАВИЛА' : 'БОРТОВОЙ ПУЛЬТ',
              style: KikiTheme.tekturStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w600,
                color: ext.ink2,
                letterSpacing: 0.9,
              ),
            ),
          ],
        );

        final passport = _buildPassportCard(
          ext,
          listColor: listColor,
          totalCount: _tasks.length,
          activeCount: activeTasks.length,
          doneCount: completedTasks.length,
        );

        final feedPanel = _buildTaskFeedPanel(
          ext,
          listColor: listColor,
          visibleTasks: visibleTasks,
        );

        return RefreshIndicator(
          color: listColor,
          onRefresh: () => _loadTasks(silent: true),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              topBar,
              const SizedBox(height: 12),
              if (isWide)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(width: 300, child: passport),
                    const SizedBox(width: 20),
                    Expanded(child: feedPanel),
                  ],
                )
              else ...[
                passport,
                const SizedBox(height: 16),
                feedPanel,
              ],
              const SizedBox(height: 24),
            ],
          ),
        );
      },
    );
  }

  Widget _buildPassportCard(
    KikiThemeExt ext, {
    required Color listColor,
    required int totalCount,
    required int activeCount,
    required int doneCount,
  }) {
    final pct = totalCount == 0 ? 0 : ((doneCount / totalCount) * 100).round();
    final preset = widget.list.coverPreset.isNotEmpty
        ? widget.list.coverPreset
        : kTaskCoverKeys[widget.list.id % kTaskCoverKeys.length];
    const chamferRadius = BorderRadius.only(
      topLeft: Radius.circular(22),
      topRight: Radius.circular(10),
      bottomLeft: Radius.circular(22),
      bottomRight: Radius.circular(22),
    );

    final hudTag = widget.list.isRegular
        ? 'РЕГУЛЯРНЫЕ'
        : (widget.list.isShared ? 'ОБЩИЙ СПИСОК' : 'ЛИЧНЫЙ СПИСОК');

    return Container(
      decoration: BoxDecoration(
        borderRadius: chamferRadius,
        color: ext.isDark ? const Color(0xFF0D0D18) : const Color(0xFFE8E6F0),
        border: Border.all(
          color: Color.lerp(ext.line, listColor, 0.28)!,
        ),
        boxShadow: [
          BoxShadow(
            color: ext.isDark
                ? Colors.black.withValues(alpha: 0.65)
                : const Color(0xFF1A162E).withValues(alpha: 0.09),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: chamferRadius,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Верхний иллюминатор `.ld-hero` с созвездием
            Stack(
              children: [
                Positioned.fill(
                  child: CoverBackdrop(
                    preset: preset,
                    accent: listColor,
                    isDark: ext.isDark,
                  ),
                ),
                // Верхняя 2px градиентная линия
                Positioned(
                  top: 0,
                  left: 16,
                  right: 16,
                  height: 2,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          Colors.transparent,
                          listColor,
                          ext.o1,
                          listColor,
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 15, 16, 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: listColor,
                              boxShadow: ext.isDark
                                  ? [BoxShadow(color: listColor, blurRadius: 6)]
                                  : null,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            hudTag,
                            style: KikiTheme.tekturStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              color: ext.ink2,
                              letterSpacing: 0.85,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        widget.list.name,
                        style: KikiTheme.tekturStyle(
                          fontSize: 21,
                          fontWeight: FontWeight.w600,
                          color: ext.ink,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Icon(
                            widget.list.isShared ? Icons.group_outlined : Icons.lock_outline_rounded,
                            size: 13,
                            color: ext.ink2,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            widget.list.isShared
                                ? '${widget.list.members.length} участн.'
                                : 'Только вы',
                            style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
            Divider(height: 1, color: listColor.withValues(alpha: 0.24)),
            // Тело паспорта `.ld-pbody`
            Padding(
              padding: const EdgeInsets.all(15),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Text(
                        '$doneCount из $totalCount выполнено',
                        style: KikiTheme.monoStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: ext.ink2,
                        ),
                      ),
                      const Spacer(),
                      Text(
                        '$pct%',
                        style: KikiTheme.monoStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: ext.isDark ? ext.kh : ext.o1,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 7),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      color: ext.isDark
                          ? Colors.black.withValues(alpha: 0.44)
                          : const Color(0xFFDCD9E7),
                      border: Border.all(
                        color: ext.isDark
                            ? Colors.white.withValues(alpha: 0.10)
                            : const Color(0x33201C34),
                      ),
                    ),
                    child: LedProgress(
                      completed: doneCount,
                      total: totalCount,
                      segments: 20,
                      height: 8,
                      accentColor: listColor,
                      showCounter: false,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    'ФИЛЬТР',
                    style: KikiTheme.tekturStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      color: ext.ink2,
                      letterSpacing: 0.85,
                    ),
                  ),
                  const SizedBox(height: 7),
                  _passportFilterBtn(
                    ext,
                    label: 'Все',
                    count: totalCount,
                    selected: _taskFilter == _DetailTaskFilter.all,
                    onTap: () => setState(() => _taskFilter = _DetailTaskFilter.all),
                  ),
                  const SizedBox(height: 4),
                  _passportFilterBtn(
                    ext,
                    label: 'Активные',
                    count: activeCount,
                    selected: _taskFilter == _DetailTaskFilter.active,
                    onTap: () => setState(() => _taskFilter = _DetailTaskFilter.active),
                  ),
                  const SizedBox(height: 4),
                  _passportFilterBtn(
                    ext,
                    label: 'Выполненные',
                    count: doneCount,
                    selected: _taskFilter == _DetailTaskFilter.done,
                    onTap: () => setState(() => _taskFilter = _DetailTaskFilter.done),
                  ),
                  if (widget.list.members.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Text(
                      'УЧАСТНИКИ',
                      style: KikiTheme.tekturStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: ext.ink2,
                        letterSpacing: 0.85,
                      ),
                    ),
                    const SizedBox(height: 7),
                    ...widget.list.members.map((m) {
                      final mCol = spaceAccentByName(m.color ?? widget.list.color, ext.isDark);
                      final init = m.displayName.trim().isNotEmpty
                          ? m.displayName.trim().characters.first.toUpperCase()
                          : '?';
                      final roleTxt = m.userId == widget.list.ownerId
                          ? 'Владелец'
                          : (m.role == 'edit' ? 'Редактор' : 'Просмотр');
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 7),
                        child: Row(
                          children: [
                            Container(
                              width: 26,
                              height: 26,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: mCol.withValues(alpha: 0.25),
                                border: Border.all(color: mCol.withValues(alpha: 0.55)),
                              ),
                              child: Text(
                                init,
                                style: KikiTheme.monoStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: ext.ink,
                                ),
                              ),
                            ),
                            const SizedBox(width: 9),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    m.displayName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: KikiTheme.monoStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w500,
                                      color: ext.ink,
                                    ),
                                  ),
                                  Text(
                                    roleTxt,
                                    style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                  const SizedBox(height: 10),
                  Divider(height: 1, color: ext.line),
                  const SizedBox(height: 8),
                  // Иконки действий без рамок `.ld-foot-acts`
                  Row(
                    children: [
                      IconButton(
                        tooltip: 'Обновить',
                        visualDensity: VisualDensity.compact,
                        onPressed: () => _loadTasks(silent: true),
                        icon: Icon(Icons.refresh_rounded, size: 18, color: ext.ink2),
                      ),
                      if (!widget.list.isRegular)
                        IconButton(
                          tooltip: widget.list.archived ? 'Вернуть из архива' : 'В архив',
                          visualDensity: VisualDensity.compact,
                          onPressed: widget.onToggleArchive,
                          icon: Icon(
                            widget.list.archived ? Icons.unarchive_outlined : Icons.archive_outlined,
                            size: 18,
                            color: ext.ink2,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _passportFilterBtn(
    KikiThemeExt ext, {
    required String label,
    required int count,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final acc = ext.o1;
    return InkWell(
      borderRadius: const BorderRadius.only(
        topLeft: Radius.circular(10),
        topRight: Radius.circular(5),
        bottomLeft: Radius.circular(10),
        bottomRight: Radius.circular(10),
      ),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(10),
            topRight: Radius.circular(5),
            bottomLeft: Radius.circular(10),
            bottomRight: Radius.circular(10),
          ),
          color: selected
              ? Color.lerp(ext.isDark ? const Color(0xFF141220) : ext.surface2, acc, 0.16)
              : Colors.transparent,
          border: Border.all(
            color: selected ? acc.withValues(alpha: 0.38) : Colors.transparent,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? acc : ext.ink2.withValues(alpha: 0.45),
                boxShadow: selected ? [BoxShadow(color: acc, blurRadius: 6)] : null,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                label,
                style: KikiTheme.monoStyle(
                  fontSize: 12.5,
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                  color: selected ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                color: selected ? acc.withValues(alpha: 0.22) : ext.surface2,
              ),
              child: Text(
                '$count',
                style: KikiTheme.monoStyle(
                  fontSize: 11,
                  color: selected ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTaskFeedPanel(
    KikiThemeExt ext, {
    required Color listColor,
    required List<TaskItem> visibleTasks,
  }) {
    const panelRadius = BorderRadius.only(
      topLeft: Radius.circular(22),
      topRight: Radius.circular(10),
      bottomLeft: Radius.circular(22),
      bottomRight: Radius.circular(22),
    );

    return Container(
      decoration: BoxDecoration(
        borderRadius: panelRadius,
        color: ext.isDark ? const Color(0xFF0E0E17) : const Color(0xFFE8E6F0),
        border: Border.all(
          color: Color.lerp(ext.line, listColor, 0.26)!,
        ),
        boxShadow: [
          BoxShadow(
            color: ext.isDark
                ? Colors.black.withValues(alpha: 0.65)
                : const Color(0xFF1A162E).withValues(alpha: 0.09),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: panelRadius,
        child: Stack(
          children: [
            Positioned(
              top: 0,
              left: 18,
              right: 18,
              height: 2,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.transparent,
                      listColor,
                      ext.o1,
                      listColor,
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.list.canEdit) ...[
                    Row(
                      children: [
                        Expanded(
                          child: SizedBox(
                            height: 42,
                            child: TextField(
                              controller: _addController,
                              enabled: !_adding,
                              textInputAction: TextInputAction.done,
                              onSubmitted: (_) => _addTask(),
                              style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink),
                              decoration: const InputDecoration(
                                hintText: 'Новая задача…',
                                contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        KikiMatteButton(
                          width: 42,
                          height: 42,
                          borderRadius: 11,
                          accentColor: listColor,
                          tooltip: 'Добавить задачу',
                          onPressed: _adding ? null : _addTask,
                          icon: _adding
                              ? SizedBox(
                                  width: 17,
                                  height: 17,
                                  child: CircularProgressIndicator(strokeWidth: 2, color: listColor),
                                )
                              : const Icon(Icons.add_rounded, size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                  ],
                  if (_loading)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 48),
                      child: Center(child: CircularProgressIndicator(color: listColor)),
                    )
                  else if (_error != null)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 20),
                      child: Column(
                        children: [
                          Text(_error!, style: KikiTheme.monoStyle(color: ext.danger)),
                          const SizedBox(height: 10),
                          FilledButton(onPressed: _loadTasks, child: const Text('Повторить')),
                        ],
                      ),
                    )
                  else if (visibleTasks.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 36),
                      child: Text(
                        _taskFilter == _DetailTaskFilter.done
                            ? 'Выполненных задач пока нет.'
                            : 'Список пуст. Добавьте первую задачу выше.',
                        textAlign: TextAlign.center,
                        style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                      ),
                    )
                  else
                    ...visibleTasks.map((t) => _buildTaskRow(t, listColor, ext)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTaskRow(TaskItem task, Color accent, KikiThemeExt ext) {
    final lilac = spaceAccentByName('lilac', ext.isDark);
    final repLabel = task.repeat != null ? repeatCompactLabel(task.repeat!) : null;
    final dateLabel = (task.date != null && task.date!.isNotEmpty)
        ? dayMonthShort(task.date!)
        : null;

    return Dismissible(
      key: ValueKey<int>(task.id),
      direction: widget.list.canEdit ? DismissDirection.endToStart : DismissDirection.none,
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 16),
        margin: const EdgeInsets.only(bottom: 6),
        decoration: BoxDecoration(
          color: ext.danger.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Icon(Icons.delete_outline_rounded, color: ext.danger),
      ),
      onDismissed: (_) => _deleteTask(task),
      child: Container(
        margin: const EdgeInsets.only(bottom: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: ext.isDark
              ? ext.surface2.withValues(alpha: 0.45)
              : const Color(0xFFDCD9E7).withValues(alpha: 0.72),
          border: Border.all(
            color: ext.isDark
                ? Colors.white.withValues(alpha: 0.05)
                : const Color(0x1C201C34),
          ),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => _toggleTask(task),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(7),
                    color: task.done ? accent : Colors.transparent,
                    border: Border.all(
                      color: task.done
                          ? accent
                          : accent.withValues(alpha: ext.isDark ? 0.65 : 0.80),
                      width: 1.5,
                    ),
                  ),
                  child: task.done
                      ? const Icon(Icons.check_rounded, size: 15, color: Color(0xFF14111F))
                      : null,
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Text(
                    task.title,
                    style: KikiTheme.monoStyle(
                      fontSize: 13.5,
                      color: task.done ? ext.ink2 : ext.ink,
                      decoration: task.done ? TextDecoration.lineThrough : null,
                    ),
                  ),
                ),
                // Выровненные правые кнопки `.t-acts`
                if (repLabel != null) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(7),
                      color: lilac.withValues(alpha: ext.isDark ? 0.14 : 0.16),
                      border: Border.all(color: lilac.withValues(alpha: 0.34)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.repeat_rounded, size: 12, color: lilac),
                        const SizedBox(width: 4),
                        Text(
                          repLabel,
                          style: KikiTheme.monoStyle(fontSize: 11, color: lilac),
                        ),
                      ],
                    ),
                  ),
                ] else if (dateLabel != null) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(7),
                      color: ext.isDark
                          ? Colors.white.withValues(alpha: 0.05)
                          : ext.surface,
                      border: Border.all(color: ext.line),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.event_rounded, size: 12, color: ext.ink2),
                        const SizedBox(width: 4),
                        Text(
                          dateLabel,
                          style: KikiTheme.monoStyle(fontSize: 11, color: ext.ink2),
                        ),
                      ],
                    ),
                  ),
                ],
                if (widget.list.canEdit) ...[
                  const SizedBox(width: 4),
                  InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => _deleteTask(task),
                    child: Padding(
                      padding: const EdgeInsets.all(5),
                      child: Icon(
                        Icons.delete_outline_rounded,
                        size: 16,
                        color: ext.ink2.withValues(alpha: 0.65),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
