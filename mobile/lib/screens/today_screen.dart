import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../api/kiki_api.dart';
import '../data/space_quotes.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../utils/regular_logic.dart';
import '../widgets/cover_backdrop.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/led_progress.dart';
import '../widgets/regular_timeline.dart';

class TodayScreen extends StatefulWidget {
  final AppState appState;

  const TodayScreen({
    super.key,
    required this.appState,
  });

  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen> {
  final _quickAddController = TextEditingController();
  final _quickAddFocus = FocusNode();
  bool _loading = true;
  bool _adding = false;
  String? _error;

  List<TodayGroup> _groups = const [];
  List<CalEvent> _events = const [];
  Map<int, KikiCalendar> _calendars = const {};
  List<TaskList> _lists = const [];
  List<NoteItem> _notes = const [];
  int _lastSeenVersion = -1;

  @override
  void initState() {
    super.initState();
    _lastSeenVersion = widget.appState.listsVersion;
    widget.appState.addListener(_onAppStateChanged);
    _loadAll();
  }

  void _onAppStateChanged() {
    if (!mounted) return;
    if (widget.appState.listsVersion != _lastSeenVersion) {
      _lastSeenVersion = widget.appState.listsVersion;
      _loadAll(silent: true);
    }
  }

  @override
  void dispose() {
    widget.appState.removeListener(_onAppStateChanged);
    _quickAddController.dispose();
    _quickAddFocus.dispose();
    super.dispose();
  }

  DateTime _dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);

  bool _isMultiDay(CalEvent ev) => _dateOnly(ev.startsAt) != _dateOnly(ev.endsAt);

  Future<void> _loadAll({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    final now = DateTime.now();
    final todayYmd = formatYmd(now);
    final monthFirst = DateTime(now.year, now.month, 1);
    final gridStart = monthFirst.subtract(Duration(days: monthFirst.weekday - 1));
    final monthEnd = DateTime(now.year, now.month + 1, 7, 23, 59, 59);

    try {
      final api = widget.appState.api;
      final todayFuture = api.getToday(todayYmd);
      final eventsFuture = api
          .getEvents(from: gridStart, to: monthEnd)
          .catchError((_) => <CalEvent>[]);
      final calendarsFuture = api.getCalendars().catchError((_) => <KikiCalendar>[]);
      final listsFuture = api.getLists().catchError((_) => <TaskList>[]);
      final notesFuture = api.getNotes(view: 'active').catchError((_) => <NoteItem>[]);

      final todayRes = await todayFuture;
      final events = await eventsFuture;
      final calendars = await calendarsFuture;
      final lists = await listsFuture;
      final notes = await notesFuture;

      if (!mounted) return;
      setState(() {
        _groups = todayRes.groups;
        _events = events;
        _calendars = {for (final c in calendars) c.id: c};
        _lists = lists;
        _notes = notes;
        _loading = false;
        _error = null;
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
        _error = 'Не удалось загрузить экран «Сегодня».';
        _loading = false;
      });
    }
  }

  TaskList? _resolveQuickAddList() {
    for (final l in _lists) {
      if (l.isPersonal && !l.isRegular && !l.archived && l.name == 'Личное') return l;
    }
    for (final l in _lists) {
      if (l.isPersonal && !l.isRegular && !l.archived) return l;
    }
    for (final l in _lists) {
      if (!l.isRegular && !l.archived && l.myStatus != 'pending') return l;
    }
    return _lists.isNotEmpty ? _lists.first : null;
  }

  TaskList? get _regularList {
    for (final l in _lists) {
      if (l.isRegular && l.myStatus != 'pending') return l;
    }
    return null;
  }

  Future<void> _quickAddTask() async {
    final text = _quickAddController.text.trim();
    if (text.isEmpty || _adding) return;

    final target = _resolveQuickAddList();
    if (target == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Сначала создайте список в разделе «Списки».')),
      );
      return;
    }

    setState(() => _adding = true);
    try {
      final todayYmd = formatYmd(DateTime.now());
      await widget.appState.api.createTask(
        target.id,
        title: text,
        dateYmd: todayYmd,
      );
      _quickAddController.clear();
      await _loadAll(silent: true);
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

  Future<void> _toggleTask(int groupIndex, int taskIndex) async {
    final group = _groups[groupIndex];
    final task = group.tasks[taskIndex];
    final nextDone = !task.done;

    setState(() {
      final updatedTasks = List<TaskItem>.from(group.tasks);
      updatedTasks[taskIndex] = task.copyWith(done: nextDone);
      final updatedGroups = List<TodayGroup>.from(_groups);
      updatedGroups[groupIndex] = TodayGroup(list: group.list, tasks: updatedTasks);
      _groups = updatedGroups;
    });

    try {
      final updated = await widget.appState.api.patchTask(
        task.id,
        done: nextDone,
        occurrence: task.isRecurring ? (task.occurrence ?? formatYmd(DateTime.now())) : null,
      );
      if (!mounted) return;
      setState(() {
        final curGroup = _groups[groupIndex];
        final updatedTasks = List<TaskItem>.from(curGroup.tasks);
        if (taskIndex < updatedTasks.length && updatedTasks[taskIndex].id == task.id) {
          updatedTasks[taskIndex] = updated;
          final updatedGroups = List<TodayGroup>.from(_groups);
          updatedGroups[groupIndex] = TodayGroup(list: curGroup.list, tasks: updatedTasks);
          _groups = updatedGroups;
        }
      });
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        final curGroup = _groups[groupIndex];
        final revertedTasks = List<TaskItem>.from(curGroup.tasks);
        if (taskIndex < revertedTasks.length && revertedTasks[taskIndex].id == task.id) {
          revertedTasks[taskIndex] = task;
          final revertedGroups = List<TodayGroup>.from(_groups);
          revertedGroups[groupIndex] = TodayGroup(list: curGroup.list, tasks: revertedTasks);
          _groups = revertedGroups;
        }
      });
      final msg = e is KikiApiException ? e.message : 'Не удалось обновить задачу.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
  }

  Future<void> _openQuickCreateList() async {
    final nameCtrl = TextEditingController();
    String color = kSpaceColors.first.keyName;
    final created = await showDialog<TaskList>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) {
          final ext = KikiThemeExt.of(ctx);
          return AlertDialog(
            title: Text('Новый список', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink)),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextField(
                  controller: nameCtrl,
                  autofocus: true,
                  decoration: const InputDecoration(labelText: 'Название списка'),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: kSpaceColors.map((spec) {
                    final col = spaceAccentByName(spec.keyName, ext.isDark);
                    final sel = color == spec.keyName;
                    return InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () => setDlg(() => color = spec.keyName),
                      child: Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: col,
                          border: sel ? Border.all(color: ext.ink, width: 2.2) : null,
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),
            actions: [
              TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Отмена')),
              FilledButton(
                onPressed: () async {
                  final name = nameCtrl.text.trim();
                  if (name.isEmpty) return;
                  try {
                    final res = await widget.appState.api.createList(name: name, color: color);
                    if (ctx.mounted) Navigator.of(ctx).pop(res);
                  } catch (e) {
                    if (ctx.mounted) {
                      ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.toString())));
                    }
                  }
                },
                child: const Text('Создать'),
              ),
            ],
          );
        },
      ),
    );
    nameCtrl.dispose();
    if (created != null && mounted) {
      await _loadAll(silent: true);
      widget.appState.notifyDataChanged();
    }
  }

  Future<void> _openQuickCreateNote() async {
    final titleCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();
    final created = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Новая заметка', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: titleCtrl,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'Заголовок'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: bodyCtrl,
              minLines: 3,
              maxLines: 5,
              decoration: const InputDecoration(labelText: 'Текст заметки'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          FilledButton(
            onPressed: () async {
              final title = titleCtrl.text.trim();
              final body = bodyCtrl.text.trim();
              if (title.isEmpty && body.isEmpty) return;
              final rnd = Random();
              final col = kSpaceColors[rnd.nextInt(kSpaceColors.length)].keyName;
              final preset = kNoteCoverKeys[rnd.nextInt(kNoteCoverKeys.length)];
              try {
                await widget.appState.api.createNote(
                  title: title,
                  body: body.isEmpty ? '' : '<p>$body</p>',
                  color: col,
                  coverPreset: preset,
                );
                if (ctx.mounted) Navigator.of(ctx).pop(true);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.toString())));
                }
              }
            },
            child: const Text('Создать'),
          ),
        ],
      ),
    );
    titleCtrl.dispose();
    bodyCtrl.dispose();
    if (created == true && mounted) {
      await _loadAll(silent: true);
      widget.appState.notifyDataChanged();
    }
  }

  String _greeting(DateTime now) {
    final h = now.hour;
    if (h >= 5 && h < 11) return 'Доброе утро';
    if (h >= 11 && h < 17) return 'Добрый день';
    if (h >= 17 && h < 23) return 'Добрый вечер';
    return 'Доброй ночи';
  }

  String _russianDate(DateTime d) {
    const weekdays = [
      'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье',
    ];
    const monthsGen = [
      'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
      'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
    ];
    return '${weekdays[d.weekday - 1]}, ${d.day} ${monthsGen[d.month - 1]}';
  }

  String _russianMonth(int month) {
    const months = [
      'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
      'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
    ];
    return months[(month - 1).clamp(0, 11)];
  }

  String _plural(int n, String one, String few, String many) {
    final d = n % 10;
    final dd = n % 100;
    if (d == 1 && dd != 11) return '$n $one';
    if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return '$n $few';
    return '$n $many';
  }

  String _fmtShortDate(String iso) {
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return '';
    const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return '${d.day} ${months[d.month - 1]}';
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;
    final now = DateTime.now();
    final todayDate = _dateOnly(now);
    final name = widget.appState.user?.displayName.trim() ?? '';
    final quote = dailySpaceQuote(now);

    int totalTasks = 0;
    int doneTasks = 0;
    for (final g in _groups) {
      totalTasks += g.tasks.length;
      doneTasks += g.tasks.where((t) => t.done).length;
    }

    final visibleEvents = _events.where((e) {
      final cal = _calendars[e.calendarId];
      return cal == null || cal.visible;
    }).toList();
    final todayEventsCount = visibleEvents.where((ev) {
      final s = _dateOnly(ev.startsAt);
      final e = _dateOnly(ev.endsAt);
      return !todayDate.isBefore(s) && !todayDate.isAfter(e);
    }).length;

    return RefreshIndicator(
      color: accent,
      onRefresh: () => _loadAll(silent: true),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 860;
          final isWideHeader = constraints.maxWidth >= 1040;
          final isWideDuo = constraints.maxWidth >= 900;
          final pad = isWide ? 24.0 : 16.0;

          final titleBlock = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                name.isNotEmpty ? '${_greeting(now)}, $name' : _greeting(now),
                style: KikiTheme.displayStyle(
                  fontSize: isWide ? 30 : 25,
                  color: ext.ink,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                '${_russianDate(now)} · ${_plural(totalTasks, 'дело', 'дела', 'дел')} и ${_plural(todayEventsCount, 'событие', 'события', 'событий')}',
                style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
              ),
            ],
          );

          final quoteWidget = _SpaceQuoteSignal(quote: quote, accent: accent);
          final addActionBtn = KikiMatteButton(
            icon: const Icon(Icons.add_rounded, size: 17),
            label: 'Дело',
            onPressed: () => _quickAddFocus.requestFocus(),
          );

          final header = isWideHeader
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Flexible(flex: 4, child: titleBlock),
                    const SizedBox(width: 20),
                    Expanded(
                      flex: 5,
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 500),
                          child: quoteWidget,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    addActionBtn,
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: titleBlock),
                        const SizedBox(width: 10),
                        addActionBtn,
                      ],
                    ),
                    const SizedBox(height: 12),
                    quoteWidget,
                  ],
                );

          if (_loading) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.all(pad),
              children: [
                header,
                const SizedBox(height: 60),
                Center(child: CircularProgressIndicator(color: accent)),
              ],
            );
          }

          if (_error != null) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.all(pad),
              children: [
                header,
                const SizedBox(height: 24),
                DotCard(
                  accentColor: ext.danger,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _error!,
                        style: KikiTheme.monoStyle(fontSize: 13, color: ext.danger),
                      ),
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: _loadAll,
                        icon: const Icon(Icons.refresh_rounded, size: 18),
                        label: const Text('Повторить'),
                      ),
                    ],
                  ),
                ),
              ],
            );
          }

          final todayPanel = _buildTodayPanel(ext, doneTasks, totalTasks);
          final monthPanel = _buildMonthPanel(ext, now, visibleEvents);
          final regularPanel = RegularTimelineCard(
            appState: widget.appState,
            regularList: _regularList,
            mode: RegularTimelineMode.soon,
            onOpenAll: () {
              final rl = _regularList;
              if (rl != null) {
                widget.appState.openList(rl.id);
              } else {
                widget.appState.setTab(1);
              }
            },
          );
          final listsSection = _buildQuickListsSection(ext);
          final notesSection = _buildRecentNotesSection(ext);

          return Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1380),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.all(pad),
                children: [
                  header,
                  const SizedBox(height: 20),
                  if (isWide)
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 115, child: todayPanel),
                        const SizedBox(width: 18),
                        Expanded(flex: 100, child: monthPanel),
                      ],
                    )
                  else ...[
                    todayPanel,
                    const SizedBox(height: 16),
                    monthPanel,
                  ],
                  const SizedBox(height: 18),
                  regularPanel,
                  const SizedBox(height: 22),
                  if (isWideDuo)
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: listsSection),
                        const SizedBox(width: 18),
                        Expanded(child: notesSection),
                      ],
                    )
                  else ...[
                    listsSection,
                    const SizedBox(height: 18),
                    notesSection,
                  ],
                  const SizedBox(height: 24),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildTodayPanel(KikiThemeExt ext, int doneTasks, int totalTasks) {
    final flatTasks = <(int groupIdx, int taskIdx, TodayGroup group, TaskItem task)>[];
    for (int gi = 0; gi < _groups.length; gi++) {
      final g = _groups[gi];
      for (int ti = 0; ti < g.tasks.length; ti++) {
        flatTasks.add((gi, ti, g, g.tasks[ti]));
      }
    }
    final mint = spaceAccentByName('mint', ext.isDark);
    final todayYmd = formatYmd(DateTime.now());

    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text(
                'Сегодня',
                style: KikiTheme.tekturStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w600,
                  color: ext.ink,
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(999),
                  color: ext.ink.withValues(alpha: 0.06),
                ),
                child: Text(
                  totalTasks == 0 ? 'Свободный день' : '$doneTasks из $totalTasks готово',
                  style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          LedProgress(
            completed: doneTasks,
            total: totalTasks,
            segments: 20,
            height: 11,
            showCounter: false,
            inlinePercent: true,
          ),
          const SizedBox(height: 12),
          // Быстрое добавление `.td-add`
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 38,
                  child: TextField(
                    controller: _quickAddController,
                    focusNode: _quickAddFocus,
                    enabled: !_adding,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _quickAddTask(),
                    style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink),
                    decoration: InputDecoration(
                      hintText: 'Добавить дело на сегодня…',
                      contentPadding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: ext.line),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: ext.line),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: ext.o1.withValues(alpha: 0.65), width: 1.3),
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              KikiMatteButton(
                width: 38,
                height: 38,
                borderRadius: 10,
                ghost: true,
                tooltip: 'Добавить',
                onPressed: _adding ? null : _quickAddTask,
                icon: _adding
                    ? SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2, color: ext.o1),
                      )
                    : const Icon(Icons.add_rounded, size: 18),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (flatTasks.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 18),
              child: Column(
                children: [
                  Text(
                    'Ничего не намечено',
                    style: KikiTheme.monoStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: ext.ink,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Добавьте дело выше или загляните в списки.',
                    style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
                  ),
                ],
              ),
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: flatTasks.map((entry) {
                final (gi, ti, group, task) = entry;
                final listColor = spaceAccentByName(group.list.color, ext.isDark);
                final subParts = [
                  group.list.name,
                  if (task.isRecurring) 'регулярное',
                ].join(' · ');
                final whenText = (task.date != null && task.date!.isNotEmpty && task.date != todayYmd)
                    ? dayMonthShort(task.date!)
                    : '';

                return Container(
                  margin: const EdgeInsets.only(bottom: 5),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(11),
                    color: ext.isDark
                        ? ext.surface2.withValues(alpha: 0.56)
                        : const Color(0xFFDCD9E7),
                    border: Border.all(
                      color: ext.isDark
                          ? Colors.transparent
                          : const Color(0x1F201C34),
                    ),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
                    child: Row(
                      children: [
                        GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () => _toggleTask(gi, ti),
                          child: _TodayCheckbox(checked: task.done, mint: mint),
                        ),
                        const SizedBox(width: 11),
                        Expanded(
                          child: GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => widget.appState.openList(group.list.id),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  task.title,
                                  style: KikiTheme.monoStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w500,
                                    color: task.done
                                        ? ext.ink.withValues(alpha: 0.52)
                                        : ext.ink,
                                    decoration: task.done ? TextDecoration.lineThrough : null,
                                  ),
                                ),
                                const SizedBox(height: 1.5),
                                Text(
                                  subParts,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                                ),
                              ],
                            ),
                          ),
                        ),
                        if (whenText.isNotEmpty) ...[
                          const SizedBox(width: 8),
                          Text(
                            whenText,
                            style: KikiTheme.monoStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w500,
                              color: ext.ink2,
                            ),
                          ),
                        ],
                        const SizedBox(width: 8),
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: listColor,
                            boxShadow: ext.isDark
                                ? [BoxShadow(color: listColor.withValues(alpha: 0.5), blurRadius: 5)]
                                : null,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }

  Widget _buildMonthPanel(KikiThemeExt ext, DateTime now, List<CalEvent> visibleEvents) {
    final sortedEvents = List<CalEvent>.from(visibleEvents)
      ..sort((a, b) => a.startsAt.compareTo(b.startsAt));
    final todayDate = _dateOnly(now);

    final firstOfMonth = DateTime(now.year, now.month, 1);
    final gridStart = firstOfMonth.subtract(Duration(days: firstOfMonth.weekday - 1));
    final lastOfMonth = DateTime(now.year, now.month + 1, 0);
    final trailing = 7 - lastOfMonth.weekday;
    final gridEnd = lastOfMonth.add(Duration(days: trailing == 7 ? 0 : trailing));
    final totalDays = gridEnd.difference(gridStart).inDays + 1;
    final weekCount = (totalDays / 7).ceil();

    // Собираем однодневные точки и многодневные полосы (отпуска/периоды)
    final singleDotByDay = <String, Color>{};
    final spanByDay = <String, (int evId, Color col)>{};

    for (final ev in sortedEvents) {
      final cal = _calendars[ev.calendarId];
      final color = spaceAccentByName(cal?.color ?? 'sky', ext.isDark);
      final s = _dateOnly(ev.startsAt);
      final e = _dateOnly(ev.endsAt);
      final multi = _isMultiDay(ev);
      var cursor = s.isBefore(gridStart) ? gridStart : s;
      int guard = 0;
      while (!cursor.isAfter(e) && !cursor.isAfter(gridEnd) && guard < 45) {
        final key = formatYmd(cursor);
        if (multi) {
          spanByDay.putIfAbsent(key, () => (ev.id, color));
        } else {
          singleDotByDay.putIfAbsent(key, () => color);
        }
        cursor = cursor.add(const Duration(days: 1));
        guard++;
      }
    }

    final upcoming = sortedEvents
        .where((e) => !_dateOnly(e.endsAt).isBefore(todayDate))
        .take(4)
        .toList();
    const wdLabels = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

    return DotCard(
      flatSurface: true,
      borderRadius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text(
                _russianMonth(now.month),
                style: KikiTheme.tekturStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w600,
                  color: ext.ink,
                ),
              ),
              const Spacer(),
              KikiQuietLink(
                label: 'Календарь',
                showArrow: true,
                onTap: () => widget.appState.setTab(3),
              ),
            ],
          ),
          const SizedBox(height: 12),
          // Строка дней недели (строчные как в `today.css`)
          Row(
            children: wdLabels
                .map(
                  (w) => Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 1.5),
                      child: Text(
                        w,
                        textAlign: TextAlign.center,
                        style: KikiTheme.monoStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w500,
                          height: 1.0,
                          color: ext.ink2.withValues(alpha: 0.80),
                        ),
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 6),
          // Недели мини-календаря с бесшовными dot-matrix полосами отпусков
          for (int w = 0; w < weekCount; w++)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: _buildMiniCalWeekRow(
                ext,
                weekStart: gridStart.add(Duration(days: w * 7)),
                nowMonth: now.month,
                todayDate: todayDate,
                spanByDay: spanByDay,
                singleDotByDay: singleDotByDay,
              ),
            ),
          if (upcoming.isNotEmpty) ...[
            const SizedBox(height: 10),
            Divider(height: 1, color: ext.line),
            const SizedBox(height: 12),
            Column(
              children: upcoming.map((ev) {
                final cal = _calendars[ev.calendarId];
                final evColor = spaceAccentByName(cal?.color ?? 'sky', ext.isDark);
                final isMulti = _isMultiDay(ev);
                final timeLabel = isMulti
                    ? (ev.startsAt.month == ev.endsAt.month
                        ? '${ev.startsAt.day}–${ev.endsAt.day}'
                        : '${dayMonthShort(formatYmd(ev.startsAt))}–${dayMonthShort(formatYmd(ev.endsAt))}')
                    : (_dateOnly(ev.startsAt) == todayDate
                        ? (ev.allDay
                            ? 'весь день'
                            : '${ev.startsAt.hour.toString().padLeft(2, '0')}:${ev.startsAt.minute.toString().padLeft(2, '0')}')
                        : dayMonthShort(formatYmd(ev.startsAt)));

                final subParts = [
                  if (cal != null) cal.name,
                  if (!isMulti && _dateOnly(ev.startsAt) != todayDate && !ev.allDay)
                    '${ev.startsAt.hour.toString().padLeft(2, '0')}:${ev.startsAt.minute.toString().padLeft(2, '0')}'
                  else if (ev.location.isNotEmpty)
                    ev.location,
                ].join(' · ');

                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(11),
                    onTap: () => widget.appState.setTab(3),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(11),
                        color: evColor.withValues(alpha: ext.isDark ? 0.11 : 0.15),
                        border: Border.all(
                          color: evColor.withValues(alpha: ext.isDark ? 0.24 : 0.28),
                        ),
                      ),
                      child: IntrinsicHeight(
                        child: Row(
                          children: [
                            if (isMulti)
                              SizedBox(
                                width: 5,
                                child: CustomPaint(
                                  painter: _DottedBarPainter(color: evColor),
                                ),
                              )
                            else
                              Container(
                                width: 4,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(3),
                                  color: evColor,
                                ),
                              ),
                            const SizedBox(width: 10),
                            SizedBox(
                              width: 72,
                              child: Text(
                                timeLabel,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: KikiTheme.monoStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: ext.ink2,
                                ),
                              ),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    ev.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink),
                                  ),
                                  if (subParts.isNotEmpty)
                                    Text(
                                      subParts,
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
                    ),
                  ),
                );
              }).toList(),
            ),
          ] else ...[
            const SizedBox(height: 12),
            Text(
              'Ближайших событий пока нет',
              textAlign: TextAlign.center,
              style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMiniCalWeekRow(
    KikiThemeExt ext, {
    required DateTime weekStart,
    required int nowMonth,
    required DateTime todayDate,
    required Map<String, (int evId, Color col)> spanByDay,
    required Map<String, Color> singleDotByDay,
  }) {
    final days = List.generate(7, (i) => weekStart.add(Duration(days: i)));
    // Находим непрерывные сегменты многодневных полос в этой строке
    final bands = <(int start, int end, Color color)>[];
    int c = 0;
    while (c < 7) {
      final sp = spanByDay[formatYmd(days[c])];
      if (sp == null) {
        c++;
        continue;
      }
      final start = c;
      final id = sp.$1;
      final col = sp.$2;
      while (c < 7 && spanByDay[formatYmd(days[c])]?.$1 == id) {
        c++;
      }
      bands.add((start, c, col));
    }

    final tdAcc = ext.isDark ? ext.palette.c2 : ext.palette.c1l;

    return SizedBox(
      height: 34,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final cellW = constraints.maxWidth / 7;
          return Stack(
            children: [
              // Бесшовные dot-matrix полосы позади дат
              for (final (start, end, col) in bands)
                Positioned(
                  left: start * cellW + 1.5,
                  width: (end - start) * cellW - 3.0,
                  top: 2,
                  bottom: 2,
                  child: DotMatrixSpanBg(
                    color: col,
                    isDark: ext.isDark,
                    radius: 8,
                  ),
                ),
              // Клетки чисел дня
              Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: List.generate(7, (i) {
                  final d = days[i];
                  final key = formatYmd(d);
                  final isOut = d.month != nowMonth;
                  final isToday = d == todayDate;
                  final isWe = i >= 5;
                  final onSpan = spanByDay.containsKey(key);
                  final dotColor = singleDotByDay[key];

                  return Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 1.5, vertical: 2),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(8),
                        onTap: () => widget.appState.setTab(3),
                        child: Container(
                          decoration: isToday
                              ? BoxDecoration(
                                  borderRadius: BorderRadius.circular(8),
                                  color: Color.lerp(
                                    ext.isDark ? const Color(0xFF1A1B28) : const Color(0xFFE8E6F0),
                                    tdAcc,
                                    ext.isDark ? 0.22 : 0.18,
                                  ),
                                  border: Border.all(color: tdAcc, width: 1.5),
                                  boxShadow: [
                                    BoxShadow(
                                      color: tdAcc.withValues(alpha: ext.isDark ? 0.36 : 0.26),
                                      blurRadius: 8,
                                    ),
                                  ],
                                )
                              : null,
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              Padding(
                                padding: EdgeInsets.only(bottom: dotColor != null ? 3.0 : 0),
                                child: (onSpan && !isToday)
                                    ? Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 5.5, vertical: 2.5),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(6),
                                          color: ext.isDark
                                              ? const Color(0xB80B0B12)
                                              : const Color(0xE6E8E6F0),
                                        ),
                                        child: Text(
                                          '${d.day}',
                                          textAlign: TextAlign.center,
                                          style: KikiTheme.monoStyle(
                                            fontSize: 12,
                                            height: 1.0,
                                            fontWeight: ext.isDark ? FontWeight.w500 : FontWeight.w600,
                                            color: isOut
                                                ? ext.ink2.withValues(alpha: 0.42)
                                                : ext.ink,
                                          ),
                                        ),
                                      )
                                    : Text(
                                        '${d.day}',
                                        textAlign: TextAlign.center,
                                        style: KikiTheme.monoStyle(
                                          fontSize: 12,
                                          height: 1.0,
                                          fontWeight: isToday ? FontWeight.w700 : FontWeight.w500,
                                          color: isToday
                                              ? (ext.isDark ? ext.kh : tdAcc)
                                              : isOut
                                                  ? ext.ink2.withValues(alpha: 0.42)
                                                  : isWe
                                                      ? ext.ink2
                                                      : ext.ink,
                                        ),
                                      ),
                              ),
                              if (isToday)
                                Positioned(
                                  top: 2,
                                  right: 3.5,
                                  child: Text(
                                    '✦',
                                    style: TextStyle(
                                      fontSize: 7.5,
                                      height: 1.0,
                                      color: ext.isDark ? ext.palette.c1 : tdAcc,
                                    ),
                                  ),
                                ),
                              if (dotColor != null)
                                Positioned(
                                  bottom: 2.5,
                                  child: Container(
                                    width: 3.8,
                                    height: 3.8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: isToday ? tdAcc : dotColor,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                }),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildQuickListsSection(KikiThemeExt ext) {
    final previewLists = _lists
        .where((l) => !l.isRegular && l.myStatus != 'pending' && !l.archived)
        .take(4)
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Text(
              'Списки задач',
              style: KikiTheme.tekturStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w600,
                color: ext.ink,
              ),
            ),
            const SizedBox(width: 8),
            KikiMiniAddButton(
              tooltip: 'Новый список',
              onPressed: _openQuickCreateList,
            ),
            const Spacer(),
            KikiQuietLink(
              label: 'Все списки',
              showArrow: true,
              onTap: () => widget.appState.setTab(1),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (previewLists.isEmpty)
          DotCard(
            flatSurface: true,
            child: Text(
              'Актуальных списков пока нет',
              textAlign: TextAlign.center,
              style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
            ),
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 460 ? 2 : 1;
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: previewLists.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  mainAxisExtent: 154,
                ),
                itemBuilder: (context, idx) {
                  final list = previewLists[idx];
                  final c = spaceAccentByName(list.color, ext.isDark);
                  final preset = list.coverPreset.isNotEmpty
                      ? list.coverPreset
                      : kTaskCoverKeys[list.id % kTaskCoverKeys.length];
                  final open = (list.totalCount - list.doneCount).clamp(0, 9999);
                  final statusText = list.totalCount == 0
                      ? 'Задач пока нет'
                      : (open == 0 ? 'Всё сделано' : 'Осталось $open из ${list.totalCount}');
                  final segs = list.totalCount == 0 ? 8 : list.totalCount.clamp(1, 12);

                  return DotCard(
                    accentColor: c,
                    coverPreset: preset,
                    padding: const EdgeInsets.fromLTRB(16, 15, 16, 14),
                    borderRadius: 16,
                    onTap: () => widget.appState.openList(list.id),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          list.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: KikiTheme.tekturStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                            color: ext.ink,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          statusText,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                        ),
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(9),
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
                                size: 12,
                                color: c,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                list.isShared ? 'Общий' : 'Личный',
                                style: KikiTheme.monoStyle(
                                  fontSize: 11,
                                  color: ext.ink,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Spacer(),
                        LedProgress(
                          completed: list.doneCount,
                          total: list.totalCount,
                          segments: segs,
                          height: 9,
                          accentColor: c,
                          showCounter: false,
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
      ],
    );
  }

  Widget _buildRecentNotesSection(KikiThemeExt ext) {
    final recent = _notes.take(4).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Text(
              'Заметки',
              style: KikiTheme.tekturStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w600,
                color: ext.ink,
              ),
            ),
            const SizedBox(width: 8),
            KikiMiniAddButton(
              tooltip: 'Новая заметка',
              onPressed: _openQuickCreateNote,
            ),
            const Spacer(),
            KikiQuietLink(
              label: 'Все заметки',
              showArrow: true,
              onTap: () => widget.appState.setTab(2),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (recent.isEmpty)
          DotCard(
            flatSurface: true,
            child: Text(
              'Заметок пока нет',
              textAlign: TextAlign.center,
              style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
            ),
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 460 ? 2 : 1;
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: recent.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  mainAxisExtent: 154,
                ),
                itemBuilder: (context, idx) {
                  final note = recent[idx];
                  final c = spaceAccentByName(note.color, ext.isDark);
                  final snippet = note.body
                      .replaceAll(RegExp(r'<[^>]+>'), ' ')
                      .replaceAll('&nbsp;', ' ')
                      .replaceAll(RegExp(r'\s+'), ' ')
                      .trim();
                  final nPreset = note.coverPreset.isNotEmpty
                      ? note.coverPreset
                      : kNoteCoverKeys[note.id % kNoteCoverKeys.length];

                  return DotCard(
                    accentColor: c,
                    coverPreset: nPreset,
                    padding: const EdgeInsets.fromLTRB(16, 15, 16, 12),
                    borderRadius: 15,
                    onTap: () => widget.appState.setTab(2),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          note.title.isEmpty ? 'Без названия' : note.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: KikiTheme.tekturStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: ext.ink,
                          ),
                        ),
                        if (snippet.isNotEmpty) ...[
                          const SizedBox(height: 5),
                          Expanded(
                            child: Text(
                              snippet,
                              maxLines: 3,
                              overflow: TextOverflow.ellipsis,
                              style: KikiTheme.monoStyle(
                                fontSize: 12,
                                color: ext.ink2,
                                height: 1.42,
                              ),
                            ),
                          ),
                        ] else
                          const Spacer(),
                        const SizedBox(height: 6),
                        Row(
                          children: [
                            if (note.tags.isNotEmpty)
                              Expanded(
                                child: SingleChildScrollView(
                                  scrollDirection: Axis.horizontal,
                                  physics: const NeverScrollableScrollPhysics(),
                                  child: Row(
                                    children: note.tags.take(2).map((t) {
                                      return Padding(
                                        padding: const EdgeInsets.only(right: 4),
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(7),
                                            color: ext.isDark
                                                ? const Color(0xC712131D)
                                                : const Color(0xC7E8E6F0),
                                            border: Border.all(
                                              color: c.withValues(alpha: ext.isDark ? 0.28 : 0.24),
                                            ),
                                          ),
                                          child: Text(
                                            '#$t',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: KikiTheme.monoStyle(
                                              fontSize: 10.5,
                                              color: ext.ink2,
                                            ),
                                          ),
                                        ),
                                      );
                                    }).toList(),
                                  ),
                                ),
                              )
                            else
                              const Spacer(),
                            const SizedBox(width: 6),
                            Text(
                              _fmtShortDate(note.updatedAt),
                              style: KikiTheme.monoStyle(
                                fontSize: 11,
                                color: ext.ink2,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
      ],
    );
  }
}

/// Вариант C «Открытый сигнал» — 1-в-1 с `today.css` (`.today-quote`, `.tq-freq`, `.tq-brackets`, `Tektur`).
class _SpaceQuoteSignal extends StatelessWidget {
  final SpaceQuote quote;
  final Color accent;

  const _SpaceQuoteSignal({
    required this.quote,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final quoteTextColor = ext.isDark
        ? Color.lerp(ext.ink, ext.palette.c1, 0.18)!
        : ext.ink;

    return Tooltip(
      message: '${quote.author} — «${quote.source}»',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.only(left: 12, bottom: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 4.5,
                  height: 4.5,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: accent,
                  ),
                ),
                const SizedBox(width: 6),
                Text(
                  'FREQ 1420.4 MHz',
                  style: KikiTheme.monoStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w600,
                    color: accent.withValues(alpha: 0.85),
                    letterSpacing: 0.85,
                  ),
                ),
              ],
            ),
          ),
          CustomPaint(
            painter: _OpenSignalBracketsPainter(color: accent),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(15, 5, 15, 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    quote.text,
                    style: KikiTheme.tekturStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                      color: quoteTextColor,
                      height: 1.38,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Align(
                    alignment: Alignment.centerRight,
                    child: Text(
                      '— ${quote.author}',
                      style: KikiTheme.monoStyle(
                        fontSize: 10.5,
                        color: ext.ink2,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Боковые вертикально-угловые скобки `.tq-brackets::before / ::after` из `today.css`.
class _OpenSignalBracketsPainter extends CustomPainter {
  final Color color;

  const _OpenSignalBracketsPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    const tick = 8.0;
    final leftPaint = Paint()
      ..color = color.withValues(alpha: 0.62)
      ..strokeWidth = 1.65
      ..style = PaintingStyle.stroke;
    final rightPaint = Paint()
      ..color = color.withValues(alpha: 0.48)
      ..strokeWidth = 1.65
      ..style = PaintingStyle.stroke;

    final leftPath = Path()
      ..moveTo(tick, 0.75)
      ..lineTo(0.75, 0.75)
      ..lineTo(0.75, size.height - 0.75)
      ..lineTo(tick, size.height - 0.75);
    canvas.drawPath(leftPath, leftPaint);

    final rightPath = Path()
      ..moveTo(size.width - tick, 0.75)
      ..lineTo(size.width - 0.75, 0.75)
      ..lineTo(size.width - 0.75, size.height - 0.75)
      ..lineTo(size.width - tick, size.height - 0.75);
    canvas.drawPath(rightPath, rightPaint);
  }

  @override
  bool shouldRepaint(covariant _OpenSignalBracketsPainter oldDelegate) =>
      oldDelegate.color != color;
}

class _TodayCheckbox extends StatelessWidget {
  final bool checked;
  final Color mint;

  const _TodayCheckbox({required this.checked, required this.mint});

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return AnimatedContainer(
      duration: const Duration(milliseconds: 160),
      width: 20,
      height: 20,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        color: checked
            ? (ext.isDark
                ? Color.lerp(const Color(0xFF0B1C15), mint, 0.28)
                : const Color(0xFF15734F))
            : (ext.isDark ? Colors.transparent : const Color(0xFFE8E6F0)),
        border: Border.all(
          color: checked
              ? (ext.isDark ? mint : const Color(0xFF15734F))
              : (ext.isDark
                  ? ext.ink2.withValues(alpha: 0.55)
                  : const Color(0x52201C34)),
          width: 1.5,
        ),
      ),
      child: checked
          ? Icon(
              Icons.check_rounded,
              size: 13,
              color: ext.isDark ? mint : Colors.white,
            )
          : null,
    );
  }
}

class _DottedBarPainter extends CustomPainter {
  final Color color;

  const _DottedBarPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    final cx = size.width / 2;
    for (double y = 3; y < size.height - 2; y += 5) {
      canvas.drawCircle(Offset(cx, y), 1.4, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _DottedBarPainter old) => old.color != color;
}
