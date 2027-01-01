import 'dart:math';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/cover_backdrop.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/kiki_modal.dart';

// ---------------------------------------------------------------- Конвертация HTML <-> Редактор

String _unescapeHtml(String s) {
  return s
      .replaceAll('&nbsp;', ' ')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"');
}

String _escapeHtml(String s) {
  return s
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
}

String _stripHtml(String raw) {
  return _unescapeHtml(
    raw
        .replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'</(p|div|li|h[1-6])>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'<[^>]+>'), ''),
  ).replaceAll(RegExp(r'\n{3,}'), '\n\n').trim();
}

String _htmlToEditor(String html) {
  if (html.trim().isEmpty) return '';
  if (!html.contains('<')) return html;

  var s = html;
  s = s.replaceAllMapped(
    RegExp(r'<h[1-6][^>]*>([\s\S]*?)</h[1-6]>', caseSensitive: false),
    (m) => '# ${_inlineHtmlToMd(m.group(1) ?? '')}\n',
  );
  s = s.replaceAllMapped(
    RegExp(r'<li[^>]*data-checked="(true|false)"[^>]*>([\s\S]*?)</li>', caseSensitive: false),
    (m) {
      final mark = m.group(1)?.toLowerCase() == 'true' ? 'x' : ' ';
      return '- [$mark] ${_inlineHtmlToMd(m.group(2) ?? '')}\n';
    },
  );
  s = s.replaceAllMapped(
    RegExp(r'<ol[^>]*>([\s\S]*?)</ol>', caseSensitive: false),
    (m) {
      int idx = 1;
      final inner = m.group(1) ?? '';
      return inner.replaceAllMapped(
        RegExp(r'<li[^>]*>([\s\S]*?)</li>', caseSensitive: false),
        (li) => '${idx++}. ${_inlineHtmlToMd(li.group(1) ?? '')}\n',
      );
    },
  );
  s = s.replaceAllMapped(
    RegExp(r'<li[^>]*>([\s\S]*?)</li>', caseSensitive: false),
    (m) => '- ${_inlineHtmlToMd(m.group(1) ?? '')}\n',
  );
  s = s.replaceAll(RegExp(r'</?(ul|ol)[^>]*>', caseSensitive: false), '');
  s = s.replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n');
  s = s.replaceAllMapped(
    RegExp(r'<(p|div)[^>]*>([\s\S]*?)</\1>', caseSensitive: false),
    (m) => '${_inlineHtmlToMd(m.group(2) ?? '')}\n',
  );
  s = _inlineHtmlToMd(s);
  return s.replaceAll(RegExp(r'\n{3,}'), '\n\n').trim();
}

String _inlineHtmlToMd(String raw) {
  var s = raw;
  s = s.replaceAllMapped(
    RegExp(r'<(strong|b)[^>]*>([\s\S]*?)</\1>', caseSensitive: false),
    (m) => '**${m.group(2) ?? ''}**',
  );
  s = s.replaceAllMapped(
    RegExp(r'<(em|i)[^>]*>([\s\S]*?)</\1>', caseSensitive: false),
    (m) => '*${m.group(2) ?? ''}*',
  );
  s = s.replaceAllMapped(
    RegExp(r'<(s|del|strike)[^>]*>([\s\S]*?)</\1>', caseSensitive: false),
    (m) => '~~${m.group(2) ?? ''}~~',
  );
  s = s.replaceAll(RegExp(r'<[^>]+>'), '');
  return _unescapeHtml(s).trim();
}

String _inlineMdToHtml(String line) {
  var s = _escapeHtml(line);
  s = s.replaceAllMapped(RegExp(r'\*\*(.+?)\*\*'), (m) => '<strong>${m.group(1)}</strong>');
  s = s.replaceAllMapped(RegExp(r'~~(.+?)~~'), (m) => '<s>${m.group(1)}</s>');
  s = s.replaceAllMapped(RegExp(r'(?<!\*)\*([^*]+?)\*(?!\*)'), (m) => '<em>${m.group(1)}</em>');
  return s;
}

String _editorToHtml(String text) {
  final lines = text.split('\n');
  final out = StringBuffer();
  String? openList;

  void closeList() {
    if (openList == 'todo' || openList == 'ul') {
      out.write('</ul>');
    } else if (openList == 'ol') {
      out.write('</ol>');
    }
    openList = null;
  }

  for (final rawLine in lines) {
    final line = rawLine.trimRight();
    final todoMatch = RegExp(r'^-\s*\[([ xX])\]\s*(.*)$').firstMatch(line);
    final ulMatch = RegExp(r'^-\s+(.*)$').firstMatch(line);
    final olMatch = RegExp(r'^\d+\.\s+(.*)$').firstMatch(line);
    final hMatch = RegExp(r'^#\s+(.*)$').firstMatch(line);

    if (todoMatch != null) {
      if (openList != 'todo') {
        closeList();
        out.write('<ul class="todo">');
        openList = 'todo';
      }
      final checked = todoMatch.group(1)!.toLowerCase() == 'x';
      out.write('<li data-checked="${checked ? 'true' : 'false'}">${_inlineMdToHtml(todoMatch.group(2) ?? '')}</li>');
    } else if (ulMatch != null) {
      if (openList != 'ul') {
        closeList();
        out.write('<ul>');
        openList = 'ul';
      }
      out.write('<li>${_inlineMdToHtml(ulMatch.group(1) ?? '')}</li>');
    } else if (olMatch != null) {
      if (openList != 'ol') {
        closeList();
        out.write('<ol>');
        openList = 'ol';
      }
      out.write('<li>${_inlineMdToHtml(olMatch.group(1) ?? '')}</li>');
    } else if (hMatch != null) {
      closeList();
      out.write('<h3>${_inlineMdToHtml(hMatch.group(1) ?? '')}</h3>');
    } else if (line.trim().isEmpty) {
      closeList();
    } else {
      closeList();
      out.write('<p>${_inlineMdToHtml(line)}</p>');
    }
  }
  closeList();
  return out.toString();
}

// ---------------------------------------------------------------- Парсер просмотра

enum _ViewBlockKind { text, heading, todo, bullet, ordered }

class _ViewBlock {
  final _ViewBlockKind kind;
  final String text;
  final bool checked;
  final int todoIndex;
  final int orderNum;

  const _ViewBlock({
    required this.kind,
    required this.text,
    this.checked = false,
    this.todoIndex = -1,
    this.orderNum = 0,
  });
}

List<_ViewBlock> _parseViewBlocks(String html) {
  final md = _htmlToEditor(html);
  if (md.isEmpty) return const [];
  final blocks = <_ViewBlock>[];
  int todoIdx = 0;
  int olCounter = 0;

  for (final rawLine in md.split('\n')) {
    final line = rawLine.trimRight();
    if (line.trim().isEmpty) {
      olCounter = 0;
      continue;
    }
    final todoMatch = RegExp(r'^-\s*\[([ xX])\]\s*(.*)$').firstMatch(line);
    final ulMatch = RegExp(r'^-\s+(.*)$').firstMatch(line);
    final olMatch = RegExp(r'^\d+\.\s+(.*)$').firstMatch(line);
    final hMatch = RegExp(r'^#\s+(.*)$').firstMatch(line);

    if (todoMatch != null) {
      olCounter = 0;
      blocks.add(_ViewBlock(
        kind: _ViewBlockKind.todo,
        text: todoMatch.group(2) ?? '',
        checked: todoMatch.group(1)!.toLowerCase() == 'x',
        todoIndex: todoIdx++,
      ));
    } else if (ulMatch != null) {
      olCounter = 0;
      blocks.add(_ViewBlock(kind: _ViewBlockKind.bullet, text: ulMatch.group(1) ?? ''));
    } else if (olMatch != null) {
      olCounter++;
      blocks.add(_ViewBlock(kind: _ViewBlockKind.ordered, text: olMatch.group(1) ?? '', orderNum: olCounter));
    } else if (hMatch != null) {
      olCounter = 0;
      blocks.add(_ViewBlock(kind: _ViewBlockKind.heading, text: hMatch.group(1) ?? ''));
    } else {
      olCounter = 0;
      blocks.add(_ViewBlock(kind: _ViewBlockKind.text, text: line));
    }
  }
  return blocks;
}

String _toggleTodoInHtml(String body, int targetIndex) {
  final todoRegex = RegExp(
    r'(<li[^>]*data-checked=")(true|false)("[^>]*>)',
    caseSensitive: false,
  );
  int i = 0;
  return body.replaceAllMapped(todoRegex, (m) {
    final cur = i++;
    if (cur != targetIndex) return m.group(0)!;
    final next = m.group(2)?.toLowerCase() == 'true' ? 'false' : 'true';
    return '${m.group(1)}$next${m.group(3)}';
  });
}

Widget _richInlineText(String text, TextStyle base) {
  final spans = <TextSpan>[];
  final re = RegExp(r'(\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)');
  int last = 0;
  for (final m in re.allMatches(text)) {
    if (m.start > last) {
      spans.add(TextSpan(text: text.substring(last, m.start)));
    }
    final tok = m.group(0)!;
    if (tok.startsWith('**')) {
      spans.add(TextSpan(
        text: tok.substring(2, tok.length - 2),
        style: base.copyWith(fontWeight: FontWeight.w700),
      ));
    } else if (tok.startsWith('~~')) {
      spans.add(TextSpan(
        text: tok.substring(2, tok.length - 2),
        style: base.copyWith(decoration: TextDecoration.lineThrough),
      ));
    } else if (tok.startsWith('*')) {
      spans.add(TextSpan(
        text: tok.substring(1, tok.length - 1),
        style: base.copyWith(fontStyle: FontStyle.italic),
      ));
    }
    last = m.end;
  }
  if (last < text.length) {
    spans.add(TextSpan(text: text.substring(last)));
  }
  return RichText(text: TextSpan(style: base, children: spans));
}

String _fmtNoteDate(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return '';
  const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  return '${d.day} ${months[d.month - 1]}';
}

// ---------------------------------------------------------------- Экран Заметок

class NotesScreen extends StatefulWidget {
  final AppState appState;

  const NotesScreen({super.key, required this.appState});

  @override
  State<NotesScreen> createState() => _NotesScreenState();
}

class _NotesScreenState extends State<NotesScreen> {
  String _view = 'active';
  String? _selectedTag;
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  String? _error;
  List<NoteItem> _notes = const [];
  Map<String, int> _counts = const {'active': 0, 'archived': 0, 'trash': 0};

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.appState.api.getNotesPage(view: _view);
      if (!mounted) return;
      setState(() {
        _notes = res.notes;
        _counts = res.counts;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  void _switchView(String next) {
    if (_view == next) return;
    setState(() {
      _view = next;
      _selectedTag = null;
    });
    _load();
  }

  List<String> get _allTags {
    final s = <String>{};
    for (final n in _notes) {
      s.addAll(n.tags);
    }
    return s.toList()..sort();
  }

  List<NoteItem> get _filtered {
    final q = _searchCtrl.text.trim().toLowerCase();
    return _notes.where((n) {
      if (_selectedTag != null && !n.tags.contains(_selectedTag)) return false;
      if (q.isNotEmpty) {
        final inTitle = n.title.toLowerCase().contains(q);
        final inBody = _stripHtml(n.body).toLowerCase().contains(q);
        final inTags = n.tags.any((t) => t.toLowerCase().contains(q));
        if (!inTitle && !inBody && !inTags) return false;
      }
      return true;
    }).toList();
  }

  Future<void> _openCreateNote() async {
    final saved = await showKikiModal<NoteItem>(
      context,
      maxWidth: 760,
      builder: (_) => _NoteEditorSheet(appState: widget.appState),
    );
    if (saved != null) {
      await _load();
      widget.appState.notifyDataChanged();
    }
  }

  Future<void> _openNoteViewer(NoteItem note) async {
    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 640,
      builder: (_) => _NoteViewerSheet(appState: widget.appState, note: note),
    );
    if (changed == true) {
      await _load();
      widget.appState.notifyDataChanged();
    }
  }

  Future<void> _emptyTrash() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Очистить корзину?', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        content: const Text('Все заметки в корзине будут удалены навсегда.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          FilledButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Очистить')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.appState.api.emptyNotesTrash();
      await _load();
      widget.appState.notifyDataChanged();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;
    final items = _filtered;
    final tags = _allTags;
    final peach = spaceAccentByName('peach', ext.isDark);

    return RefreshIndicator(
      color: accent,
      onRefresh: _load,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 840;
          final pad = isWide ? 24.0 : 16.0;
          final cols = constraints.maxWidth >= 1320
              ? 4
              : (constraints.maxWidth >= 920
                  ? 3
                  : (constraints.maxWidth >= 560 ? 2 : 1));

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              Text(
                'Заметки',
                style: KikiTheme.displayStyle(fontSize: isWide ? 30 : 25, color: ext.ink),
              ),
              const SizedBox(height: 16),
              // Вкладки Заметки / Архив / Корзина
              Wrap(
                spacing: 10,
                runSpacing: 10,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  KikiSegControl<String>(
                    value: _view,
                    onChanged: _switchView,
                    options: [
                      KikiSegOption(
                        value: 'active',
                        label: 'Заметки',
                        count: (_counts['active'] ?? 0) > 0 ? _counts['active'] : null,
                      ),
                      KikiSegOption(
                        value: 'archived',
                        label: 'Архив',
                        count: (_counts['archived'] ?? 0) > 0 ? _counts['archived'] : null,
                      ),
                      KikiSegOption(
                        value: 'trash',
                        label: 'Корзина',
                        count: (_counts['trash'] ?? 0) > 0 ? _counts['trash'] : null,
                      ),
                    ],
                  ),
                ],
              ),
              if (_view == 'trash' && _notes.isNotEmpty) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: peach.withValues(alpha: ext.isDark ? 0.11 : 0.18),
                    border: Border.all(color: peach.withValues(alpha: 0.30)),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.delete_sweep_outlined, size: 19, color: peach),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Заметки в корзине хранятся 30 дней, затем удаляются автоматически.',
                          style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink),
                        ),
                      ),
                      const SizedBox(width: 8),
                      KikiMatteButton(
                        height: 34,
                        accentColor: ext.danger,
                        label: 'Очистить',
                        onPressed: _emptyTrash,
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 14),
              // Поиск + компактная кнопка `+` (`.notebar` + `.note-add-btn`)
              Row(
                children: [
                  Expanded(
                    child: SizedBox(
                      height: 44,
                      child: TextField(
                        controller: _searchCtrl,
                        onChanged: (_) => setState(() {}),
                        style: KikiTheme.monoStyle(fontSize: 14, color: ext.ink),
                        decoration: InputDecoration(
                          hintText: 'Поиск по заметкам и тегам…',
                          prefixIcon: Icon(Icons.search_rounded, size: 19, color: ext.ink2),
                          fillColor: ext.surface,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        ),
                      ),
                    ),
                  ),
                  if (_view == 'active') ...[
                    const SizedBox(width: 10),
                    KikiMatteButton(
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      tooltip: 'Новая заметка',
                      onPressed: _openCreateNote,
                      icon: const Icon(Icons.add_rounded, size: 21),
                    ),
                  ],
                ],
              ),
              if (tags.isNotEmpty) ...[
                const SizedBox(height: 12),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _tagPill(ext, accent, tag: null, label: 'Все'),
                      for (final t in tags) _tagPill(ext, accent, tag: t, label: '#$t'),
                    ],
                  ),
                ),
              ],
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
                      FilledButton(onPressed: _load, child: const Text('Повторить')),
                    ],
                  ),
                )
              else if (items.isEmpty)
                DotCard(
                  flatSurface: true,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      _view == 'trash'
                          ? 'Корзина пуста.'
                          : _view == 'archived'
                              ? 'В архиве пока пусто.'
                              : 'Заметок пока нет. Нажмите +, чтобы создать первую.',
                      textAlign: TextAlign.center,
                      style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                    ),
                  ),
                )
              else
                _buildMasonryNotes(ext, items, cols),
              const SizedBox(height: 24),
            ],
          );
        },
      ),
    );
  }

  Widget _buildMasonryNotes(KikiThemeExt ext, List<NoteItem> items, int cols) {
    final buckets = List.generate(cols, (_) => <NoteItem>[]);
    final heights = List<double>.filled(cols, 0);

    for (final n in items) {
      int bestCol = 0;
      for (int c = 1; c < cols; c++) {
        if (heights[c] < heights[bestCol]) bestCol = c;
      }
      buckets[bestCol].add(n);
      final snippetLen = _stripHtml(n.body).length;
      final estLines = (snippetLen / 34.0).clamp(0.0, 9.0);
      heights[bestCol] += 92.0 + estLines * 18.0 + (n.tags.isNotEmpty ? 28.0 : 0.0);
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: List.generate(cols, (c) {
        return Expanded(
          child: Padding(
            padding: EdgeInsets.only(right: c == cols - 1 ? 0 : 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: buckets[c].map((n) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: _buildNoteCard(ext, n),
                );
              }).toList(),
            ),
          ),
        );
      }),
    );
  }

  Widget _buildNoteCard(KikiThemeExt ext, NoteItem n) {
    final col = spaceAccentByName(n.color, ext.isDark);
    final snippet = _stripHtml(n.body);
    final preset = n.coverPreset.isNotEmpty
        ? n.coverPreset
        : kNoteCoverKeys[n.id % kNoteCoverKeys.length];

    return DotCard(
      accentColor: col,
      coverPreset: preset,
      borderRadius: 15,
      padding: const EdgeInsets.fromLTRB(18, 16, 18, 12),
      onTap: () => _openNoteViewer(n),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (n.title.isNotEmpty) ...[
            Text(
              n.title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: KikiTheme.tekturStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w600,
                color: ext.ink,
              ),
            ),
            if (snippet.isNotEmpty) const SizedBox(height: 6),
          ],
          if (snippet.isNotEmpty)
            Text(
              snippet,
              maxLines: 9,
              overflow: TextOverflow.ellipsis,
              style: KikiTheme.monoStyle(
                fontSize: 12.5,
                color: ext.ink2,
                height: 1.46,
              ),
            )
          else if (n.title.isEmpty)
            Text(
              'Без названия',
              style: KikiTheme.tekturStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w600,
                color: ext.ink2,
              ),
            ),
          if (n.tags.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 5,
              runSpacing: 4,
              children: n.tags.take(4).map((t) {
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(8),
                    color: ext.isDark
                        ? const Color(0xC712131D)
                        : const Color(0xCBE8E6F0),
                    border: Border.all(
                      color: col.withValues(alpha: ext.isDark ? 0.28 : 0.24),
                    ),
                  ),
                  child: Text(
                    '#$t',
                    style: KikiTheme.monoStyle(fontSize: 10.5, color: ext.ink2),
                  ),
                );
              }).toList(),
            ),
          ],
          const SizedBox(height: 12),
          // Футер `.pfoot` с разделителем и датой
          Container(
            padding: const EdgeInsets.only(top: 8),
            decoration: BoxDecoration(
              border: Border(
                top: BorderSide(
                  color: ext.isDark
                      ? Colors.white.withValues(alpha: 0.09)
                      : const Color(0x24201C34),
                ),
              ),
            ),
            child: Row(
              children: [
                Text(
                  _fmtNoteDate(n.updatedAt),
                  style: KikiTheme.monoStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: ext.ink2,
                  ),
                ),
                const Spacer(),
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: col,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _tagPill(KikiThemeExt ext, Color accent, {required String? tag, required String label}) {
    final sel = _selectedTag == tag;
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: InkWell(
        borderRadius: BorderRadius.circular(11),
        onTap: () => setState(() => _selectedTag = tag),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5.5),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(11),
            color: sel
                ? Color.lerp(ext.surface, accent, 0.22)
                : ext.surface,
            border: Border.all(
              color: sel ? accent.withValues(alpha: 0.55) : ext.line,
            ),
          ),
          child: Text(
            label,
            style: KikiTheme.monoStyle(
              fontSize: 12,
              fontWeight: sel ? FontWeight.w600 : FontWeight.w400,
              color: sel ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Центрированное окно просмотра заметки

class _NoteViewerSheet extends StatefulWidget {
  final AppState appState;
  final NoteItem note;

  const _NoteViewerSheet({required this.appState, required this.note});

  @override
  State<_NoteViewerSheet> createState() => _NoteViewerSheetState();
}

class _NoteViewerSheetState extends State<_NoteViewerSheet> {
  late NoteItem _note;
  bool _busy = false;
  bool _changed = false;

  @override
  void initState() {
    super.initState();
    _note = widget.note;
  }

  Future<void> _toggleTodo(int todoIndex) async {
    if (_busy || !_note.canEdit || _note.trashedAt != null) return;
    final nextBody = _toggleTodoInHtml(_note.body, todoIndex);
    setState(() {
      _note = _note.copyWith(body: nextBody);
      _changed = true;
    });
    try {
      final updated = await widget.appState.api.patchNote(_note.id, body: nextBody);
      if (mounted) setState(() => _note = updated);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  static const _shareChannel = MethodChannel('kiki/share');

  String _noteAsText() {
    final parts = <String>[];
    if (_note.title.trim().isNotEmpty) parts.add(_note.title.trim());
    final body = _htmlToEditor(_note.body).trim();
    if (body.isNotEmpty) parts.add(body);
    if (_note.tags.isNotEmpty) parts.add(_note.tags.map((t) => '#$t').join(' '));
    return parts.join('\n\n');
  }

  Future<void> _shareSystem(String text, {String subject = 'Заметка KIKI'}) async {
    try {
      await _shareChannel.invokeMethod<bool>('shareText', {'text': text, 'subject': subject});
    } catch (_) {
      await Clipboard.setData(ClipboardData(text: text));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Скопировано в буфер обмена')),
        );
      }
    }
  }

  Future<void> _openShareDialog() async {
    await showKikiModal<void>(
      context,
      maxWidth: 480,
      builder: (ctx) {
        bool localBusy = false;
        return StatefulBuilder(
          builder: (ctx, setDlg) {
            final ext = KikiThemeExt.of(ctx);
            final token = _note.shareToken;
            final publicUrl = (token != null && token.isNotEmpty)
                ? (widget.appState.api.resolveUrl('/n/$token') ?? 'https://kiki.orwell-1.ru/n/$token')
                : null;

            Future<void> togglePublic({bool regenerate = false, bool disable = false}) async {
              setDlg(() => localBusy = true);
              try {
                final updated = disable
                    ? await widget.appState.api.unshareNote(_note.id)
                    : await widget.appState.api.shareNote(_note.id, regenerate: regenerate);
                if (mounted) {
                  setState(() {
                    _note = updated;
                    _changed = true;
                  });
                }
                setDlg(() => localBusy = false);
              } catch (e) {
                setDlg(() => localBusy = false);
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.toString())));
                }
              }
            }

            return Padding(
              padding: const EdgeInsets.all(14),
              child: DotCard(
                flatSurface: true,
                borderRadius: 18,
                padding: const EdgeInsets.all(20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Поделиться заметкой',
                            style: KikiTheme.tekturStyle(fontSize: 17, fontWeight: FontWeight.w600, color: ext.ink),
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: Icon(Icons.close_rounded, size: 20, color: ext.ink2),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    if (_note.isOwner && _note.trashedAt == null) ...[
                      Text(
                        'Публичная ссылка (открывается в браузере без входа)',
                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                      ),
                      const SizedBox(height: 8),
                      if (publicUrl != null) ...[
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(10),
                            color: ext.surface2,
                            border: Border.all(color: ext.line),
                          ),
                          child: SelectableText(
                            publicUrl,
                            style: KikiTheme.monoStyle(fontSize: 12, color: ext.o1),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            KikiMatteButton(
                              height: 34,
                              icon: const Icon(Icons.copy_rounded, size: 15),
                              label: 'Копировать',
                              onPressed: localBusy
                                  ? null
                                  : () async {
                                      await Clipboard.setData(ClipboardData(text: publicUrl));
                                      if (ctx.mounted) {
                                        ScaffoldMessenger.of(ctx).showSnackBar(
                                          const SnackBar(content: Text('Ссылка скопирована')),
                                        );
                                      }
                                    },
                            ),
                            KikiMatteButton(
                              height: 34,
                              ghost: true,
                              icon: const Icon(Icons.share_outlined, size: 15),
                              label: 'Отправить',
                              onPressed: localBusy
                                  ? null
                                  : () => _shareSystem(
                                        publicUrl,
                                        subject: _note.title.isEmpty ? 'Заметка KIKI' : _note.title,
                                      ),
                            ),
                            KikiMatteButton(
                              height: 34,
                              ghost: true,
                              label: 'Обновить',
                              onPressed: localBusy ? null : () => togglePublic(regenerate: true),
                            ),
                            KikiMatteButton(
                              height: 34,
                              ghost: true,
                              accentColor: ext.danger,
                              label: 'Отключить',
                              onPressed: localBusy ? null : () => togglePublic(disable: true),
                            ),
                          ],
                        ),
                      ] else
                        KikiMatteButton(
                          height: 38,
                          icon: const Icon(Icons.link_rounded, size: 16),
                          label: localBusy ? 'Создаю…' : 'Включить публичную ссылку',
                          onPressed: localBusy ? null : () => togglePublic(),
                        ),
                      const SizedBox(height: 16),
                      Divider(height: 1, color: ext.line),
                      const SizedBox(height: 14),
                    ],
                    Text(
                      'Отправить текстом / Markdown',
                      style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        KikiMatteButton(
                          height: 36,
                          icon: const Icon(Icons.send_rounded, size: 15),
                          label: 'Поделиться текстом',
                          onPressed: () => _shareSystem(
                            _noteAsText(),
                            subject: _note.title.isEmpty ? 'Заметка KIKI' : _note.title,
                          ),
                        ),
                        KikiMatteButton(
                          height: 36,
                          ghost: true,
                          icon: const Icon(Icons.copy_all_rounded, size: 15),
                          label: 'Копировать текст',
                          onPressed: () async {
                            await Clipboard.setData(ClipboardData(text: _noteAsText()));
                            if (ctx.mounted) {
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                const SnackBar(content: Text('Текст заметки скопирован')),
                              );
                            }
                          },
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _edit() async {
    final saved = await showKikiModal<NoteItem>(
      context,
      maxWidth: 760,
      builder: (_) => _NoteEditorSheet(appState: widget.appState, note: _note),
    );
    if (saved != null && mounted) {
      setState(() {
        _note = saved;
        _changed = true;
      });
    }
  }

  Future<void> _toggleArchive() async {
    setState(() => _busy = true);
    try {
      await widget.appState.api.archiveNote(_note.id, archived: !_note.archived);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _restore() async {
    setState(() => _busy = true);
    try {
      await widget.appState.api.restoreNote(_note.id);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _delete() async {
    setState(() => _busy = true);
    try {
      await widget.appState.api.deleteNote(_note.id);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final col = spaceAccentByName(_note.color, ext.isDark);
    final inTrash = _note.trashedAt != null;
    final blocks = _parseViewBlocks(_note.body);
    final preset = _note.coverPreset.isNotEmpty
        ? _note.coverPreset
        : kNoteCoverKeys[_note.id % kNoteCoverKeys.length];

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.86),
          child: DotCard(
            accentColor: col,
            coverPreset: preset,
            borderRadius: 18,
            padding: const EdgeInsets.fromLTRB(24, 22, 22, 18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Шапка и строгие иконки действий без рамок (`.note-view-head` + `.note-ico-btn`)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        _note.title.isEmpty ? 'Без названия' : _note.title,
                        style: KikiTheme.tekturStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w600,
                          color: ext.ink,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (inTrash)
                          _noteIcoBtn(ext, Icons.restore_from_trash_rounded, 'Восстановить', _busy ? null : _restore, color: col)
                        else ...[
                          if (_note.canEdit)
                            _noteIcoBtn(ext, Icons.edit_outlined, 'Редактировать', _busy ? null : _edit),
                          _noteIcoBtn(ext, Icons.share_outlined, 'Поделиться', _busy ? null : _openShareDialog),
                          _noteIcoBtn(
                            ext,
                            _note.archived ? Icons.unarchive_outlined : Icons.archive_outlined,
                            _note.archived ? 'Из архива' : 'В архив',
                            _busy ? null : _toggleArchive,
                          ),
                        ],
                        if (_note.isOwner)
                          _noteIcoBtn(
                            ext,
                            Icons.delete_outline_rounded,
                            inTrash ? 'Удалить навсегда' : 'В корзину',
                            _busy ? null : _delete,
                            color: ext.danger,
                          ),
                        _noteIcoBtn(ext, Icons.close_rounded, 'Закрыть', () => Navigator.of(context).pop(_changed)),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: SingleChildScrollView(
                    child: blocks.isEmpty
                        ? Text('Заметка пуста.', style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink2))
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: blocks.map((b) {
                              switch (b.kind) {
                                case _ViewBlockKind.heading:
                                  return Padding(
                                    padding: const EdgeInsets.only(top: 6, bottom: 6),
                                    child: Text(
                                      b.text,
                                      style: KikiTheme.tekturStyle(
                                        fontSize: 16.5,
                                        fontWeight: FontWeight.w600,
                                        color: ext.ink,
                                      ),
                                    ),
                                  );
                                case _ViewBlockKind.todo:
                                  return InkWell(
                                    borderRadius: BorderRadius.circular(8),
                                    onTap: () => _toggleTodo(b.todoIndex),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 5),
                                      child: Row(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Container(
                                            width: 19,
                                            height: 19,
                                            margin: const EdgeInsets.only(top: 2),
                                            decoration: BoxDecoration(
                                              borderRadius: BorderRadius.circular(6),
                                              color: b.checked ? col : Colors.transparent,
                                              border: Border.all(color: col, width: 1.6),
                                            ),
                                            child: b.checked
                                                ? Icon(
                                                    Icons.check_rounded,
                                                    size: 13,
                                                    color: ext.isDark ? const Color(0xFF141122) : Colors.white,
                                                  )
                                                : null,
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: _richInlineText(
                                              b.text,
                                              KikiTheme.monoStyle(
                                                fontSize: 13.5,
                                                color: b.checked ? ext.ink2 : ext.ink,
                                                decoration: b.checked ? TextDecoration.lineThrough : null,
                                                height: 1.5,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                case _ViewBlockKind.bullet:
                                  return Padding(
                                    padding: const EdgeInsets.symmetric(vertical: 3),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('•  ', style: KikiTheme.monoStyle(fontSize: 14, color: col)),
                                        Expanded(
                                          child: _richInlineText(
                                            b.text,
                                            KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink, height: 1.5),
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                case _ViewBlockKind.ordered:
                                  return Padding(
                                    padding: const EdgeInsets.symmetric(vertical: 3),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('${b.orderNum}. ', style: KikiTheme.monoStyle(fontSize: 13, color: col)),
                                        Expanded(
                                          child: _richInlineText(
                                            b.text,
                                            KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink, height: 1.5),
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                case _ViewBlockKind.text:
                                  return Padding(
                                    padding: const EdgeInsets.only(bottom: 8),
                                    child: _richInlineText(
                                      b.text,
                                      KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink, height: 1.55),
                                    ),
                                  );
                              }
                            }).toList(),
                          ),
                  ),
                ),
                if (_note.tags.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 6,
                    runSpacing: 5,
                    children: _note.tags.map((t) {
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(9),
                          color: ext.isDark
                              ? const Color(0xCC12131D)
                              : const Color(0xD6E8E6F0),
                          border: Border.all(
                            color: col.withValues(alpha: ext.isDark ? 0.30 : 0.28),
                          ),
                        ),
                        child: Text('#$t', style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2)),
                      );
                    }).toList(),
                  ),
                ],
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.only(top: 10),
                  decoration: BoxDecoration(
                    border: Border(top: BorderSide(color: ext.line)),
                  ),
                  child: Row(
                    children: [
                      Text(
                        _fmtNoteDate(_note.updatedAt),
                        style: KikiTheme.displayStyle(fontSize: 12.5, color: ext.ink2),
                      ),
                      const Spacer(),
                      if (!inTrash && _note.canEdit)
                        KikiMatteButton(
                          height: 34,
                          accentColor: col,
                          icon: const Icon(Icons.edit_outlined, size: 15),
                          label: 'Редактировать',
                          onPressed: _busy ? null : _edit,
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
  }

  Widget _noteIcoBtn(
    KikiThemeExt ext,
    IconData icon,
    String tooltip,
    VoidCallback? onTap, {
    Color? color,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(9),
        onTap: onTap,
        child: SizedBox(
          width: 32,
          height: 32,
          child: Icon(icon, size: 18, color: color ?? ext.ink.withValues(alpha: 0.74)),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Центрированное окно редактирования заметки

class _NoteEditorSheet extends StatefulWidget {
  final AppState appState;
  final NoteItem? note;

  const _NoteEditorSheet({required this.appState, this.note});

  @override
  State<_NoteEditorSheet> createState() => _NoteEditorSheetState();
}

class _NoteEditorSheetState extends State<_NoteEditorSheet> {
  late final TextEditingController _titleCtrl;
  late final TextEditingController _bodyCtrl;
  late final TextEditingController _tagsCtrl;
  late String _color;
  late String _coverPreset;
  bool _showLook = false;
  bool _saving = false;
  String? _error;
  String _prevText = '';

  bool get _isEdit => widget.note != null;

  @override
  void initState() {
    super.initState();
    final rnd = Random();
    final n = widget.note;
    _titleCtrl = TextEditingController(text: n?.title ?? '');
    final initialBody = n != null ? _htmlToEditor(n.body) : '';
    _bodyCtrl = TextEditingController(text: initialBody);
    _prevText = initialBody;
    _bodyCtrl.addListener(_onBodyChanged);
    _tagsCtrl = TextEditingController(text: n?.tags.join(', ') ?? '');
    _color = n?.color ?? kSpaceColors[rnd.nextInt(kSpaceColors.length)].keyName;
    _coverPreset = n != null ? n.coverPreset : kNoteCoverKeys[rnd.nextInt(kNoteCoverKeys.length)];
  }

  @override
  void dispose() {
    _bodyCtrl.removeListener(_onBodyChanged);
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    _tagsCtrl.dispose();
    super.dispose();
  }

  void _onBodyChanged() {
    final text = _bodyCtrl.text;
    final sel = _bodyCtrl.selection;
    if (text.length == _prevText.length + 1 &&
        sel.isCollapsed &&
        sel.baseOffset > 0 &&
        text[sel.baseOffset - 1] == '\n') {
      final before = text.substring(0, sel.baseOffset - 1);
      final lastNl = before.lastIndexOf('\n');
      final prevLine = before.substring(lastNl + 1);
      String? nextPrefix;

      final emptyTodo = RegExp(r'^-\s*\[[ xX]\]\s*$').hasMatch(prevLine);
      final emptyUl = RegExp(r'^-\s+$').hasMatch(prevLine);
      final emptyOl = RegExp(r'^\d+\.\s+$').hasMatch(prevLine);

      if (emptyTodo || emptyUl || emptyOl) {
        final cutStart = lastNl + 1;
        final replaced = text.substring(0, cutStart) + text.substring(sel.baseOffset);
        _prevText = replaced;
        _bodyCtrl.value = TextEditingValue(
          text: replaced,
          selection: TextSelection.collapsed(offset: cutStart),
        );
        return;
      }

      if (RegExp(r'^-\s*\[[ xX]\]\s+.+').hasMatch(prevLine)) {
        nextPrefix = '- [ ] ';
      } else if (RegExp(r'^-\s+.+').hasMatch(prevLine)) {
        nextPrefix = '- ';
      } else {
        final ol = RegExp(r'^(\d+)\.\s+.+').firstMatch(prevLine);
        if (ol != null) {
          final nextNum = (int.tryParse(ol.group(1)!) ?? 1) + 1;
          nextPrefix = '$nextNum. ';
        }
      }

      if (nextPrefix != null) {
        final pos = sel.baseOffset;
        final updated = '${text.substring(0, pos)}$nextPrefix${text.substring(pos)}';
        _prevText = updated;
        _bodyCtrl.value = TextEditingValue(
          text: updated,
          selection: TextSelection.collapsed(offset: pos + nextPrefix.length),
        );
        return;
      }
    }
    _prevText = text;
  }

  void _wrapSelection(String left, String right) {
    final text = _bodyCtrl.text;
    final sel = _bodyCtrl.selection;
    final start = sel.isValid ? sel.start : text.length;
    final end = sel.isValid ? sel.end : text.length;
    final selected = text.substring(start, end);
    final inner = selected.isEmpty ? 'текст' : selected;
    final next = '${text.substring(0, start)}$left$inner$right${text.substring(end)}';
    _prevText = next;
    _bodyCtrl.value = TextEditingValue(
      text: next,
      selection: TextSelection(
        baseOffset: start + left.length,
        extentOffset: start + left.length + inner.length,
      ),
    );
  }

  void _insertLinePrefix(String prefix) {
    final text = _bodyCtrl.text;
    final pos = _bodyCtrl.selection.isValid ? _bodyCtrl.selection.baseOffset : text.length;
    final lineStart = pos == 0 ? 0 : text.lastIndexOf('\n', pos - 1) + 1;
    final next = '${text.substring(0, lineStart)}$prefix${text.substring(lineStart)}';
    _prevText = next;
    _bodyCtrl.value = TextEditingValue(
      text: next,
      selection: TextSelection.collapsed(offset: pos + prefix.length),
    );
  }

  Future<void> _save() async {
    final title = _titleCtrl.text.trim();
    final rawText = _bodyCtrl.text.trim();
    if (title.isEmpty && rawText.isEmpty) {
      setState(() => _error = 'Добавьте заголовок или текст заметки');
      return;
    }
    final htmlBody = _editorToHtml(_bodyCtrl.text);
    final tags = _tagsCtrl.text
        .split(RegExp(r'[,#\s]+'))
        .map((e) => e.trim())
        .where((e) => e.isNotEmpty)
        .toSet()
        .toList();

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final NoteItem saved;
      if (_isEdit) {
        saved = await widget.appState.api.patchNote(
          widget.note!.id,
          title: title,
          body: htmlBody,
          color: _color,
          coverPreset: _coverPreset,
          tags: tags,
        );
      } else {
        saved = await widget.appState.api.createNote(
          title: title,
          body: htmlBody,
          color: _color,
          coverPreset: _coverPreset,
          tags: tags,
        );
      }
      if (!mounted) return;
      Navigator.of(context).pop(saved);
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
    final col = spaceAccentByName(_color, ext.isDark);
    final slotBg = ext.surface2.withValues(alpha: ext.isDark ? 0.80 : 0.86);

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: DotCard(
          accentColor: col,
          coverPreset: _coverPreset,
          borderRadius: 20,
          padding: const EdgeInsets.fromLTRB(22, 20, 22, 18),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Text(
                      _isEdit ? 'Редактировать заметку' : 'Новая заметка',
                      style: KikiTheme.tekturStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w600,
                        color: ext.ink,
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: Icon(Icons.close_rounded, color: ext.ink2, size: 20),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                // Полупрозрачный матовый слот заголовка
                TextField(
                  controller: _titleCtrl,
                  autofocus: !_isEdit,
                  style: KikiTheme.monoStyle(fontSize: 14.5, color: ext.ink),
                  decoration: InputDecoration(
                    labelText: 'Заголовок',
                    fillColor: slotBg,
                  ),
                ),
                const SizedBox(height: 12),
                // Объединённый бортовой редактор: панель форматирования + текст
                Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: slotBg,
                    border: Border.all(color: ext.line),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                        decoration: BoxDecoration(
                          border: Border(bottom: BorderSide(color: ext.line)),
                        ),
                        child: SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: [
                              _fmtBtn(ext, 'Ж', 'Жирный', () => _wrapSelection('**', '**'), bold: true),
                              _fmtBtn(ext, 'К', 'Курсив', () => _wrapSelection('*', '*'), italic: true),
                              _fmtBtn(ext, 'З', 'Зачёркнутый', () => _wrapSelection('~~', '~~'), strike: true),
                              _fmtBtn(ext, 'H', 'Заголовок', () => _insertLinePrefix('# ')),
                              Container(
                                width: 1,
                                height: 18,
                                margin: const EdgeInsets.symmetric(horizontal: 6),
                                color: ext.line,
                              ),
                              _fmtIconBtn(ext, Icons.check_box_outlined, 'Чек-лист', () => _insertLinePrefix('- [ ] ')),
                              _fmtIconBtn(ext, Icons.format_list_bulleted_rounded, 'Список', () => _insertLinePrefix('- ')),
                              _fmtIconBtn(ext, Icons.format_list_numbered_rounded, 'Нумерованный список', () => _insertLinePrefix('1. ')),
                            ],
                          ),
                        ),
                      ),
                      TextField(
                        controller: _bodyCtrl,
                        minLines: 6,
                        maxLines: 12,
                        style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink, height: 1.5),
                        decoration: const InputDecoration(
                          hintText: 'Текст заметки или список...',
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          contentPadding: EdgeInsets.all(14),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _tagsCtrl,
                  style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink),
                  decoration: InputDecoration(
                    labelText: 'Теги (через запятую)',
                    fillColor: slotBg,
                  ),
                ),
                const SizedBox(height: 12),
                // Свёрнутый блок оформления `.note-appear-fold`
                Container(
                  decoration: BoxDecoration(
                    border: Border(top: BorderSide(color: ext.line)),
                  ),
                  padding: const EdgeInsets.only(top: 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      InkWell(
                        borderRadius: BorderRadius.circular(10),
                        onTap: () => setState(() => _showLook = !_showLook),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          child: Row(
                            children: [
                              Icon(
                                _showLook ? Icons.expand_less_rounded : Icons.expand_more_rounded,
                                size: 18,
                                color: ext.ink2,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Оформление (цвет и обложка)',
                                style: KikiTheme.monoStyle(fontSize: 12.5, color: ext.ink2),
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (_showLook) ...[
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: kSpaceColors.map((spec) {
                            final c = spaceAccentByName(spec.keyName, ext.isDark);
                            final sel = _color == spec.keyName;
                            return InkWell(
                              borderRadius: BorderRadius.circular(999),
                              onTap: () => setState(() => _color = spec.keyName),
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
                        const SizedBox(height: 10),
                        SizedBox(
                          height: 58,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: [
                              for (final k in ['', ...kNoteCoverKeys])
                                Padding(
                                  padding: const EdgeInsets.only(right: 8),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(11),
                                    onTap: () => setState(() => _coverPreset = k),
                                    child: Container(
                                      width: 82,
                                      height: 54,
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(11),
                                        color: ext.surface,
                                        border: Border.all(
                                          color: _coverPreset == k ? col : ext.line,
                                          width: _coverPreset == k ? 2 : 1,
                                        ),
                                      ),
                                      child: ClipRRect(
                                        borderRadius: BorderRadius.circular(9),
                                        child: Stack(
                                          fit: StackFit.expand,
                                          children: [
                                            if (k.isNotEmpty)
                                              CoverBackdrop(
                                                preset: k,
                                                accent: col,
                                                isDark: ext.isDark,
                                              ),
                                            Align(
                                              alignment: Alignment.bottomLeft,
                                              child: Container(
                                                width: double.infinity,
                                                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                                                color: ext.surface.withValues(alpha: 0.78),
                                                child: Text(
                                                  k.isEmpty ? 'Без рисунка' : (kNoteCoverLabels[k] ?? k),
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: KikiTheme.monoStyle(fontSize: 9.5, color: ext.ink),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 8),
                  Text(_error!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
                ],
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    KikiMatteButton(
                      ghost: true,
                      label: 'Отмена',
                      onPressed: _saving ? null : () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 8),
                    KikiMatteButton(
                      accentColor: col,
                      label: _isEdit ? 'Сохранить' : 'Создать заметку',
                      onPressed: _saving ? null : _save,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _fmtBtn(
    KikiThemeExt ext,
    String label,
    String tooltip,
    VoidCallback onTap, {
    bool bold = false,
    bool italic = false,
    bool strike = false,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: Container(
          width: 32,
          height: 30,
          alignment: Alignment.center,
          child: Text(
            label,
            style: KikiTheme.monoStyle(
              fontSize: 13,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
              color: ext.ink,
              decoration: strike ? TextDecoration.lineThrough : null,
            ).copyWith(fontStyle: italic ? FontStyle.italic : FontStyle.normal),
          ),
        ),
      ),
    );
  }

  Widget _fmtIconBtn(KikiThemeExt ext, IconData icon, String tooltip, VoidCallback onTap) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: SizedBox(
          width: 32,
          height: 30,
          child: Icon(icon, size: 17, color: ext.ink),
        ),
      ),
    );
  }
}
