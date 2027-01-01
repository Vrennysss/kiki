import 'package:material_ui/material_ui.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../utils/regular_logic.dart';
import 'dot_card.dart';
import 'kiki_controls.dart';

enum RegularTimelineMode {
  /// Экран «Сегодня» (`RegularSoon`): просроченные + ближайшие (кроме сегодняшних, они уже в «Сегодня»).
  soon,

  /// Экран «Списки задач» (`RegularCard`): просроченные + сегодняшние (1-клик) + ближайшие + бейдж статуса.
  full,
}

/// «Космический таймлайн» регулярных задач (Вариант C из `RegularUpcoming.tsx` + `regular.css`).
/// Горизонтальная орбита с узлами-датами, коралловой пунктирной линией для просроченных и 1-клик отметкой.
class RegularTimelineCard extends StatefulWidget {
  final AppState appState;
  final TaskList? regularList;
  final RegularTimelineMode mode;
  final VoidCallback onOpenAll;

  const RegularTimelineCard({
    super.key,
    required this.appState,
    required this.regularList,
    required this.mode,
    required this.onOpenAll,
  });

  @override
  State<RegularTimelineCard> createState() => _RegularTimelineCardState();
}

class _RegularTimelineCardState extends State<RegularTimelineCard> {
  bool _loading = false;
  List<TaskItem> _tasks = const [];
  List<DeadlineTask> _pastDeadlines = const [];
  final Set<String> _busyKeys = {};
  final Map<String, RegularHit> _resolvedOverdue = {};
  int? _loadedListId;
  int _lastVersion = -1;

  String get _todayIso => formatYmd(DateTime.now());

  @override
  void initState() {
    super.initState();
    _lastVersion = widget.appState.listsVersion;
    widget.appState.addListener(_onAppStateChanged);
    _loadData();
  }

  @override
  void didUpdateWidget(covariant RegularTimelineCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.regularList?.id != widget.regularList?.id) {
      _loadData();
    }
  }

  void _onAppStateChanged() {
    if (!mounted) return;
    if (widget.appState.listsVersion != _lastVersion) {
      _lastVersion = widget.appState.listsVersion;
      _loadData(silent: true);
    }
  }

  @override
  void dispose() {
    widget.appState.removeListener(_onAppStateChanged);
    super.dispose();
  }

  Future<void> _loadData({bool silent = false}) async {
    final list = widget.regularList;
    if (list == null || list.myStatus == 'pending') return;
    if (!silent && _loadedListId != list.id) {
      setState(() => _loading = true);
    }
    final now = DateTime.now();
    final todayIso = formatYmd(now);
    final fromPast = formatYmd(now.subtract(const Duration(days: 14)));
    final toPast = formatYmd(now.subtract(const Duration(days: 1)));

    try {
      final api = widget.appState.api;
      final tasksF = api.getListTasks(list.id, dateYmd: todayIso);
      final pastF = api
          .getDeadlines(fromYmd: fromPast, toYmd: toPast)
          .catchError((_) => const DeadlinesResponse(lists: [], tasks: []));

      final tasks = await tasksF;
      final past = await pastF;
      if (!mounted) return;
      setState(() {
        _tasks = tasks;
        _pastDeadlines = past.tasks;
        _loadedListId = list.id;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  bool _isTodayDone(TaskItem t) => t.occurrence == _todayIso && t.done;

  Future<void> _toggleToday(TaskItem task) async {
    final list = widget.regularList;
    if (list == null || !list.canEdit) return;
    final key = 'today-${task.id}';
    if (_busyKeys.contains(key)) return;
    _busyKeys.add(key);

    final mark = !_isTodayDone(task);
    final prev = task;
    setState(() {
      _tasks = _tasks
          .map((t) => t.id == task.id ? t.copyWith(done: mark, occurrence: _todayIso) : t)
          .toList();
    });

    try {
      await widget.appState.api.patchTask(
        task.id,
        done: mark,
        occurrence: _todayIso,
        dateYmd: _todayIso,
      );
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (mounted) {
        setState(() {
          _tasks = _tasks.map((t) => t.id == task.id ? prev : t).toList();
        });
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      _busyKeys.remove(key);
    }
  }

  Future<void> _toggleOverdue(RegularHit hit, bool currentlyDone) async {
    final list = widget.regularList;
    if (list == null || !list.canEdit) return;
    final key = '${hit.task.id}-${hit.date}';
    if (_busyKeys.contains(key)) return;
    _busyKeys.add(key);

    final mark = !currentlyDone;
    setState(() {
      if (mark) {
        _resolvedOverdue[key] = hit;
      } else {
        _resolvedOverdue.remove(key);
      }
      _pastDeadlines = _pastDeadlines
          .map((d) => (d.id == hit.task.id && d.listId == hit.task.listId && d.date == hit.date)
              ? d.copyWith(done: mark)
              : d)
          .toList();
      if (hit.task.occurrence == hit.date) {
        _tasks = _tasks
            .map((t) => t.id == hit.task.id ? t.copyWith(done: mark) : t)
            .toList();
      }
    });

    try {
      await widget.appState.api.patchTask(
        hit.task.id,
        done: mark,
        occurrence: hit.date,
        dateYmd: _todayIso,
      );
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (mounted) {
        setState(() {
          if (mark) {
            _resolvedOverdue.remove(key);
          } else {
            _resolvedOverdue[key] = hit;
          }
          _pastDeadlines = _pastDeadlines
              .map((d) => (d.id == hit.task.id && d.listId == hit.task.listId && d.date == hit.date)
                  ? d.copyWith(done: !mark)
                  : d)
              .toList();
        });
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      _busyKeys.remove(key);
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = widget.regularList;
    if (list == null) {
      if (widget.mode == RegularTimelineMode.soon) return const SizedBox.shrink();
      return _buildEmptyOrbit(context);
    }

    final ext = KikiThemeExt.of(context);
    final todayIso = _todayIso;
    final repeating = _tasks.where((t) => t.repeat != null).toList();

    // Просроченные
    final baseOverdue = overdueRegularHits(
      repeating,
      todayIso,
      pastDeadlines: _pastDeadlines,
      limit: 5,
    );
    final mergedOverdue = <String, (RegularHit, bool)>{};
    for (final h in baseOverdue) {
      final k = '${h.task.id}-${h.date}';
      mergedOverdue[k] = (h, _resolvedOverdue.containsKey(k));
    }
    for (final entry in _resolvedOverdue.entries) {
      mergedOverdue.putIfAbsent(entry.key, () => (entry.value, true));
    }
    final overdueList = mergedOverdue.values.toList()
      ..sort((a, b) => a.$1.date.compareTo(b.$1.date));
    final overdueVisible = overdueList.take(5).toList();
    final overdueActiveCount = overdueList.where((e) => !e.$2).length;

    if (widget.mode == RegularTimelineMode.soon) {
      final futureLimit = (5 - overdueVisible.length).clamp(0, 5);
      final soon = nextRegularHits(repeating, todayIso, count: 10)
          .take(futureLimit)
          .toList();

      if (!_loading && overdueVisible.isEmpty && soon.isEmpty) {
        return const SizedBox.shrink();
      }
      if (_loading && overdueVisible.isEmpty && soon.isEmpty) {
        return const SizedBox.shrink();
      }

      return _buildOrbitCard(
        context,
        ext: ext,
        title: 'Ближайшие регулярные',
        actionLabel: 'Все',
        statusBadge: null,
        overdueVisible: overdueVisible,
        overdueActiveCount: overdueActiveCount,
        showIdleToday: false,
        futureOrToday: soon,
      );
    }

    // Режим full (для «Списки задач»)
    if (!_loading && repeating.isEmpty) {
      return _buildEmptyOrbit(context);
    }

    final todayHits = regularInWindow(repeating, todayIso, 1);
    final todayDone = todayHits.where((h) => _isTodayDone(h.task)).length;
    final left = todayHits.length - todayDone;
    final String badgeText;
    final _BadgeTone badgeTone;
    if (todayHits.isEmpty) {
      badgeText = 'сегодня: нет';
      badgeTone = _BadgeTone.neutral;
    } else if (left == 0) {
      badgeText = 'сегодня: всё сделано';
      badgeTone = _BadgeTone.done;
    } else {
      badgeText = 'сегодня: $left';
      badgeTone = _BadgeTone.active;
    }

    final next = nextRegularHits(repeating, todayIso, count: 5);
    final hasToday = todayHits.isNotEmpty;
    final slotsLeft = (5 - overdueVisible.length).clamp(0, 5);
    final showIdleToday = !hasToday && slotsLeft > 0;
    final visible = hasToday
        ? next.take(slotsLeft).toList()
        : next.take((slotsLeft - 1).clamp(0, 5)).toList();

    return _buildOrbitCard(
      context,
      ext: ext,
      title: 'Регулярные задачи',
      actionLabel: 'Все правила',
      statusBadge: (badgeText, badgeTone),
      overdueVisible: overdueVisible,
      overdueActiveCount: overdueActiveCount,
      showIdleToday: showIdleToday,
      futureOrToday: visible,
    );
  }

  Widget _buildEmptyOrbit(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
      child: Row(
        children: [
          Text('✦', style: TextStyle(fontSize: 16, color: ext.o1)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Пока нет регулярных задач',
                  style: KikiTheme.tekturStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: ext.ink,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Добавьте повторяющееся дело — узлы появятся на орбите по датам',
                  style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          KikiMatteButton(
            height: 34,
            icon: const Icon(Icons.add_rounded, size: 16),
            label: 'Добавить',
            onPressed: widget.onOpenAll,
          ),
        ],
      ),
    );
  }

  Widget _buildOrbitCard(
    BuildContext context, {
    required KikiThemeExt ext,
    required String title,
    required String actionLabel,
    required (String, _BadgeTone)? statusBadge,
    required List<(RegularHit, bool)> overdueVisible,
    required int overdueActiveCount,
    required bool showIdleToday,
    required List<RegularHit> futureOrToday,
  }) {
    final coral = ext.danger;
    final mint = spaceAccentByName('mint', ext.isDark);
    final todayIso = _todayIso;
    final canEdit = widget.regularList?.canEdit ?? false;

    final nodes = <_OrbitNodeData>[];
    for (final (hit, done) in overdueVisible) {
      nodes.add(_OrbitNodeData(
        kind: _OrbitNodeKind.overdue,
        dateIso: hit.date,
        task: hit.task,
        done: done,
        onTap: canEdit ? () => _toggleOverdue(hit, done) : null,
      ));
    }
    if (showIdleToday) {
      nodes.add(_OrbitNodeData(
        kind: _OrbitNodeKind.idle,
        dateIso: todayIso,
      ));
    }
    for (final hit in futureOrToday) {
      final isToday = hit.date == todayIso;
      final done = isToday && _isTodayDone(hit.task);
      nodes.add(_OrbitNodeData(
        kind: isToday ? _OrbitNodeKind.today : _OrbitNodeKind.future,
        dateIso: hit.date,
        task: hit.task,
        done: done,
        onTap: (isToday && canEdit) ? () => _toggleToday(hit.task) : null,
      ));
    }

    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.fromLTRB(18, 15, 18, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Шапка панели орбиты
          Wrap(
            spacing: 8,
            runSpacing: 6,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.repeat_rounded, size: 17, color: ext.o1),
                      const SizedBox(width: 7),
                      Text(
                        title,
                        style: KikiTheme.tekturStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                          color: ext.ink,
                        ),
                      ),
                    ],
                  ),
                  if (statusBadge != null)
                    _buildStatusPill(ext, statusBadge.$1, statusBadge.$2, mint),
                  if (overdueActiveCount > 0)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        color: coral.withValues(alpha: ext.isDark ? 0.13 : 0.14),
                        border: Border.all(
                          color: coral.withValues(alpha: ext.isDark ? 0.36 : 0.42),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 5,
                            height: 5,
                            decoration: BoxDecoration(shape: BoxShape.circle, color: coral),
                          ),
                          const SizedBox(width: 5),
                          Text(
                            pluralOverdue(overdueActiveCount),
                            style: KikiTheme.monoStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              color: coral,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
              KikiQuietLink(
                label: actionLabel,
                showArrow: true,
                onTap: widget.onOpenAll,
              ),
            ],
          ),
          const SizedBox(height: 14),
          // Орбитальный трек
          LayoutBuilder(
            builder: (context, constraints) {
              if (nodes.isEmpty) return const SizedBox.shrink();
              final isNarrow = constraints.maxWidth < 520;
              if (isNarrow) {
                return _buildVerticalOrbit(ext, nodes, coral, mint);
              }
              return _buildHorizontalOrbit(
                ext,
                nodes,
                overdueCols: overdueActiveCount > 0 ? overdueVisible.length : 0,
                coral: coral,
                mint: mint,
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildStatusPill(KikiThemeExt ext, String text, _BadgeTone tone, Color mint) {
    final Color fg;
    final Color bg;
    final Color border;
    switch (tone) {
      case _BadgeTone.active:
        fg = ext.o1;
        bg = ext.o1.withValues(alpha: 0.12);
        border = ext.o1.withValues(alpha: 0.34);
      case _BadgeTone.done:
        fg = mint;
        bg = mint.withValues(alpha: ext.isDark ? 0.13 : 0.18);
        border = mint.withValues(alpha: 0.34);
      case _BadgeTone.neutral:
        fg = ext.ink2;
        bg = ext.ink.withValues(alpha: 0.05);
        border = ext.ink.withValues(alpha: 0.12);
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: bg,
        border: Border.all(color: border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 5,
            height: 5,
            decoration: BoxDecoration(shape: BoxShape.circle, color: fg),
          ),
          const SizedBox(width: 5),
          Text(
            text,
            style: KikiTheme.monoStyle(fontSize: 11, fontWeight: FontWeight.w500, color: fg),
          ),
        ],
      ),
    );
  }

  Widget _buildHorizontalOrbit(
    KikiThemeExt ext,
    List<_OrbitNodeData> nodes, {
    required int overdueCols,
    required Color coral,
    required Color mint,
  }) {
    return Stack(
      children: [
        // Горизонтальная линия орбиты (коралловый пунктир на просроченных + градиент далее)
        Positioned(
          left: 12,
          right: 12,
          top: 29,
          height: 2,
          child: CustomPaint(
            painter: _OrbitTrackPainter(
              totalCols: nodes.length,
              overdueCols: overdueCols,
              accent: ext.isDark ? ext.palette.c2 : ext.o1,
              coral: coral,
              ink: ext.ink,
            ),
          ),
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: List.generate(nodes.length, (i) {
            return Expanded(
              child: Padding(
                padding: EdgeInsets.only(right: i == nodes.length - 1 ? 0 : 10),
                child: _buildOrbitNode(ext, nodes[i], coral, mint),
              ),
            );
          }),
        ),
      ],
    );
  }

  Widget _buildVerticalOrbit(
    KikiThemeExt ext,
    List<_OrbitNodeData> nodes,
    Color coral,
    Color mint,
  ) {
    return Column(
      children: List.generate(nodes.length, (i) {
        final node = nodes[i];
        return Padding(
          padding: EdgeInsets.only(bottom: i == nodes.length - 1 ? 0 : 10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildOrbPip(ext, node, coral, mint),
              const SizedBox(width: 12),
              Expanded(child: _buildNodeBody(ext, node, coral, mint, includeDate: true)),
            ],
          ),
        );
      }),
    );
  }

  Widget _buildOrbitNode(
    KikiThemeExt ext,
    _OrbitNodeData node,
    Color coral,
    Color mint,
  ) {
    final todayIso = _todayIso;
    final dateText = node.kind == _OrbitNodeKind.idle
        ? 'Сегодня · ${dayMonthShort(todayIso)}'
        : orbitNodeDateLabel(node.dateIso, todayIso, done: node.done);
    final Color dateColor;
    if (node.done) {
      dateColor = mint;
    } else if (node.kind == _OrbitNodeKind.overdue) {
      dateColor = coral;
    } else if (node.kind == _OrbitNodeKind.today) {
      dateColor = ext.o1;
    } else {
      dateColor = ext.ink2;
    }

    Widget content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: 18,
          child: Row(
            children: [
              if (node.kind == _OrbitNodeKind.overdue && !node.done) ...[
                Container(
                  width: 5,
                  height: 5,
                  margin: const EdgeInsets.only(right: 5),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: coral),
                ),
              ],
              Expanded(
                child: Text(
                  dateText,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: KikiTheme.monoStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w600,
                    color: dateColor,
                  ),
                ),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 24,
          child: Align(
            alignment: Alignment.centerLeft,
            child: _buildOrbPip(ext, node, coral, mint),
          ),
        ),
        const SizedBox(height: 4),
        _buildNodeBody(ext, node, coral, mint, includeDate: false),
      ],
    );

    if (node.onTap != null) {
      content = Tooltip(
        message: untilTooltip(node.dateIso, todayIso, done: node.done),
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: node.onTap,
          child: Padding(
            padding: const EdgeInsets.all(2),
            child: content,
          ),
        ),
      );
    }

    return content;
  }

  Widget _buildOrbPip(
    KikiThemeExt ext,
    _OrbitNodeData node,
    Color coral,
    Color mint,
  ) {
    final surf = ext.surface;
    if (node.kind == _OrbitNodeKind.idle) {
      return Container(
        width: 18,
        height: 18,
        margin: const EdgeInsets.only(left: 2),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: surf,
          border: Border.all(color: ext.ink2.withValues(alpha: 0.55), width: 1.7),
          boxShadow: [BoxShadow(color: surf, spreadRadius: 2.5)],
        ),
      );
    }

    final ruleCol = node.task != null
        ? spaceAccentByName(ruleColorName(node.task!.id), ext.isDark)
        : ext.o1;

    if (node.done) {
      return Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: ext.isDark
              ? Color.lerp(const Color(0xFF0A1A14), mint, 0.25)
              : mint,
          border: Border.all(color: mint, width: 1.8),
          boxShadow: [BoxShadow(color: surf, spreadRadius: 2.5)],
        ),
        child: Icon(
          Icons.check_rounded,
          size: 13,
          color: ext.isDark ? mint : Colors.white,
        ),
      );
    }

    final isOverdue = node.kind == _OrbitNodeKind.overdue;
    final isToday = node.kind == _OrbitNodeKind.today;
    final pipAccent = isOverdue
        ? coral
        : (isToday ? (ext.isDark ? ext.palette.c2 : ext.o1) : ruleCol);

    return Container(
      width: 22,
      height: 22,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: (isOverdue || isToday)
            ? Color.lerp(surf, pipAccent, ext.isDark ? 0.20 : 0.16)
            : surf,
        border: Border.all(
          color: (isOverdue || isToday)
              ? pipAccent
              : pipAccent.withValues(alpha: ext.isDark ? 0.58 : 0.52),
          width: (isOverdue || isToday) ? 2.0 : 1.7,
        ),
        boxShadow: [
          BoxShadow(color: surf, spreadRadius: 2.5),
          if (isOverdue || isToday)
            BoxShadow(
              color: pipAccent.withValues(alpha: ext.isDark ? 0.42 : 0.26),
              blurRadius: 10,
              spreadRadius: 1,
            ),
        ],
      ),
      child: Container(
        width: 9,
        height: 9,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: isToday && ext.isDark ? ext.kh : pipAccent,
        ),
      ),
    );
  }

  Widget _buildNodeBody(
    KikiThemeExt ext,
    _OrbitNodeData node,
    Color coral,
    Color mint, {
    required bool includeDate,
  }) {
    final todayIso = _todayIso;
    if (node.kind == _OrbitNodeKind.idle) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (includeDate)
            Text(
              'Сегодня · ${dayMonthShort(todayIso)}',
              style: KikiTheme.monoStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: ext.ink2),
            ),
          Text(
            'На сегодня повторов нет',
            style: KikiTheme.monoStyle(fontSize: 12, fontWeight: FontWeight.w500, color: ext.ink2),
          ),
          const SizedBox(height: 2),
          Text(
            'орбита свободна',
            style: KikiTheme.monoStyle(fontSize: 11, color: ext.ink2.withValues(alpha: 0.78)),
          ),
        ],
      );
    }

    final task = node.task!;
    final repShort = task.repeat != null ? repeatCompactLabel(task.repeat!) : null;
    final untilShort = untilCompactLabel(node.dateIso, todayIso, done: node.done);
    final isOverdue = node.kind == _OrbitNodeKind.overdue && !node.done;
    final isToday = node.kind == _OrbitNodeKind.today && !node.done;

    final Color untilFg;
    final Color untilBg;
    final Color untilBorder;
    if (node.done) {
      untilFg = mint;
      untilBg = mint.withValues(alpha: ext.isDark ? 0.13 : 0.18);
      untilBorder = mint.withValues(alpha: 0.32);
    } else if (isOverdue) {
      untilFg = coral;
      untilBg = coral.withValues(alpha: ext.isDark ? 0.13 : 0.14);
      untilBorder = coral.withValues(alpha: 0.38);
    } else if (isToday) {
      untilFg = ext.o1;
      untilBg = ext.o1.withValues(alpha: 0.12);
      untilBorder = ext.o1.withValues(alpha: 0.34);
    } else {
      untilFg = ext.ink2;
      untilBg = ext.isDark ? Colors.white.withValues(alpha: 0.045) : const Color(0x16201C34);
      untilBorder = ext.isDark ? Colors.white.withValues(alpha: 0.10) : const Color(0x28201C34);
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (includeDate) ...[
          Text(
            orbitNodeDateLabel(node.dateIso, todayIso, done: node.done),
            style: KikiTheme.monoStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              color: node.done
                  ? mint
                  : (isOverdue ? coral : (isToday ? ext.o1 : ext.ink2)),
            ),
          ),
          const SizedBox(height: 2),
        ],
        Text(
          task.title,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: KikiTheme.monoStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
            color: node.done ? ext.ink2.withValues(alpha: 0.6) : ext.ink,
            decoration: node.done ? TextDecoration.lineThrough : null,
            height: 1.32,
          ),
        ),
        const SizedBox(height: 5),
        Wrap(
          spacing: 4,
          runSpacing: 4,
          children: [
            if (repShort != null)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 5.5, vertical: 1.5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(6),
                  color: ext.isDark
                      ? Colors.white.withValues(alpha: 0.045)
                      : const Color(0x16201C34),
                  border: Border.all(
                    color: ext.isDark
                        ? Colors.white.withValues(alpha: 0.10)
                        : const Color(0x28201C34),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.repeat_rounded, size: 11, color: ext.ink2),
                    const SizedBox(width: 3),
                    Text(
                      repShort,
                      style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                    ),
                  ],
                ),
              ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 5.5, vertical: 1.5),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(6),
                color: untilBg,
                border: Border.all(color: untilBorder),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (node.done)
                    Icon(Icons.check_rounded, size: 11, color: untilFg)
                  else if (isToday)
                    Text('✦', style: TextStyle(fontSize: 9.5, color: untilFg))
                  else if (!isOverdue)
                    Icon(Icons.schedule_rounded, size: 10.5, color: untilFg),
                  if (!isOverdue) const SizedBox(width: 3),
                  Text(
                    untilShort,
                    style: KikiTheme.monoStyle(
                      fontSize: 10.5,
                      fontWeight: isOverdue ? FontWeight.w600 : FontWeight.w500,
                      color: untilFg,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}

enum _BadgeTone { neutral, active, done }

enum _OrbitNodeKind { overdue, today, future, idle }

class _OrbitNodeData {
  final _OrbitNodeKind kind;
  final String dateIso;
  final TaskItem? task;
  final bool done;
  final VoidCallback? onTap;

  const _OrbitNodeData({
    required this.kind,
    required this.dateIso,
    this.task,
    this.done = false,
    this.onTap,
  });
}

class _OrbitTrackPainter extends CustomPainter {
  final int totalCols;
  final int overdueCols;
  final Color accent;
  final Color coral;
  final Color ink;

  const _OrbitTrackPainter({
    required this.totalCols,
    required this.overdueCols,
    required this.accent,
    required this.coral,
    required this.ink,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (totalCols <= 0 || size.width <= 0) return;
    final y = size.height / 2;
    final overFrac = (overdueCols / totalCols).clamp(0.0, 1.0);
    final splitX = size.width * overFrac;

    // 1. Коралловая пунктирная линия для просроченных узлов
    if (overdueCols > 0) {
      final dashPaint = Paint()
        ..color = coral.withValues(alpha: 0.74)
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.butt;
      double x = 0;
      const dash = 5.0;
      const gap = 4.0;
      final maxX = overdueCols >= totalCols ? size.width : splitX;
      while (x < maxX) {
        final endX = (x + dash).clamp(0.0, maxX);
        canvas.drawLine(Offset(x, y), Offset(endX, y), dashPaint);
        x += dash + gap;
      }
    }

    // 2. Градиентная орбитальная линия для сегодняшних и будущих узлов
    if (overdueCols < totalCols) {
      final startX = overdueCols > 0 ? splitX : 0.0;
      final lineRect = Rect.fromLTWH(startX, 0, size.width - startX, size.height);
      final linePaint = Paint()
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.round
        ..shader = LinearGradient(
          colors: [
            accent,
            Color.lerp(accent, ink.withValues(alpha: 0.24), 0.55)!,
            ink.withValues(alpha: 0.18),
            ink.withValues(alpha: 0.08),
          ],
          stops: const [0.0, 0.32, 0.74, 1.0],
        ).createShader(lineRect);
      canvas.drawLine(Offset(startX, y), Offset(size.width, y), linePaint);
    }
  }

  @override
  bool shouldRepaint(covariant _OrbitTrackPainter old) =>
      old.totalCols != totalCols ||
      old.overdueCols != overdueCols ||
      old.accent != accent ||
      old.coral != coral ||
      old.ink != ink;
}
