import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/kiki_mascot.dart';
import '../widgets/kiki_modal.dart';

enum _CalView { day, week, month, year }

const _kMonths = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const _kMonthsGen = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const _kWeekdays = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
const _kMarkers = ['●', '◆', '▲', '■', '✦', '⬡'];
const _kOutlineMarkers = ['○', '◇', '△', '□', '✧', '⬡'];

String _ymd(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

DateTime _dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);

DateTime _startOfWeek(DateTime d) {
  final dd = _dateOnly(d);
  return dd.subtract(Duration(days: dd.weekday - 1));
}

String _hm(DateTime dt) =>
    '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';

class CalendarScreen extends StatefulWidget {
  final AppState appState;

  const CalendarScreen({super.key, required this.appState});

  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  _CalView _view = _CalView.month;
  late DateTime _anchor;
  bool _loading = true;
  String? _error;

  List<KikiCalendar> _calendars = const [];
  List<CalEvent> _events = const [];
  List<BirthdayItem> _birthdays = const [];
  List<DeadlineTask> _deadlineTasks = const [];
  List<DeadlineList> _deadlineLists = const [];
  Map<String, Map<String, dynamic>> _yearSummary = const {};
  CalEvent? _previewEvent;
  DeadlineTask? _previewTask;

  @override
  void initState() {
    super.initState();
    _anchor = _dateOnly(DateTime.now());
    _load();
  }

  (DateTime, DateTime) _visibleRange() {
    switch (_view) {
      case _CalView.day:
        return (_anchor, _anchor);
      case _CalView.week:
        final s = _startOfWeek(_anchor);
        return (s, s.add(const Duration(days: 6)));
      case _CalView.month:
        final first = DateTime(_anchor.year, _anchor.month, 1);
        final gridStart = first.subtract(Duration(days: first.weekday - 1));
        final last = DateTime(_anchor.year, _anchor.month + 1, 0);
        final trailing = 7 - last.weekday;
        final gridEnd = last.add(Duration(days: trailing == 7 ? 0 : trailing));
        return (gridStart, gridEnd);
      case _CalView.year:
        return (DateTime(_anchor.year, 1, 1), DateTime(_anchor.year, 12, 31));
    }
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    final (fromDate, toDate) = _visibleRange();
    final fromDt = DateTime(fromDate.year, fromDate.month, fromDate.day);
    final toDt = DateTime(toDate.year, toDate.month, toDate.day, 23, 59, 59);

    try {
      final api = widget.appState.api;
      final calsFuture = api.getCalendars();
      final bdaysFuture = api.getBirthdays().catchError((_) => <BirthdayItem>[]);

      if (_view == _CalView.year) {
        final summaryFuture = api.getYearSummary(fromYmd: _ymd(fromDate), toYmd: _ymd(toDate));
        final cals = await calsFuture;
        final bdays = await bdaysFuture;
        final summary = await summaryFuture;
        if (!mounted) return;
        setState(() {
          _calendars = cals.where((c) => c.myStatus != 'pending').toList();
          _events = const [];
          _birthdays = bdays;
          _deadlineTasks = const [];
          _deadlineLists = const [];
          _yearSummary = summary;
          _loading = false;
          _error = null;
        });
        return;
      }

      final eventsFuture = api.getEvents(from: fromDt, to: toDt);
      final deadlinesFuture = api
          .getDeadlines(fromYmd: _ymd(fromDate), toYmd: _ymd(toDate))
          .catchError((_) => const DeadlinesResponse(lists: [], tasks: []));

      final cals = await calsFuture;
      final events = await eventsFuture;
      final bdays = await bdaysFuture;
      final dl = await deadlinesFuture;

      if (!mounted) return;
      setState(() {
        _calendars = cals.where((c) => c.myStatus != 'pending').toList();
        _events = events;
        _birthdays = bdays;
        _deadlineTasks = dl.tasks;
        _deadlineLists = dl.lists;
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

  void _shift(int delta) {
    setState(() {
      _previewEvent = null;
      _previewTask = null;
      switch (_view) {
        case _CalView.day:
          _anchor = _anchor.add(Duration(days: delta));
        case _CalView.week:
          _anchor = _anchor.add(Duration(days: 7 * delta));
        case _CalView.month:
          _anchor = DateTime(_anchor.year, _anchor.month + delta, 1);
        case _CalView.year:
          _anchor = DateTime(_anchor.year + delta, 1, 1);
      }
    });
    _load();
  }

  void _goToday() {
    setState(() {
      _previewEvent = null;
      _previewTask = null;
      _anchor = _dateOnly(DateTime.now());
    });
    _load();
  }

  void _switchView(_CalView next) {
    if (_view == next) return;
    setState(() {
      _previewEvent = null;
      _previewTask = null;
      _view = next;
    });
    _load();
  }

  Future<void> _toggleCalendar(KikiCalendar cal) async {
    final nextVis = !cal.visible;
    setState(() {
      _calendars = _calendars
          .map((c) => c.id == cal.id ? c.copyWith(visible: nextVis) : c)
          .toList();
    });
    try {
      await widget.appState.api.patchCalendarVisible(cal.id, nextVis);
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _calendars = _calendars
            .map((c) => c.id == cal.id ? c.copyWith(visible: cal.visible) : c)
            .toList();
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _openCalendarEditor({KikiCalendar? calendar}) async {
    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 460,
      builder: (_) => _CalendarFormModal(appState: widget.appState, calendar: calendar),
    );
    if (changed == true) {
      await _load(silent: true);
      widget.appState.notifyDataChanged();
    }
  }

  Future<void> _openBirthdaysModal() async {
    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 520,
      builder: (_) => _BirthdaysModal(appState: widget.appState, initial: _birthdays),
    );
    if (changed == true) {
      await _load(silent: true);
    }
  }

  void _handleEventTap(CalEvent ev) {
    if (_previewEvent?.id == ev.id) {
      setState(() {
        _previewEvent = null;
        _previewTask = null;
      });
      _openEventEditor(event: ev);
    } else {
      setState(() {
        _previewEvent = ev;
        _previewTask = null;
      });
    }
  }

  void _handleTaskTap(DeadlineTask t) {
    if (_previewTask?.id == t.id && _previewTask?.date == t.date) {
      setState(() {
        _previewTask = null;
        _previewEvent = null;
      });
      widget.appState.openList(t.listId);
    } else {
      setState(() {
        _previewTask = t;
        _previewEvent = null;
      });
    }
  }

  Future<void> _openEventEditor({CalEvent? event, DateTime? day, int? hour}) async {
    final editableCals = _calendars.where((c) => c.canEdit).toList();
    if (event == null && editableCals.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Нет доступного календаря для создания события.')),
      );
      return;
    }

    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 560,
      builder: (_) => _EventEditorModal(
        appState: widget.appState,
        calendars: editableCals.isNotEmpty ? editableCals : _calendars,
        initialDate: day ?? _anchor,
        initialHour: hour,
        event: event,
      ),
    );
    if (changed == true) {
      await _load(silent: true);
      widget.appState.notifyDataChanged();
    }
  }

  Future<void> _toggleDeadlineTask(DeadlineTask t) async {
    try {
      await widget.appState.api.patchTask(
        t.id,
        done: !t.done,
        occurrence: t.repeat ? t.date : null,
      );
      await _load(silent: true);
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _openDayModal(
    DateTime day,
    List<CalEvent> visibleEvents,
    Map<int, KikiCalendar> calById,
  ) async {
    final dayEvents = visibleEvents.where((e) => _eventOnDay(e, day)).toList();
    final dayBdays = _birthdays.where((b) => b.month == day.month && b.day == day.day).toList();
    final dayTasks = _deadlineTasks.where((t) => t.date == _ymd(day)).toList();
    final dayLists = _deadlineLists.where((l) => _listOnDay(l, day)).toList();

    await showKikiModal<void>(
      context,
      maxWidth: 540,
      builder: (ctx) {
        final ext = KikiThemeExt.of(ctx);
        final rose = spaceAccentByName('rose', ext.isDark);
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
                      Expanded(
                        child: Text(
                          '${day.day} ${_kMonthsGen[day.month - 1]} ${day.year}',
                          style: KikiTheme.tekturStyle(fontSize: 19, fontWeight: FontWeight.w600, color: ext.ink),
                        ),
                      ),
                      KikiMatteButton(
                        height: 34,
                        icon: const Icon(Icons.add_rounded, size: 16),
                        label: 'Событие',
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _openEventEditor(day: day);
                        },
                      ),
                      const SizedBox(width: 4),
                      IconButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  for (final b in dayBdays)
                    Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(11),
                        color: rose.withValues(alpha: 0.14),
                        border: Border.all(color: rose.withValues(alpha: 0.42)),
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.card_giftcard_rounded, size: 17, color: rose),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              b.year != null && day.year - b.year! > 0
                                  ? 'День рождения: ${b.name} (${day.year - b.year!})'
                                  : 'День рождения: ${b.name}',
                              style: KikiTheme.monoStyle(fontSize: 13, fontWeight: FontWeight.w600, color: ext.ink),
                            ),
                          ),
                        ],
                      ),
                    ),
                  for (final l in dayLists)
                    Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(11),
                        color: spaceAccentByName(l.color, ext.isDark).withValues(alpha: 0.14),
                        border: Border.all(color: spaceAccentByName(l.color, ext.isDark).withValues(alpha: 0.42)),
                      ),
                      child: InkWell(
                        onTap: () {
                          Navigator.of(ctx).pop();
                          widget.appState.openList(l.id);
                        },
                        child: Row(
                          children: [
                            Icon(Icons.checklist_rounded, size: 16, color: spaceAccentByName(l.color, ext.isDark)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text('Список: ${l.name}', style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink)),
                            ),
                            Text('Открыть →', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                          ],
                        ),
                      ),
                    ),
                  for (final ev in dayEvents)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(10),
                        onTap: () {
                          Navigator.of(ctx).pop();
                          _openEventEditor(event: ev);
                        },
                        child: Container(
                          padding: const EdgeInsets.all(11),
                          decoration: BoxDecoration(
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(4),
                              topRight: Radius.circular(10),
                              bottomRight: Radius.circular(10),
                              bottomLeft: Radius.circular(4),
                            ),
                            color: ext.surface2.withValues(alpha: 0.72),
                            border: Border(
                              left: BorderSide(
                                color: spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark),
                                width: 3.5,
                              ),
                              top: BorderSide(color: ext.line.withValues(alpha: 0.5)),
                              right: BorderSide(color: ext.line.withValues(alpha: 0.5)),
                              bottom: BorderSide(color: ext.line.withValues(alpha: 0.5)),
                            ),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(ev.title, style: KikiTheme.monoStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: ext.ink)),
                                    if (ev.location.isNotEmpty || calById[ev.calendarId] != null)
                                      Text(
                                        [
                                          if (calById[ev.calendarId] != null) calById[ev.calendarId]!.name,
                                          if (ev.location.isNotEmpty) ev.location,
                                        ].join(' · '),
                                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                                      ),
                                  ],
                                ),
                              ),
                              Text(
                                ev.allDay ? 'Весь день' : '${_hm(ev.startsAt)}–${_hm(ev.endsAt)}',
                                style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.o1),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  for (final t in dayTasks)
                    InkWell(
                      borderRadius: BorderRadius.circular(10),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        _toggleDeadlineTask(t);
                      },
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                        child: Row(
                          children: [
                            Icon(
                              t.done ? Icons.check_box_rounded : Icons.check_box_outline_blank_rounded,
                              size: 19,
                              color: spaceAccentByName(t.color, ext.isDark),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                t.title,
                                style: KikiTheme.monoStyle(
                                  fontSize: 13,
                                  color: t.done ? ext.ink2 : ext.ink,
                                  decoration: t.done ? TextDecoration.lineThrough : null,
                                ),
                              ),
                            ),
                            if (t.repeat) Icon(Icons.repeat_rounded, size: 14, color: ext.ink2),
                          ],
                        ),
                      ),
                    ),
                  if (dayEvents.isEmpty && dayBdays.isEmpty && dayTasks.isEmpty && dayLists.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      child: Text(
                        'На этот день ничего не запланировано.',
                        style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                      ),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  bool _eventOnDay(CalEvent ev, DateTime day) {
    final d = _dateOnly(day);
    final s = _dateOnly(ev.startsAt);
    final e = _dateOnly(ev.endsAt);
    return !d.isBefore(s) && !d.isAfter(e);
  }

  bool _isMultiDay(CalEvent ev) => _dateOnly(ev.startsAt) != _dateOnly(ev.endsAt);

  bool _listOnDay(DeadlineList l, DateTime day) {
    if (l.from == null) return false;
    final d = _ymd(day);
    if (l.schedType == 'date') return d == l.from;
    if (l.schedType == 'period' && l.to != null) {
      return d.compareTo(l.from!) >= 0 && d.compareTo(l.to!) <= 0;
    }
    return false;
  }

  bool _isJubilee(BirthdayItem b, int year) {
    if (b.year == null) return false;
    final age = year - b.year!;
    return age > 0 && age % 5 == 0;
  }

  String _periodTitle() {
    switch (_view) {
      case _CalView.day:
        return '${_anchor.day} ${_kMonthsGen[_anchor.month - 1]} ${_anchor.year}';
      case _CalView.week:
        final s = _startOfWeek(_anchor);
        final e = s.add(const Duration(days: 6));
        if (s.month == e.month) {
          return '${s.day}–${e.day} ${_kMonthsGen[s.month - 1]} ${s.year}';
        }
        return '${s.day} ${_kMonthsGen[s.month - 1]} – ${e.day} ${_kMonthsGen[e.month - 1]}';
      case _CalView.month:
        return '${_kMonths[_anchor.month - 1]} ${_anchor.year}';
      case _CalView.year:
        return '${_anchor.year}';
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;
    final calById = {for (final c in _calendars) c.id: c};
    final visibleEvents = _events.where((e) {
      final cal = calById[e.calendarId];
      return cal == null || cal.visible;
    }).toList()
      ..sort((a, b) => a.startsAt.compareTo(b.startsAt));

    return RefreshIndicator(
      color: accent,
      onRefresh: () => _load(silent: true),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 820;
          final pad = isWide ? 24.0 : 12.0;

          final header = Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Wrap(
                spacing: 10,
                runSpacing: 8,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Tektur на периоде по решению 2026-12-31
                      Text(
                        _periodTitle(),
                        style: KikiTheme.tekturStyle(
                          fontSize: isWide ? 28 : 23,
                          fontWeight: FontWeight.w600,
                          color: ext.ink,
                        ),
                      ),
                      if (_view != _CalView.year)
                        Text(
                          '${visibleEvents.length} соб. · ${_deadlineTasks.length} задач',
                          style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
                        ),
                    ],
                  ),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      // Матовый `.weekbar` (`‹ Сегодня ›`)
                      Container(
                        padding: const EdgeInsets.all(3),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          color: ext.surface,
                          border: Border.all(color: ext.line),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            _navBtn(ext, Icons.chevron_left_rounded, () => _shift(-1)),
                            InkWell(
                              borderRadius: BorderRadius.circular(9),
                              onTap: _goToday,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                child: Text(
                                  'Сегодня',
                                  style: KikiTheme.monoStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w500,
                                    color: ext.ink2,
                                  ),
                                ),
                              ),
                            ),
                            _navBtn(ext, Icons.chevron_right_rounded, () => _shift(1)),
                          ],
                        ),
                      ),
                      // Тихие ссылки `.cal-quiet` без рамок
                      KikiQuietLink(
                        label: 'Дни рождения',
                        leading: Icon(
                          Icons.card_giftcard_rounded,
                          size: 15,
                          color: spaceAccentByName('rose', ext.isDark),
                        ),
                        onTap: _openBirthdaysModal,
                      ),
                      KikiQuietLink(
                        label: 'Новый календарь',
                        leading: Icon(Icons.calendar_today_rounded, size: 14, color: ext.ink2),
                        onTap: () => _openCalendarEditor(),
                      ),
                      KikiMatteButton(
                        height: 38,
                        icon: const Icon(Icons.add_rounded, size: 17),
                        label: 'Событие',
                        onPressed: () => _openEventEditor(),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 14),
              // Переключатель День / Неделя / Месяц / Год + чипы календарей с геометрическими маркерами
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  KikiSegControl<_CalView>(
                    value: _view,
                    dense: true,
                    onChanged: _switchView,
                    options: const [
                      KikiSegOption(value: _CalView.day, label: 'День'),
                      KikiSegOption(value: _CalView.week, label: 'Неделя'),
                      KikiSegOption(value: _CalView.month, label: 'Месяц'),
                      KikiSegOption(value: _CalView.year, label: 'Год'),
                    ],
                  ),
                  if (_calendars.isNotEmpty)
                    ...List.generate(_calendars.length, (i) {
                      final cal = _calendars[i];
                      final col = spaceAccentByName(cal.color, ext.isDark);
                      final marker = cal.visible
                          ? _kMarkers[i % _kMarkers.length]
                          : _kOutlineMarkers[i % _kOutlineMarkers.length];
                      return InkWell(
                        borderRadius: BorderRadius.circular(12),
                        onTap: () => _toggleCalendar(cal),
                        onLongPress: cal.isOwner ? () => _openCalendarEditor(calendar: cal) : null,
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 160),
                          padding: const EdgeInsets.fromLTRB(10, 6, 8, 6),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            color: cal.visible
                                ? Color.lerp(ext.surface2, col, 0.15)
                                : ext.surface2,
                            border: Border.all(
                              color: cal.visible ? col.withValues(alpha: 0.46) : ext.line,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                marker,
                                style: TextStyle(
                                  fontSize: 11,
                                  color: cal.visible ? col : col.withValues(alpha: 0.65),
                                ),
                              ),
                              const SizedBox(width: 7),
                              Text(
                                cal.name,
                                style: KikiTheme.monoStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w500,
                                  color: cal.visible ? ext.ink : ext.ink2,
                                ),
                              ),
                              if (cal.isOwner) ...[
                                const SizedBox(width: 5),
                                GestureDetector(
                                  onTap: () => _openCalendarEditor(calendar: cal),
                                  child: Icon(
                                    Icons.tune_rounded,
                                    size: 13.5,
                                    color: ext.ink2.withValues(alpha: 0.7),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    }),
                ],
              ),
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
                const SizedBox(height: 20),
                DotCard(
                  accentColor: ext.danger,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_error!, style: KikiTheme.monoStyle(fontSize: 13, color: ext.danger)),
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: _load,
                        icon: const Icon(Icons.refresh_rounded, size: 18),
                        label: const Text('Повторить'),
                      ),
                    ],
                  ),
                ),
              ],
            );
          }

          Widget content;
          switch (_view) {
            case _CalView.month:
              content = _buildFullMonthGrid(ext, accent, visibleEvents, calById, constraints.maxWidth);
            case _CalView.week:
              content = _buildHourlyTimeline(ext, accent, visibleEvents, calById, isWeek: true);
            case _CalView.day:
              content = _buildHourlyTimeline(ext, accent, visibleEvents, calById, isWeek: false);
            case _CalView.year:
              content = _buildYearView(ext, accent, constraints.maxWidth);
          }

          final hasPreview = _previewEvent != null || _previewTask != null;
          final list = ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.fromLTRB(pad, pad, pad, hasPreview ? 170 : 24),
            children: [
              header,
              const SizedBox(height: 16),
              content,
              const SizedBox(height: 24),
            ],
          );

          if (!hasPreview) return list;

          final popoverWidget = _previewEvent != null
              ? _buildEventPreviewPopover(ext, _previewEvent!, calById[_previewEvent!.calendarId])
              : _buildTaskPreviewPopover(ext, _previewTask!);

          return Stack(
            children: [
              GestureDetector(
                behavior: HitTestBehavior.translucent,
                onTap: () => setState(() {
                  _previewEvent = null;
                  _previewTask = null;
                }),
                child: list,
              ),
              Positioned(
                left: pad,
                right: pad,
                bottom: 16,
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 470),
                    child: popoverWidget,
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _navBtn(KikiThemeExt ext, IconData icon, VoidCallback onTap) {
    return InkWell(
      borderRadius: BorderRadius.circular(9),
      onTap: onTap,
      child: SizedBox(
        width: 30,
        height: 30,
        child: Icon(icon, size: 18, color: ext.ink2),
      ),
    );
  }

  /// Полноэкранная сетка месяца 1-в-1 с `calendar.css`:
  /// бесшовная dot-matrix заливка многодневных событий/отпусков, аккуратные пилюли с левым 3px кантом,
  /// звёздный маркер сегодняшнего дня (`1✦`) и круглый розовый подарок ДР (золотой для юбилея).
  Widget _buildEventPreviewPopover(
    KikiThemeExt ext,
    CalEvent ev,
    KikiCalendar? cal,
  ) {
    final calColor = spaceAccentByName(cal?.color ?? 'sky', ext.isDark);
    final isMulti = _isMultiDay(ev);
    final s = ev.startsAt;
    final e = ev.endsAt;
    final String dateLine;
    if (isMulti) {
      dateLine = s.month == e.month
          ? '${s.day}–${e.day} ${_kMonthsGen[s.month - 1]} ${s.year}'
          : '${s.day} ${_kMonthsGen[s.month - 1]} – ${e.day} ${_kMonthsGen[e.month - 1]}';
    } else if (ev.allDay) {
      dateLine = '${s.day} ${_kMonthsGen[s.month - 1]} · весь день';
    } else {
      dateLine = '${s.day} ${_kMonthsGen[s.month - 1]} · ${_hm(s)}–${_hm(e)}';
    }

    final calIdx = _calendars.indexWhere((c) => c.id == ev.calendarId);
    final marker = _kMarkers[(calIdx >= 0 ? calIdx : 0) % _kMarkers.length];

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(15),
        onTap: () {
          setState(() => _previewEvent = null);
          _openEventEditor(event: ev);
        },
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(15),
            color: ext.isDark ? const Color(0xF5141522) : const Color(0xFAEEEBF5),
            border: Border.all(
              color: calColor.withValues(alpha: ext.isDark ? 0.55 : 0.45),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: ext.isDark ? 0.62 : 0.22),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(width: 4, color: calColor),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (cal != null)
                                      Row(
                                        children: [
                                          Text(
                                            marker,
                                            style: TextStyle(fontSize: 10, color: calColor, height: 1),
                                          ),
                                          const SizedBox(width: 5),
                                          Expanded(
                                            child: Text(
                                              cal.name,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: KikiTheme.monoStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
                                                color: calColor,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    const SizedBox(height: 3),
                                    Text(
                                      ev.title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: KikiTheme.tekturStyle(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w600,
                                        color: ext.ink,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 6),
                              const IgnorePointer(child: KikiMascot(size: 40)),
                              const SizedBox(width: 2),
                              IconButton(
                                visualDensity: VisualDensity.compact,
                                padding: EdgeInsets.zero,
                                constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                                tooltip: 'Закрыть',
                                onPressed: () => setState(() => _previewEvent = null),
                                icon: Icon(Icons.close_rounded, size: 17, color: ext.ink2),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Icon(Icons.schedule_rounded, size: 13.5, color: ext.ink2),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  dateLine,
                                  style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink),
                                ),
                              ),
                            ],
                          ),
                          if (ev.location.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Row(
                              children: [
                                Icon(Icons.place_outlined, size: 13.5, color: ext.ink2),
                                const SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    ev.location,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
                                  ),
                                ),
                              ],
                            ),
                          ],
                          if (ev.note.trim().isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              ev.note.trim(),
                              maxLines: 3,
                              overflow: TextOverflow.ellipsis,
                              style: KikiTheme.monoStyle(
                                fontSize: 12,
                                color: ext.ink2,
                                height: 1.38,
                              ),
                            ),
                          ],
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Повторный клик — редактировать',
                                  style: KikiTheme.monoStyle(
                                    fontSize: 10.5,
                                    color: ext.ink2.withValues(alpha: 0.78),
                                  ),
                                ),
                              ),
                              KikiMatteButton(
                                height: 30,
                                borderRadius: 9,
                                accentColor: calColor,
                                label: 'Изменить',
                                onPressed: () {
                                  setState(() => _previewEvent = null);
                                  _openEventEditor(event: ev);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildTaskPreviewPopover(
    KikiThemeExt ext,
    DeadlineTask task,
  ) {
    final taskColor = spaceAccentByName(task.color, ext.isDark);
    final dt = DateTime.tryParse(task.date);
    final dateText = dt != null
        ? '${dt.day} ${_kMonthsGen[dt.month - 1]} ${dt.year}'
        : task.date;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(15),
        onTap: () {
          setState(() => _previewTask = null);
          widget.appState.openList(task.listId);
        },
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(15),
            color: ext.isDark ? const Color(0xF5141522) : const Color(0xFAEEEBF5),
            border: Border.all(
              color: taskColor.withValues(alpha: ext.isDark ? 0.55 : 0.45),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: ext.isDark ? 0.62 : 0.22),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(width: 4, color: taskColor),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Icon(
                                          task.repeat ? Icons.repeat_rounded : Icons.checklist_rounded,
                                          size: 12,
                                          color: taskColor,
                                        ),
                                        const SizedBox(width: 5),
                                        Expanded(
                                          child: Text(
                                            task.repeat ? 'Регулярное дело' : 'Дело из списка',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: KikiTheme.monoStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600,
                                              color: taskColor,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      task.title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: KikiTheme.tekturStyle(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w600,
                                        color: ext.ink,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 6),
                              const IgnorePointer(child: KikiMascot(size: 40)),
                              const SizedBox(width: 2),
                              IconButton(
                                visualDensity: VisualDensity.compact,
                                padding: EdgeInsets.zero,
                                constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                                tooltip: 'Закрыть',
                                onPressed: () => setState(() => _previewTask = null),
                                icon: Icon(Icons.close_rounded, size: 17, color: ext.ink2),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Icon(Icons.calendar_today_outlined, size: 13, color: ext.ink2),
                              const SizedBox(width: 6),
                              Text(
                                '$dateText · ${task.done ? 'Выполнено' : 'Активно'}',
                                style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Повторный клик — открыть список',
                                  style: KikiTheme.monoStyle(
                                    fontSize: 10.5,
                                    color: ext.ink2.withValues(alpha: 0.78),
                                  ),
                                ),
                              ),
                              KikiMatteButton(
                                height: 30,
                                borderRadius: 9,
                                ghost: true,
                                label: task.done ? 'Вернуть' : 'Выполнить',
                                onPressed: () {
                                  setState(() => _previewTask = null);
                                  _toggleDeadlineTask(task);
                                },
                              ),
                              const SizedBox(width: 6),
                              KikiMatteButton(
                                height: 30,
                                borderRadius: 9,
                                accentColor: taskColor,
                                label: 'Список',
                                onPressed: () {
                                  setState(() => _previewTask = null);
                                  widget.appState.openList(task.listId);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildFullMonthGrid(
    KikiThemeExt ext,
    Color accent,
    List<CalEvent> visibleEvents,
    Map<int, KikiCalendar> calById,
    double availWidth,
  ) {
    final now = _dateOnly(DateTime.now());
    final (gridStart, gridEnd) = _visibleRange();
    final totalDays = gridEnd.difference(gridStart).inDays + 1;
    final weeks = (totalDays / 7).ceil();
    final isCompact = availWidth < 680;
    final cellMinH = isCompact ? 82.0 : 114.0;
    final rose = spaceAccentByName('rose', ext.isDark);
    final gridBorder = ext.isDark
        ? const Color(0x17E2DEF8)
        : const Color(0x1F201C34);

    return DotCard(
      flatSurface: true,
      padding: const EdgeInsets.all(10),
      borderRadius: 18,
      child: Column(
        children: [
          Row(
            children: List.generate(7, (i) {
              final isWeekend = i >= 5;
              return Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Text(
                    _kWeekdays[i],
                    textAlign: TextAlign.center,
                    style: KikiTheme.monoStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w500,
                      letterSpacing: 0.6,
                      color: isWeekend ? rose.withValues(alpha: 0.85) : ext.ink2,
                    ),
                  ),
                ),
              );
            }),
          ),
          for (int w = 0; w < weeks; w++)
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: List.generate(7, (dIdx) {
                  final day = gridStart.add(Duration(days: w * 7 + dIdx));
                  final inMonth = day.month == _anchor.month;
                  final isToday = day == now;
                  final isWeekend = dIdx >= 5;
                  final ymdStr = _ymd(day);

                  final dayBdays = _birthdays.where((b) => b.month == day.month && b.day == day.day).toList();
                  final dayEvents = visibleEvents.where((e) => _eventOnDay(e, day)).toList();
                  final multiEvents = dayEvents.where(_isMultiDay).toList();
                  final singleEvents = dayEvents.where((e) => !_isMultiDay(e)).toList();
                  final dayLists = _deadlineLists.where((l) => _listOnDay(l, day)).toList();
                  final dayTasks = _deadlineTasks.where((t) => t.date == ymdStr).toList();

                  // Определяем параметры dot-matrix полосы `.msp` (начало / середина / конец)
                  Color? spanColor;
                  bool spanStart = true;
                  bool spanEnd = true;
                  if (multiEvents.isNotEmpty) {
                    final ev = multiEvents.first;
                    spanColor = spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark);
                    spanStart = _dateOnly(ev.startsAt) == day || dIdx == 0;
                    spanEnd = _dateOnly(ev.endsAt) == day || dIdx == 6;
                  } else if (dayLists.isNotEmpty) {
                    final l = dayLists.first;
                    spanColor = spaceAccentByName(l.color, ext.isDark);
                    spanStart = l.from == ymdStr || dIdx == 0;
                    spanEnd = (l.to ?? l.from) == ymdStr || dIdx == 6;
                  }

                  final maxItems = isCompact ? 2 : 3;
                  final widgets = <Widget>[];
                  int totalCount = 0;

                  for (final ev in multiEvents) {
                    totalCount++;
                    final showLabel = _dateOnly(ev.startsAt) == day || dIdx == 0;
                    if (showLabel && widgets.length < maxItems) {
                      final col = spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark);
                      widgets.add(_monthPill(
                        ext,
                        col: col,
                        text: ev.title,
                        isSpanLabel: true,
                        onTap: () => _handleEventTap(ev),
                      ));
                    }
                  }
                  for (final l in dayLists) {
                    totalCount++;
                    if (widgets.length < maxItems) {
                      final col = spaceAccentByName(l.color, ext.isDark);
                      widgets.add(_monthPill(
                        ext,
                        col: col,
                        text: l.name,
                        isSpanLabel: true,
                        onTap: () => widget.appState.openList(l.id),
                      ));
                    }
                  }
                  for (final ev in singleEvents) {
                    totalCount++;
                    if (widgets.length < maxItems) {
                      final col = spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark);
                      final lbl = ev.allDay ? ev.title : '${_hm(ev.startsAt)} ${ev.title}';
                      widgets.add(_monthPill(
                        ext,
                        col: col,
                        text: lbl,
                        onTap: () => _handleEventTap(ev),
                      ));
                    }
                  }
                  for (final t in dayTasks) {
                    totalCount++;
                    if (widgets.length < maxItems) {
                      final col = spaceAccentByName(t.color, ext.isDark);
                      widgets.add(_monthPill(
                        ext,
                        col: col,
                        text: t.title,
                        outlined: true,
                        done: t.done,
                        onTap: () => _handleTaskTap(t),
                      ));
                    }
                  }
                  final hidden = (totalCount - widgets.length).clamp(0, 99);

                  return Expanded(
                    child: InkWell(
                      onTap: () => _openDayModal(day, visibleEvents, calById),
                      child: Container(
                        constraints: BoxConstraints(minHeight: cellMinH),
                        decoration: BoxDecoration(
                          border: Border(
                            top: BorderSide(color: gridBorder),
                            left: dIdx > 0 ? BorderSide(color: gridBorder) : BorderSide.none,
                          ),
                        ),
                        child: Stack(
                          children: [
                            // Бесшовная dot-matrix заливка многодневных событий / отпусков (`.msp`)
                            if (spanColor != null)
                              Positioned.fill(
                                top: 3,
                                bottom: 3,
                                child: DotMatrixSpanBg(
                                  color: spanColor,
                                  isDark: ext.isDark,
                                  roundLeft: spanStart,
                                  roundRight: spanEnd,
                                  radius: 10,
                                ),
                              ),
                            Padding(
                              padding: EdgeInsets.all(isCompact ? 4 : 6),
                              child: Opacity(
                                opacity: inMonth ? 1.0 : 0.42,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    // Верхняя строка клетки: число дня (`1✦`) + круглый значок ДР
                                    Row(
                                      children: [
                                        Stack(
                                          clipBehavior: Clip.none,
                                          children: [
                                            Container(
                                              width: 28,
                                              height: 28,
                                              alignment: Alignment.center,
                                              decoration: isToday
                                                  ? BoxDecoration(
                                                      borderRadius: BorderRadius.circular(8),
                                                      color: Color.lerp(
                                                        ext.isDark ? const Color(0xFF0C0B14) : const Color(0xFFE8E6F0),
                                                        accent,
                                                        ext.isDark ? 0.24 : 0.26,
                                                      ),
                                                      border: Border.all(color: accent, width: 1.5),
                                                      boxShadow: ext.isDark
                                                          ? [BoxShadow(color: accent.withValues(alpha: 0.45), blurRadius: 10)]
                                                          : null,
                                                    )
                                                  : (spanColor != null
                                                      ? BoxDecoration(
                                                          borderRadius: BorderRadius.circular(7),
                                                          color: ext.isDark
                                                              ? const Color(0xC20E0F18)
                                                              : const Color(0xE0E8E6F0),
                                                        )
                                                      : null),
                                              child: Text(
                                                '${day.day}',
                                                style: KikiTheme.monoStyle(
                                                  fontSize: isCompact ? 11.5 : 13,
                                                  fontWeight: FontWeight.w600,
                                                  color: isToday
                                                      ? (ext.isDark ? Colors.white : accent)
                                                      : isWeekend
                                                          ? ext.danger
                                                          : ext.ink,
                                                ),
                                              ),
                                            ),
                                            if (isToday)
                                              Positioned(
                                                top: -4,
                                                right: -4,
                                                child: Text(
                                                  '✦',
                                                  style: TextStyle(
                                                    fontSize: 9.5,
                                                    height: 1,
                                                    color: accent,
                                                  ),
                                                ),
                                              ),
                                          ],
                                        ),
                                        if (dayBdays.isNotEmpty) ...[
                                          const SizedBox(width: 4),
                                          for (final b in dayBdays.take(2))
                                            _birthdayBadge(
                                              ext,
                                              rose: rose,
                                              jubilee: _isJubilee(b, day.year),
                                              tooltip: b.name,
                                            ),
                                        ],
                                      ],
                                    ),
                                    const SizedBox(height: 5),
                                    ...widgets,
                                    if (hidden > 0)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 2, left: 4),
                                        child: Text(
                                          '+$hidden ещё',
                                          style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
              ),
            ),
        ],
      ),
    );
  }

  Widget _birthdayBadge(
    KikiThemeExt ext, {
    required Color rose,
    required bool jubilee,
    required String tooltip,
  }) {
    return Tooltip(
      message: 'День рождения: $tooltip',
      child: Container(
        width: 20,
        height: 20,
        margin: const EdgeInsets.only(right: 2),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: jubilee
              ? const LinearGradient(colors: [Color(0xFFFFF0BD), Color(0xFFFFD6EA)])
              : null,
          color: jubilee ? null : rose.withValues(alpha: ext.isDark ? 0.28 : 0.26),
          border: jubilee ? Border.all(color: const Color(0xFFE3B13A), width: 1.4) : null,
          boxShadow: jubilee
              ? [BoxShadow(color: const Color(0xFFF0BE46).withValues(alpha: 0.55), blurRadius: 6)]
              : null,
        ),
        child: Icon(
          Icons.card_giftcard_rounded,
          size: 11.5,
          color: jubilee
              ? const Color(0xFF5A3B00)
              : (ext.isDark ? const Color(0xFFFFB3D1) : const Color(0xFFC2417A)),
        ),
      ),
    );
  }

  /// Пилюля события/задачи `.mi` / `.mspl` из `calendar.css`.
  Widget _monthPill(
    KikiThemeExt ext, {
    required Color col,
    required String text,
    bool isSpanLabel = false,
    bool outlined = false,
    bool done = false,
    required VoidCallback onTap,
  }) {
    final radius = const BorderRadius.only(
      topLeft: Radius.circular(4),
      topRight: Radius.circular(7),
      bottomRight: Radius.circular(7),
      bottomLeft: Radius.circular(4),
    );

    final BoxDecoration deco;
    if (outlined) {
      deco = BoxDecoration(
        borderRadius: radius,
        color: ext.isDark
            ? col.withValues(alpha: 0.08)
            : const Color(0xE0DCD9E7),
        border: Border.all(
          color: col.withValues(alpha: ext.isDark ? 0.58 : 0.72),
          width: 1.3,
        ),
      );
    } else {
      deco = BoxDecoration(
        borderRadius: radius,
        color: isSpanLabel
            ? (ext.isDark
                ? Color.lerp(const Color(0xF00C0B14), col, 0.20)
                : Color.lerp(ext.surface, col, 0.26))
            : (ext.isDark
                ? Color.lerp(const Color(0xFF0C0B14), col, 0.16)
                : Color.lerp(ext.surface, col, 0.22)),
        border: Border(
          left: BorderSide(color: col, width: isSpanLabel ? 2.5 : 3.0),
          top: BorderSide(color: col.withValues(alpha: ext.isDark ? 0.28 : 0.35), width: 0.8),
          right: BorderSide(color: col.withValues(alpha: ext.isDark ? 0.28 : 0.35), width: 0.8),
          bottom: BorderSide(color: col.withValues(alpha: ext.isDark ? 0.28 : 0.35), width: 0.8),
        ),
      );
    }

    return GestureDetector(
      onTap: onTap,
      child: Opacity(
        opacity: done ? 0.55 : 1.0,
        child: Container(
          margin: const EdgeInsets.only(bottom: 3),
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2.5),
          decoration: deco,
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: KikiTheme.monoStyle(
              fontSize: 11,
              fontWeight: isSpanLabel ? FontWeight.w600 : FontWeight.w500,
              color: isSpanLabel && ext.isDark ? col : ext.ink,
              decoration: done ? TextDecoration.lineThrough : null,
            ),
          ),
        ),
      ),
    );
  }

  /// Почасовая сетка для режимов «Неделя» и «День» (`.cal` + `.col > .now`).
  Widget _buildHourlyTimeline(
    KikiThemeExt ext,
    Color accent,
    List<CalEvent> visibleEvents,
    Map<int, KikiCalendar> calById, {
    required bool isWeek,
  }) {
    final days = isWeek
        ? List.generate(7, (i) => _startOfWeek(_anchor).add(Duration(days: i)))
        : [_anchor];
    final now = DateTime.now();
    final today = _dateOnly(now);
    const hourH = 54.0;
    const hoursStart = 7;
    const hoursCount = 17;
    final gridBorder = ext.isDark ? const Color(0x16E2DEF8) : const Color(0x1C201C34);
    final rose = spaceAccentByName('rose', ext.isDark);
    final coral = ext.danger;

    return DotCard(
      flatSurface: true,
      padding: EdgeInsets.zero,
      borderRadius: 18,
      child: Column(
        children: [
          Container(
            decoration: BoxDecoration(border: Border(bottom: BorderSide(color: gridBorder))),
            child: Row(
              children: [
                const SizedBox(width: 48),
                for (final d in days)
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
                      decoration: BoxDecoration(
                        border: Border(left: BorderSide(color: gridBorder)),
                      ),
                      child: Column(
                        children: [
                          Text(
                            _kWeekdays[d.weekday - 1],
                            style: KikiTheme.monoStyle(
                              fontSize: 11,
                              color: d.weekday >= 6 ? rose : ext.ink2,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Container(
                            width: 34,
                            height: 34,
                            alignment: Alignment.center,
                            decoration: d == today
                                ? BoxDecoration(
                                    borderRadius: BorderRadius.circular(8),
                                    color: Color.lerp(
                                      ext.isDark ? const Color(0xFF0C0B14) : const Color(0xFFE8E6F0),
                                      accent,
                                      0.24,
                                    ),
                                    border: Border.all(color: accent, width: 1.5),
                                  )
                                : null,
                            child: Text(
                              d == today ? '${d.day}✦' : '${d.day}',
                              style: KikiTheme.monoStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                                color: d == today ? (ext.isDark ? Colors.white : accent) : ext.ink,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
          // Строка «Весь день»
          Container(
            decoration: BoxDecoration(border: Border(bottom: BorderSide(color: gridBorder))),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: 48,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                    child: Text(
                      'День',
                      textAlign: TextAlign.center,
                      style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                    ),
                  ),
                ),
                for (final d in days)
                  Expanded(
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 36),
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(border: Border(left: BorderSide(color: gridBorder))),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (final b in _birthdays.where((b) => b.month == d.month && b.day == d.day))
                            _monthPill(ext, col: rose, text: '🎁 ${b.name}', isSpanLabel: true, onTap: _openBirthdaysModal),
                          for (final ev in visibleEvents.where((e) => _eventOnDay(e, d) && (e.allDay || _isMultiDay(e))))
                            _monthPill(
                              ext,
                              col: spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark),
                              text: ev.title,
                              isSpanLabel: true,
                              onTap: () => _handleEventTap(ev),
                            ),
                          for (final t in _deadlineTasks.where((t) => t.date == _ymd(d)))
                            _monthPill(
                              ext,
                              col: spaceAccentByName(t.color, ext.isDark),
                              text: t.title,
                              outlined: true,
                              done: t.done,
                              onTap: () => _handleTaskTap(t),
                            ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
          // Почасовая сетка 07:00–23:00
          SizedBox(
            height: hoursCount * hourH,
            child: Row(
              children: [
                SizedBox(
                  width: 48,
                  child: Column(
                    children: List.generate(hoursCount, (i) {
                      final h = hoursStart + i;
                      return SizedBox(
                        height: hourH,
                        child: Align(
                          alignment: Alignment.topRight,
                          child: Padding(
                            padding: const EdgeInsets.only(top: 4, right: 6),
                            child: Text(
                              '${h.toString().padLeft(2, '0')}:00',
                              style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                            ),
                          ),
                        ),
                      );
                    }),
                  ),
                ),
                for (final d in days)
                  Expanded(
                    child: Container(
                      decoration: BoxDecoration(border: Border(left: BorderSide(color: gridBorder))),
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: [
                          Column(
                            children: List.generate(hoursCount, (i) {
                              final h = hoursStart + i;
                              return InkWell(
                                onTap: () => _openEventEditor(day: d, hour: h),
                                child: Container(
                                  height: hourH,
                                  decoration: BoxDecoration(
                                    border: Border(
                                      top: i == 0 ? BorderSide.none : BorderSide(color: gridBorder),
                                    ),
                                  ),
                                ),
                              );
                            }),
                          ),
                          for (final ev in visibleEvents.where((e) => _eventOnDay(e, d) && !e.allDay && !_isMultiDay(e)))
                            Builder(builder: (_) {
                              final startMin = ev.startsAt.hour * 60 + ev.startsAt.minute;
                              final endMin = ev.endsAt.hour * 60 + ev.endsAt.minute;
                              final top = ((startMin - hoursStart * 60) / 60.0) * hourH;
                              final height = max(26.0, ((endMin - startMin) / 60.0) * hourH);
                              if (top + height < 0 || top > hoursCount * hourH) {
                                return const SizedBox.shrink();
                              }
                              final col = spaceAccentByName(calById[ev.calendarId]?.color ?? 'sky', ext.isDark);
                              return Positioned(
                                top: max(0, top),
                                left: 3,
                                right: 3,
                                height: height,
                                child: GestureDetector(
                                  onTap: () => _handleEventTap(ev),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                                    decoration: BoxDecoration(
                                      borderRadius: const BorderRadius.only(
                                        topLeft: Radius.circular(4),
                                        topRight: Radius.circular(8),
                                        bottomRight: Radius.circular(8),
                                        bottomLeft: Radius.circular(4),
                                      ),
                                      color: ext.isDark
                                          ? Color.lerp(const Color(0xFF0C0B14), col, 0.16)
                                          : Color.lerp(ext.surface, col, 0.24),
                                      border: Border(
                                        left: BorderSide(color: col, width: 3),
                                        top: BorderSide(color: col.withValues(alpha: 0.35)),
                                        right: BorderSide(color: col.withValues(alpha: 0.35)),
                                        bottom: BorderSide(color: col.withValues(alpha: 0.35)),
                                      ),
                                    ),
                                    child: Text(
                                      '${_hm(ev.startsAt)} ${ev.title}',
                                      maxLines: height > 44 ? 2 : 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: KikiTheme.monoStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: ext.ink),
                                    ),
                                  ),
                                ),
                              );
                            }),
                          // Коралловая линия текущего времени `.col > .now` с точкой слева
                          if (d == today && now.hour >= hoursStart && now.hour < hoursStart + hoursCount)
                            Positioned(
                              top: ((now.hour * 60 + now.minute - hoursStart * 60) / 60.0) * hourH - 4,
                              left: -4,
                              right: 0,
                              child: IgnorePointer(
                                child: Row(
                                  children: [
                                    Container(
                                      width: 8,
                                      height: 8,
                                      decoration: BoxDecoration(shape: BoxShape.circle, color: coral),
                                    ),
                                    Expanded(child: Container(height: 2, color: coral)),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Компактный годовой календарь 4/3/2/1 колонки (через `/api/events/summary/`) + легенда `.ylegend`.
  Widget _buildYearView(
    KikiThemeExt ext,
    Color accent,
    double maxWidth,
  ) {
    final cols = maxWidth >= 1120 ? 4 : (maxWidth >= 780 ? 3 : (maxWidth >= 520 ? 2 : 1));
    final now = _dateOnly(DateTime.now());
    final year = _anchor.year;
    final rose = spaceAccentByName('rose', ext.isDark);
    final peach = spaceAccentByName('peach', ext.isDark);
    final lilac = spaceAccentByName('lilac', ext.isDark);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: 12,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            mainAxisExtent: 264,
          ),
          itemBuilder: (context, mIdx) {
            final month = mIdx + 1;
            final first = DateTime(year, month, 1);
            final leading = first.weekday - 1;
            final daysInMonth = DateTime(year, month + 1, 0).day;
            final bdays = {for (final b in _birthdays) if (b.month == month) b.day};
            final evCountByDay = <int, int>{};
            final dlDays = <int>{};
            final mPrefix = '$year-${month.toString().padLeft(2, '0')}-';
            for (final entry in _yearSummary.entries) {
              if (entry.key.startsWith(mPrefix)) {
                final dNum = int.tryParse(entry.key.substring(8));
                if (dNum != null) {
                  final evCnt = (entry.value['events'] as num?)?.toInt() ?? 0;
                  if (evCnt > 0) evCountByDay[dNum] = evCnt;
                  if (((entry.value['deadlines'] as num?)?.toInt() ?? 0) > 0) dlDays.add(dNum);
                }
              }
            }

            return DotCard(
              flatSurface: true,
              borderRadius: 18,
              padding: const EdgeInsets.fromLTRB(10, 11, 10, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InkWell(
                    borderRadius: BorderRadius.circular(6),
                    onTap: () {
                      setState(() {
                        _anchor = DateTime(year, month, 1);
                        _view = _CalView.month;
                      });
                      _load();
                    },
                    child: Padding(
                      padding: const EdgeInsets.only(left: 4, bottom: 6),
                      child: Text(
                        _kMonths[mIdx],
                        style: KikiTheme.monoStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                          color: ext.ink,
                        ),
                      ),
                    ),
                  ),
                  Row(
                    children: _kWeekdays
                        .map(
                          (w) => Expanded(
                            child: Text(
                              w,
                              textAlign: TextAlign.center,
                              style: KikiTheme.monoStyle(fontSize: 9.5, color: ext.ink2),
                            ),
                          ),
                        )
                        .toList(),
                  ),
                  const SizedBox(height: 4),
                  Expanded(
                    child: GridView.builder(
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: leading + daysInMonth,
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 7,
                        mainAxisSpacing: 3,
                        crossAxisSpacing: 3,
                      ),
                      itemBuilder: (ctx, i) {
                        final d = i - leading + 1;
                        if (d < 1) return const SizedBox.shrink();
                        final dt = DateTime(year, month, d);
                        final isToday = dt == now;
                        final hasB = bdays.contains(d);
                        final evCnt = evCountByDay[d] ?? 0;
                        final hasD = dlDays.contains(d);

                        Color cellBg = ext.isDark
                            ? Colors.white.withValues(alpha: 0.045)
                            : ext.ink.withValues(alpha: 0.04);
                        Color textCol = ext.ink;
                        if (evCnt >= 3) {
                          cellBg = lilac.withValues(alpha: ext.isDark ? 0.65 : 0.70);
                          textCol = const Color(0xFF19142B);
                        } else if (evCnt == 2) {
                          cellBg = lilac.withValues(alpha: ext.isDark ? 0.34 : 0.44);
                        } else if (evCnt == 1) {
                          cellBg = lilac.withValues(alpha: ext.isDark ? 0.16 : 0.24);
                        }

                        return InkWell(
                          borderRadius: BorderRadius.circular(7),
                          onTap: () {
                            setState(() {
                              _anchor = dt;
                              _view = _CalView.month;
                            });
                            _load();
                          },
                          child: Container(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(7),
                              color: cellBg,
                              border: isToday ? Border.all(color: accent, width: 1.5) : null,
                            ),
                            child: Stack(
                              children: [
                                Positioned(
                                  top: 2,
                                  left: 3,
                                  child: Text(
                                    '$d',
                                    style: KikiTheme.monoStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                      color: textCol,
                                    ),
                                  ),
                                ),
                                if (hasD)
                                  Positioned(
                                    top: 3,
                                    right: 3,
                                    child: Container(
                                      width: 4.5,
                                      height: 4.5,
                                      decoration: BoxDecoration(shape: BoxShape.circle, color: peach),
                                    ),
                                  ),
                                if (hasB)
                                  Positioned(
                                    bottom: 3,
                                    left: 3,
                                    child: Container(
                                      width: 5,
                                      height: 5,
                                      decoration: BoxDecoration(shape: BoxShape.circle, color: rose),
                                    ),
                                  ),
                                if (isToday)
                                  Positioned(
                                    bottom: 3,
                                    right: 3,
                                    child: Transform.rotate(
                                      angle: pi / 4,
                                      child: Container(width: 4, height: 4, color: accent),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        const SizedBox(height: 12),
        // Легенда `.ylegend`
        DotCard(
          flatSurface: true,
          borderRadius: 12,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Wrap(
            spacing: 14,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _legendItem(ext, lilac.withValues(alpha: 0.25), '1 соб.'),
              _legendItem(ext, lilac.withValues(alpha: 0.48), '2 соб.'),
              _legendItem(ext, lilac.withValues(alpha: 0.72), '3+ соб.'),
              _legendItem(ext, peach, 'Дедлайны задач'),
              _legendItem(ext, rose, 'Дни рождения'),
            ],
          ),
        ),
      ],
    );
  }

  Widget _legendItem(KikiThemeExt ext, Color color, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 11,
          height: 11,
          decoration: BoxDecoration(shape: BoxShape.circle, color: color),
        ),
        const SizedBox(width: 6),
        Text(label, style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
      ],
    );
  }
}

// ---------------------------------------------------------------- Редактор события

class _EventEditorModal extends StatefulWidget {
  final AppState appState;
  final List<KikiCalendar> calendars;
  final DateTime initialDate;
  final int? initialHour;
  final CalEvent? event;

  const _EventEditorModal({
    required this.appState,
    required this.calendars,
    required this.initialDate,
    this.initialHour,
    this.event,
  });

  @override
  State<_EventEditorModal> createState() => _EventEditorModalState();
}

class _EventEditorModalState extends State<_EventEditorModal> {
  late final TextEditingController _titleCtrl;
  late final TextEditingController _locationCtrl;
  late final TextEditingController _noteCtrl;
  late int _calendarId;
  late bool _allDay;
  late DateTime _startDate;
  late DateTime _endDate;
  late TimeOfDay _startTime;
  late TimeOfDay _endTime;
  bool _saving = false;
  String? _error;

  bool get _isEdit => widget.event != null;

  @override
  void initState() {
    super.initState();
    final ev = widget.event;
    _titleCtrl = TextEditingController(text: ev?.title ?? '');
    _locationCtrl = TextEditingController(text: ev?.location ?? '');
    _noteCtrl = TextEditingController(text: ev?.note ?? '');
    _calendarId = ev?.calendarId ?? widget.calendars.first.id;
    _allDay = ev?.allDay ?? false;
    _startDate = ev != null ? _dateOnly(ev.startsAt) : widget.initialDate;
    _endDate = ev != null ? _dateOnly(ev.endsAt) : widget.initialDate;
    final startH = widget.initialHour ?? 10;
    _startTime = ev != null
        ? TimeOfDay(hour: ev.startsAt.hour, minute: ev.startsAt.minute)
        : TimeOfDay(hour: startH, minute: 0);
    _endTime = ev != null
        ? TimeOfDay(hour: ev.endsAt.hour, minute: ev.endsAt.minute)
        : TimeOfDay(hour: (startH + 1).clamp(0, 23), minute: 0);
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _locationCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate({required bool isStart}) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: isStart ? _startDate : _endDate,
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked != null) {
      setState(() {
        if (isStart) {
          _startDate = picked;
          if (_endDate.isBefore(_startDate)) _endDate = _startDate;
        } else {
          _endDate = picked.isBefore(_startDate) ? _startDate : picked;
        }
      });
    }
  }

  Future<void> _pickTime({required bool isStart}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: isStart ? _startTime : _endTime,
    );
    if (picked != null) {
      setState(() {
        if (isStart) {
          _startTime = picked;
        } else {
          _endTime = picked;
        }
      });
    }
  }

  Future<void> _save() async {
    final title = _titleCtrl.text.trim();
    if (title.isEmpty) {
      setState(() => _error = 'Введите название события');
      return;
    }

    final starts = _allDay
        ? DateTime(_startDate.year, _startDate.month, _startDate.day, 0, 0)
        : DateTime(_startDate.year, _startDate.month, _startDate.day, _startTime.hour, _startTime.minute);
    var ends = _allDay
        ? DateTime(_endDate.year, _endDate.month, _endDate.day, 23, 59)
        : DateTime(_endDate.year, _endDate.month, _endDate.day, _endTime.hour, _endTime.minute);
    if (!ends.isAfter(starts)) {
      ends = starts.add(const Duration(hours: 1));
    }

    setState(() {
      _saving = true;
      _error = null;
    });

    try {
      if (_isEdit) {
        await widget.appState.api.patchEvent(
          widget.event!.id,
          title: title,
          startsAt: starts,
          endsAt: ends,
          allDay: _allDay,
          location: _locationCtrl.text,
          note: _noteCtrl.text,
        );
      } else {
        await widget.appState.api.createEvent(
          _calendarId,
          title: title,
          startsAt: starts,
          endsAt: ends,
          allDay: _allDay,
          location: _locationCtrl.text,
          note: _noteCtrl.text,
        );
      }
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _delete() async {
    if (!_isEdit) return;
    setState(() => _saving = true);
    try {
      await widget.appState.api.deleteEvent(widget.event!.id);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Padding(
      padding: const EdgeInsets.all(16),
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
                    _isEdit ? 'Событие' : 'Новое событие',
                    style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink),
                  ),
                  const Spacer(),
                  if (_isEdit)
                    IconButton(
                      tooltip: 'Удалить',
                      onPressed: _saving ? null : _delete,
                      icon: Icon(Icons.delete_outline_rounded, color: ext.danger, size: 20),
                    ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(false),
                    icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _titleCtrl,
                autofocus: !_isEdit,
                decoration: const InputDecoration(labelText: 'Название'),
              ),
              const SizedBox(height: 10),
              if (!_isEdit && widget.calendars.length > 1) ...[
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: widget.calendars.map((c) {
                    final col = spaceAccentByName(c.color, ext.isDark);
                    return ChoiceChip(
                      label: Text(c.name, style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink)),
                      selected: c.id == _calendarId,
                      selectedColor: col.withValues(alpha: 0.22),
                      onSelected: (_) => setState(() => _calendarId = c.id),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 10),
              ],
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickDate(isStart: true),
                      icon: const Icon(Icons.event_rounded, size: 15),
                      label: Text('С ${_startDate.day}.${_startDate.month.toString().padLeft(2, '0')}'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickDate(isStart: false),
                      icon: const Icon(Icons.event_rounded, size: 15),
                      label: Text('По ${_endDate.day}.${_endDate.month.toString().padLeft(2, '0')}'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  FilterChip(
                    label: Text('Весь день', style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink)),
                    selected: _allDay,
                    onSelected: (v) => setState(() => _allDay = v),
                  ),
                  if (!_allDay) ...[
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => _pickTime(isStart: true),
                        child: Text('${_startTime.hour.toString().padLeft(2, '0')}:${_startTime.minute.toString().padLeft(2, '0')}'),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => _pickTime(isStart: false),
                        child: Text('${_endTime.hour.toString().padLeft(2, '0')}:${_endTime.minute.toString().padLeft(2, '0')}'),
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _locationCtrl,
                decoration: const InputDecoration(labelText: 'Место (необязательно)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _noteCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Заметка (необязательно)'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
              ],
              const SizedBox(height: 14),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(_isEdit ? 'Сохранить' : 'Создать событие'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Создание/редактирование календаря

class _CalendarFormModal extends StatefulWidget {
  final AppState appState;
  final KikiCalendar? calendar;

  const _CalendarFormModal({required this.appState, this.calendar});

  @override
  State<_CalendarFormModal> createState() => _CalendarFormModalState();
}

class _CalendarFormModalState extends State<_CalendarFormModal> {
  late final TextEditingController _nameCtrl;
  late String _color;
  bool _saving = false;
  String? _error;

  bool get _isEdit => widget.calendar != null;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.calendar?.name ?? '');
    _color = widget.calendar?.color ?? kSpaceColors[Random().nextInt(kSpaceColors.length)].keyName;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Введите название календаря');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (_isEdit) {
        await widget.appState.api.patchCalendar(widget.calendar!.id, name: name, color: _color);
      } else {
        await widget.appState.api.createCalendar(name: name, color: _color);
      }
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _delete() async {
    if (!_isEdit) return;
    setState(() => _saving = true);
    try {
      await widget.appState.api.deleteCalendar(widget.calendar!.id);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Padding(
      padding: const EdgeInsets.all(16),
      child: DotCard(
        borderRadius: 20,
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Text(
                  _isEdit ? 'Настроить календарь' : 'Новый календарь',
                  style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink),
                ),
                const Spacer(),
                if (_isEdit)
                  IconButton(
                    tooltip: 'Удалить календарь',
                    onPressed: _saving ? null : _delete,
                    icon: Icon(Icons.delete_outline_rounded, color: ext.danger, size: 20),
                  ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(false),
                  icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _nameCtrl,
              autofocus: !_isEdit,
              decoration: const InputDecoration(labelText: 'Название'),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: kSpaceColors.map((spec) {
                final col = spaceAccentByName(spec.keyName, ext.isDark);
                final sel = _color == spec.keyName;
                return InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: () => setState(() => _color = spec.keyName),
                  child: Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: col,
                      border: sel ? Border.all(color: ext.ink, width: 2.2) : null,
                    ),
                  ),
                );
              }).toList(),
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
            ],
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: Text(_isEdit ? 'Сохранить' : 'Создать'),
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Дни рождения

class _BirthdaysModal extends StatefulWidget {
  final AppState appState;
  final List<BirthdayItem> initial;

  const _BirthdaysModal({required this.appState, required this.initial});

  @override
  State<_BirthdaysModal> createState() => _BirthdaysModalState();
}

class _BirthdaysModalState extends State<_BirthdaysModal> {
  late List<BirthdayItem> _items;
  final _nameCtrl = TextEditingController();
  final _dayCtrl = TextEditingController();
  final _monthCtrl = TextEditingController();
  final _yearCtrl = TextEditingController();
  bool _saving = false;
  bool _changed = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _items = List<BirthdayItem>.from(widget.initial);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _dayCtrl.dispose();
    _monthCtrl.dispose();
    _yearCtrl.dispose();
    super.dispose();
  }

  Future<void> _add() async {
    final name = _nameCtrl.text.trim();
    final day = int.tryParse(_dayCtrl.text.trim());
    final month = int.tryParse(_monthCtrl.text.trim());
    final year = _yearCtrl.text.trim().isEmpty ? null : int.tryParse(_yearCtrl.text.trim());
    if (name.isEmpty || day == null || month == null) {
      setState(() => _error = 'Укажите имя, день и месяц');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final created = await widget.appState.api.createBirthday(
        name: name,
        day: day,
        month: month,
        year: year,
      );
      if (!mounted) return;
      _nameCtrl.clear();
      _dayCtrl.clear();
      _monthCtrl.clear();
      _yearCtrl.clear();
      setState(() {
        _items = [..._items, created];
        _saving = false;
        _changed = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _delete(BirthdayItem b) async {
    try {
      await widget.appState.api.deleteBirthday(b.id);
      if (!mounted) return;
      setState(() {
        _items = _items.where((x) => x.id != b.id).toList();
        _changed = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final rose = spaceAccentByName('rose', ext.isDark);
    return Padding(
      padding: const EdgeInsets.all(16),
      child: DotCard(
        accentColor: rose,
        borderRadius: 20,
        padding: const EdgeInsets.all(20),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.card_giftcard_rounded, color: rose, size: 20),
                  const SizedBox(width: 8),
                  Text('Дни рождения', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600, color: ext.ink)),
                  const Spacer(),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(_changed),
                    icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Имя', isDense: true)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(child: TextField(controller: _dayCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'День', isDense: true))),
                  const SizedBox(width: 6),
                  Expanded(child: TextField(controller: _monthCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Месяц', isDense: true))),
                  const SizedBox(width: 6),
                  Expanded(child: TextField(controller: _yearCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Год', isDense: true))),
                  const SizedBox(width: 6),
                  KikiMatteButton(
                    width: 42,
                    height: 42,
                    accentColor: rose,
                    onPressed: _saving ? null : _add,
                    icon: const Icon(Icons.add_rounded, size: 20),
                  ),
                ],
              ),
              if (_error != null) ...[
                const SizedBox(height: 6),
                Text(_error!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
              ],
              const SizedBox(height: 12),
              if (_items.isEmpty)
                Text('Список дней рождения пуст.', style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2))
              else
                ..._items.map((b) => ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.card_giftcard_rounded, size: 17, color: rose),
                      title: Text(b.name, style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink)),
                      subtitle: Text(
                        '${b.day} ${_kMonthsGen[(b.month - 1).clamp(0, 11)]}${b.year != null ? ' ${b.year}' : ''}',
                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                      ),
                      trailing: IconButton(
                        onPressed: () => _delete(b),
                        icon: Icon(Icons.delete_outline_rounded, size: 18, color: ext.danger),
                      ),
                    )),
            ],
          ),
        ),
      ),
    );
  }
}
