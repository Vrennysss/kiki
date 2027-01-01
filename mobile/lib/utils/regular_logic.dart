import '../models/models.dart';

/// Логика регулярных задач (порт `frontend/src/lib/repeat.ts` + `regular.ts`).

const List<String> kRuleColors = ['mint', 'peach', 'lilac', 'sky', 'butter', 'rose'];

const List<String> _kWdShort = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const List<String> _kWdCap = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const List<String> _kMonthsShort = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
];

String ruleColorName(int taskId) {
  final n = kRuleColors.length;
  return kRuleColors[((taskId % n) + n) % n];
}

String formatYmd(DateTime d) {
  final m = d.month.toString().padLeft(2, '0');
  final day = d.day.toString().padLeft(2, '0');
  return '${d.year}-$m-$day';
}

DateTime parseYmd(String iso) {
  final parts = iso.split('-');
  if (parts.length == 3) {
    final y = int.tryParse(parts[0]) ?? 2026;
    final m = int.tryParse(parts[1]) ?? 1;
    final d = int.tryParse(parts[2]) ?? 1;
    return DateTime(y, m, d);
  }
  return DateTime.tryParse(iso)?.toLocal() ?? DateTime.now();
}

int daysBetweenYmd(String iso, String todayIso) {
  final a = parseYmd(iso);
  final b = parseYmd(todayIso);
  return a.difference(b).inDays;
}

String _daysWord(int n) {
  final d = n % 10;
  final dd = n % 100;
  if (d == 1 && dd != 11) return 'день';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'дня';
  return 'дней';
}

String pluralOverdue(int n) {
  final d = n % 10;
  final dd = n % 100;
  if (d == 1 && dd != 11) return '$n просрочена';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return '$n просрочены';
  return '$n просрочено';
}

String dayMonthShort(String iso) {
  final d = parseYmd(iso);
  return '${d.day} ${_kMonthsShort[(d.month - 1).clamp(0, 11)]}';
}

String orbitNodeDateLabel(String iso, String todayIso, {bool done = false}) {
  final diff = daysBetweenYmd(iso, todayIso);
  if (diff < 0) return dayMonthShort(iso);
  if (diff == 0) return done ? 'Сегодня · готово' : 'Сегодня · ${dayMonthShort(iso)}';
  if (diff == 1) return 'Завтра · ${dayMonthShort(iso)}';
  final d = parseYmd(iso);
  return '${_kWdCap[d.weekday - 1]} · ${dayMonthShort(iso)}';
}

bool repeatOccursOn(Map<String, dynamic> repeat, String startIso, String dayIso) {
  if (dayIso.compareTo(startIso) < 0) return false;
  final until = repeat['until'] as String?;
  if (until != null && until.isNotEmpty && dayIso.compareTo(until) > 0) return false;

  final type = (repeat['type'] as String?) ?? 'interval';
  final day = parseYmd(dayIso);
  final rawDays = (repeat['days'] as List<dynamic>? ?? const [])
      .map((e) => (e as num?)?.toInt())
      .whereType<int>()
      .toList();

  if (type == 'weekly') {
    final wd = day.weekday - 1; // 0 = Пн .. 6 = Вс
    return rawDays.contains(wd);
  }
  if (type == 'monthly') {
    final last = DateTime(day.year, day.month + 1, 0).day;
    return rawDays.contains(day.day) ||
        (rawDays.contains(-1) && day.day == last) ||
        (day.day == last && rawDays.any((d) => d > last));
  }
  final every = ((repeat['every'] as num?)?.toInt() ?? 1).clamp(1, 365);
  final diff = day.difference(parseYmd(startIso)).inDays;
  return diff >= 0 && diff % every == 0;
}

class RegularHit {
  final String date;
  final TaskItem task;
  final bool overdue;
  final int daysOverdue;

  const RegularHit({
    required this.date,
    required this.task,
    this.overdue = false,
    this.daysOverdue = 0,
  });
}

List<RegularHit> regularInWindow(List<TaskItem> tasks, String fromIso, int days) {
  final withRule = tasks.where((t) => t.repeat != null && t.date != null && t.date!.isNotEmpty).toList();
  if (withRule.isEmpty) return const [];
  final hits = <RegularHit>[];
  var cursor = parseYmd(fromIso);
  for (int i = 0; i < days; i++) {
    final iso = formatYmd(cursor);
    for (final t in withRule) {
      if (repeatOccursOn(t.repeat!, t.date!, iso)) {
        hits.add(RegularHit(date: iso, task: t));
      }
    }
    cursor = cursor.add(const Duration(days: 1));
  }
  hits.sort((a, b) {
    final c = a.date.compareTo(b.date);
    return c != 0 ? c : a.task.title.toLowerCase().compareTo(b.task.title.toLowerCase());
  });
  return hits;
}

List<RegularHit> nextRegularHits(
  List<TaskItem> tasks,
  String fromIso, {
  int count = 5,
  int horizon = 400,
}) {
  final withRule = tasks.where((t) => t.repeat != null && t.date != null && t.date!.isNotEmpty).toList();
  if (withRule.isEmpty) return const [];
  final hits = <RegularHit>[];
  var cursor = parseYmd(fromIso);
  for (int i = 0; i < horizon && hits.length < count; i++) {
    final iso = formatYmd(cursor);
    final dayHits = <RegularHit>[];
    for (final t in withRule) {
      if (repeatOccursOn(t.repeat!, t.date!, iso)) {
        dayHits.add(RegularHit(date: iso, task: t));
      }
    }
    dayHits.sort((a, b) => a.task.title.toLowerCase().compareTo(b.task.title.toLowerCase()));
    hits.addAll(dayHits);
    cursor = cursor.add(const Duration(days: 1));
  }
  return hits.take(count).toList();
}

List<RegularHit> overdueRegularHits(
  List<TaskItem> tasks,
  String todayIso, {
  List<DeadlineTask> pastDeadlines = const [],
  int limit = 5,
}) {
  final byTask = <int, (TaskItem, String)>{};
  final taskMap = <int, TaskItem>{};

  for (final t in tasks) {
    if (t.repeat == null || t.date == null || t.date!.isEmpty) continue;
    taskMap[t.id] = t;
    if (t.occurrence != null &&
        t.occurrence!.isNotEmpty &&
        t.occurrence!.compareTo(todayIso) < 0 &&
        !t.done) {
      byTask[t.id] = (t, t.occurrence!);
    }
  }

  for (final d in pastDeadlines) {
    if (!d.repeat || d.done || d.date.compareTo(todayIso) >= 0) continue;
    final task = taskMap[d.id];
    if (task == null || task.listId != d.listId || task.date == null) continue;
    if (d.date.compareTo(task.date!) < 0) continue;
    final prev = byTask[task.id];
    if (prev == null || d.date.compareTo(prev.$2) > 0) {
      byTask[task.id] = (task, d.date);
    }
  }

  final out = <RegularHit>[];
  for (final entry in byTask.values) {
    final daysOver = (-daysBetweenYmd(entry.$2, todayIso)).clamp(1, 999);
    out.add(RegularHit(
      date: entry.$2,
      task: entry.$1,
      overdue: true,
      daysOverdue: daysOver,
    ));
  }
  out.sort((a, b) {
    final c = a.date.compareTo(b.date);
    return c != 0 ? c : a.task.title.toLowerCase().compareTo(b.task.title.toLowerCase());
  });
  return out.take(limit).toList();
}

String repeatCompactLabel(Map<String, dynamic> repeat) {
  final type = (repeat['type'] as String?) ?? 'interval';
  final rawDays = (repeat['days'] as List<dynamic>? ?? const [])
      .map((e) => (e as num?)?.toInt())
      .whereType<int>()
      .toSet()
      .toList()
    ..sort();

  if (type == 'interval') {
    final n = ((repeat['every'] as num?)?.toInt() ?? 1).clamp(1, 365);
    return '$nд';
  }
  if (type == 'weekly') {
    if (rawDays.length == 7) return '1д';
    if (rawDays.length == 5 &&
        rawDays[0] == 0 &&
        rawDays[4] == 4) {
      return 'будни';
    }
    if (rawDays.length == 1) {
      final idx = rawDays.first.clamp(0, 6);
      return _kWdCap[idx];
    }
    if (rawDays.length == 2) {
      return '${_kWdCap[rawDays[0].clamp(0, 6)]}, ${_kWdCap[rawDays[1].clamp(0, 6)]}';
    }
    return '1н';
  }
  final nums = rawDays.where((x) => x > 0).toList();
  final hasLast = rawDays.contains(-1);
  if (nums.length == 1 && !hasLast) return '${nums.first}-го';
  if (nums.isEmpty && hasLast) return 'посл.';
  return '1м';
}

String untilCompactLabel(String dateIso, String todayIso, {bool done = false}) {
  final n = daysBetweenYmd(dateIso, todayIso);
  if (n < 0) {
    if (done) return 'готово';
    return '! -${-n}д';
  }
  if (n == 0) {
    return done ? 'готово' : 'сегодня';
  }
  return '+$nд';
}

String untilTooltip(String dateIso, String todayIso, {bool done = false}) {
  final n = daysBetweenYmd(dateIso, todayIso);
  if (n < 0) {
    final over = -n;
    if (done) return 'Выполнено (${dayMonthShort(dateIso)})';
    return 'Просрочено на $over ${_daysWord(over)} — нажмите, чтобы отметить';
  }
  if (n == 0) {
    return done ? 'Выполнено сегодня' : 'Запланировано на сегодня — нажмите, чтобы отметить';
  }
  if (n == 1) return 'Завтра, ${dayMonthShort(dateIso)}';
  return 'Через $n ${_daysWord(n)}, ${dayMonthShort(dateIso)}';
}

String repeatShortText(Map<String, dynamic> repeat) {
  final type = (repeat['type'] as String?) ?? 'interval';
  final rawDays = (repeat['days'] as List<dynamic>? ?? const [])
      .map((e) => (e as num?)?.toInt())
      .whereType<int>()
      .toSet()
      .toList()
    ..sort();

  if (type == 'weekly') {
    if (rawDays.length == 7) return 'каждый день';
    if (rawDays.length == 5 && rawDays[0] == 0 && rawDays[4] == 4) return 'по будням';
    if (rawDays.length == 2 && rawDays[0] == 5 && rawDays[1] == 6) return 'по выходным';
    return rawDays.map((i) => _kWdShort[i.clamp(0, 6)]).join('·');
  }
  if (type == 'monthly') {
    final nums = rawDays.where((x) => x > 0).toList();
    if (nums.isNotEmpty) return '${nums.join(', ')} числа';
    if (rawDays.contains(-1)) return 'в посл. день мес.';
    return 'раз в месяц';
  }
  final every = ((repeat['every'] as num?)?.toInt() ?? 1).clamp(1, 365);
  return every == 1 ? 'каждый день' : 'раз в $every ${_daysWord(every)}';
}
