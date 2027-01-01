import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/cover_backdrop.dart';
import '../widgets/dot_card.dart';
import '../widgets/kiki_controls.dart';
import '../widgets/kiki_modal.dart';
import '../widgets/led_progress.dart';

class WishlistsScreen extends StatefulWidget {
  final AppState appState;

  const WishlistsScreen({super.key, required this.appState});

  @override
  State<WishlistsScreen> createState() => _WishlistsScreenState();
}

class _WishlistsScreenState extends State<WishlistsScreen> {
  bool _loading = true;
  String? _error;
  List<WishlistItemSummary> _wishlists = const [];
  WishlistItemSummary? _selected;

  bool _itemsLoading = false;
  List<WishGift> _items = const [];
  bool _showGiven = false;
  int _priorityFilter = 0; // 0 = все, 1..3 = приоритет

  @override
  void initState() {
    super.initState();
    _loadWishlists();
  }

  Future<void> _loadWishlists({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final list = await widget.appState.api.getWishlists();
      if (!mounted) return;
      final okList = list.where((w) => w.myStatus != 'pending').toList();
      setState(() {
        _wishlists = okList;
        if (_selected != null) {
          for (final w in okList) {
            if (w.id == _selected!.id) {
              _selected = w;
              break;
            }
          }
        }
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

  Future<void> _openWishlist(WishlistItemSummary wl) async {
    setState(() {
      _selected = wl;
      _itemsLoading = true;
      _showGiven = false;
      _priorityFilter = 0;
    });
    await _loadItems(wl.id);
  }

  Future<void> _loadItems(int wishlistId) async {
    try {
      final items = await widget.appState.api.getWishlistItems(wishlistId);
      if (!mounted) return;
      setState(() {
        _items = items;
        _itemsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _itemsLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _createWishlistDialog() async {
    final nameCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    final created = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Новый вишлист', style: KikiTheme.tekturStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              autofocus: true,
              decoration: const InputDecoration(labelText: 'Название'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: noteCtrl,
              decoration: const InputDecoration(labelText: 'Пометка (необязательно)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Отмена')),
          FilledButton(
            onPressed: () async {
              final name = nameCtrl.text.trim();
              if (name.isEmpty) return;
              final randColor = kSpaceColors[Random().nextInt(kSpaceColors.length)].keyName;
              try {
                await widget.appState.api.createWishlist(
                  name: name,
                  color: randColor,
                  note: noteCtrl.text,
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
    nameCtrl.dispose();
    noteCtrl.dispose();
    if (created == true) {
      await _loadWishlists(silent: true);
    }
  }

  Future<void> _openGiftEditor({WishGift? gift}) async {
    final wl = _selected;
    if (wl == null) return;
    final changed = await showKikiModal<bool>(
      context,
      maxWidth: 540,
      builder: (_) => _WishGiftEditorSheet(
        appState: widget.appState,
        wishlistId: wl.id,
        gift: gift,
      ),
    );
    if (changed == true) {
      await _loadItems(wl.id);
      await _loadWishlists(silent: true);
    }
  }

  Future<void> _toggleGiven(WishGift gift) async {
    try {
      await widget.appState.api.patchWishItem(gift.id, given: !gift.given);
      if (_selected != null) {
        await _loadItems(_selected!.id);
        await _loadWishlists(silent: true);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _toggleReserve(WishGift gift) async {
    try {
      if (gift.reserved?.byMe == true) {
        await widget.appState.api.unreserveWishItem(gift.id);
      } else {
        await widget.appState.api.reserveWishItem(gift.id);
      }
      if (_selected != null) {
        await _loadItems(_selected!.id);
        await _loadWishlists(silent: true);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  String _priorityCaption(int p) {
    switch (p) {
      case 3:
        return 'Очень хочется';
      case 2:
        return 'Хочется';
      default:
        return 'Можно';
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_selected != null) {
      return _buildDetailView(context, _selected!);
    }
    return _buildIndexView(context);
  }

  Widget _buildIndexView(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.o1;
    final myLists = _wishlists.where((w) => w.isOwner).toList();
    final friendLists = _wishlists.where((w) => !w.isOwner).toList();

    return RefreshIndicator(
      color: accent,
      onRefresh: () => _loadWishlists(silent: true),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 840;
          final pad = isWide ? 24.0 : 16.0;
          final cols = constraints.maxWidth >= 1000
              ? 3
              : (constraints.maxWidth >= 560 ? 2 : 1);

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              Row(
                children: [
                  Text(
                    'Вишлисты',
                    style: KikiTheme.displayStyle(fontSize: isWide ? 30 : 25, color: ext.ink),
                  ),
                  const Spacer(),
                  KikiMatteButton(
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    tooltip: 'Новый вишлист',
                    onPressed: _createWishlistDialog,
                    icon: const Icon(Icons.add_rounded, size: 19),
                  ),
                ],
              ),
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
                      Text(_error!, style: KikiTheme.monoStyle(fontSize: 13, color: ext.danger)),
                      const SizedBox(height: 10),
                      FilledButton(onPressed: _loadWishlists, child: const Text('Повторить')),
                    ],
                  ),
                )
              else if (_wishlists.isEmpty)
                DotCard(
                  flatSurface: true,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'Вишлистов пока нет. Нажмите +, чтобы создать первый.',
                      textAlign: TextAlign.center,
                      style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                    ),
                  ),
                )
              else ...[
                if (myLists.isNotEmpty) ...[
                  if (friendLists.isNotEmpty)
                    _sectionHead(ext, 'Мои вишлисты', myLists.length),
                  _buildWishlistGrid(ext, myLists, cols),
                ],
                if (friendLists.isNotEmpty) ...[
                  const SizedBox(height: 22),
                  _sectionHead(ext, 'Вишлисты друзей', friendLists.length),
                  _buildWishlistGrid(ext, friendLists, cols),
                ],
              ],
              const SizedBox(height: 24),
            ],
          );
        },
      ),
    );
  }

  Widget _sectionHead(KikiThemeExt ext, String title, int count) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Text(
            title,
            style: KikiTheme.tekturStyle(fontSize: 16, fontWeight: FontWeight.w600, color: ext.ink),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1.5),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(999),
              color: ext.isDark ? Colors.white.withValues(alpha: 0.07) : const Color(0x17201C34),
            ),
            child: Text(
              '$count',
              style: KikiTheme.monoStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: ext.ink2),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildWishlistGrid(KikiThemeExt ext, List<WishlistItemSummary> items, int cols) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: items.length,
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: cols,
        mainAxisSpacing: 14,
        crossAxisSpacing: 14,
        mainAxisExtent: 174,
      ),
      itemBuilder: (context, index) {
        final wl = items[index];
        final col = spaceAccentByName(wl.color, ext.isDark);
        final preset = wl.coverPreset.isNotEmpty
            ? wl.coverPreset
            : kNoteCoverKeys[wl.id % kNoteCoverKeys.length];
        final freeCount = wl.free;
        final reservedCount = (freeCount != null && wl.total > 0)
            ? (wl.total - freeCount).clamp(0, wl.total)
            : 0;

        return DotCard(
          accentColor: col,
          coverPreset: preset,
          borderRadius: 16,
          padding: const EdgeInsets.all(17),
          onTap: () => _openWishlist(wl),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8.5, vertical: 3),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(9),
                      color: col.withValues(alpha: ext.isDark ? 0.16 : 0.15),
                      border: Border.all(color: col.withValues(alpha: 0.36)),
                    ),
                    child: Text(
                      wl.isOwner ? 'Мой' : 'Общий',
                      style: KikiTheme.monoStyle(fontSize: 11, fontWeight: FontWeight.w600, color: col),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    '${wl.total} подарк.',
                    style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                wl.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: KikiTheme.tekturStyle(
                  fontSize: 16.5,
                  fontWeight: FontWeight.w600,
                  color: ext.ink,
                ),
              ),
              if (wl.note.isNotEmpty) ...[
                const SizedBox(height: 3),
                Text(
                  wl.note,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2),
                ),
              ],
              const Spacer(),
              if (freeCount != null && wl.total > 0) ...[
                LedProgress(
                  completed: reservedCount,
                  total: wl.total,
                  segments: 20,
                  height: 9,
                  accentColor: col,
                  showCounter: false,
                ),
                const SizedBox(height: 6),
                Text(
                  'Свободно: $freeCount из ${wl.total}',
                  style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                ),
              ] else
                Row(
                  children: [
                    Icon(Icons.card_giftcard_rounded, size: 14, color: col),
                    const SizedBox(width: 6),
                    Text(
                      'Открыть витрину →',
                      style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                    ),
                  ],
                ),
            ],
          ),
        );
      },
    );
  }

  /// Внутри вишлиста — Вариант B «Витрина подарков» (`wishlists.css`: `.wv-hud` + `.wv-grid` + `.wv-card`).
  Widget _buildDetailView(BuildContext context, WishlistItemSummary wl) {
    final ext = KikiThemeExt.of(context);
    final col = spaceAccentByName(wl.color, ext.isDark);
    final mint = spaceAccentByName('mint', ext.isDark);
    final peach = spaceAccentByName('peach', ext.isDark);

    final activeItems = _items.where((i) => !i.given).toList();
    final givenItems = _items.where((i) => i.given).toList();
    final source = _showGiven ? givenItems : activeItems;
    final filtered = _priorityFilter == 0
        ? source
        : source.where((i) => i.priority == _priorityFilter).toList();

    final reservedInActive = activeItems.where((i) => i.reserved != null).length;
    final freeInActive = activeItems.length - reservedInActive;

    return RefreshIndicator(
      color: col,
      onRefresh: () => _loadItems(wl.id),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isWide = constraints.maxWidth >= 840;
          final pad = isWide ? 24.0 : 16.0;
          final cols = constraints.maxWidth >= 1040
              ? 3
              : (constraints.maxWidth >= 620 ? 2 : 1);

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.all(pad),
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: KikiQuietLink(
                  label: 'Вишлисты',
                  leading: Icon(Icons.arrow_back_rounded, size: 16, color: ext.ink2),
                  onTap: () => setState(() => _selected = null),
                ),
              ),
              const SizedBox(height: 8),
              // Компактная верхняя HUD-шапка `.wv-hud`
              DotCard(
                flatSurface: true,
                borderRadius: 18,
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 15),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Wrap(
                      spacing: 12,
                      runSpacing: 10,
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.start,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              wl.name,
                              style: KikiTheme.displayStyle(
                                fontSize: isWide ? 28 : 23,
                                color: ext.ink,
                              ),
                            ),
                            if (wl.note.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text(
                                wl.note,
                                style: KikiTheme.monoStyle(fontSize: 13, color: ext.ink2),
                              ),
                            ],
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              children: [
                                _hudPill(ext, wl.isOwner ? 'Мой вишлист' : 'Вишлист друга'),
                                _hudPill(ext, '${activeItems.length} актуальных'),
                                if (!wl.isOwner && activeItems.isNotEmpty)
                                  _hudPill(ext, 'Свободно: $freeInActive', accent: col),
                              ],
                            ),
                          ],
                        ),
                        if (wl.isOwner)
                          KikiMatteButton(
                            accentColor: col,
                            icon: const Icon(Icons.add_rounded, size: 17),
                            label: 'Желание',
                            onPressed: () => _openGiftEditor(),
                          ),
                      ],
                    ),
                    if (!wl.isOwner && activeItems.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: LedProgress(
                              completed: reservedInActive,
                              total: activeItems.length,
                              segments: 20,
                              height: 10,
                              accentColor: col,
                              showCounter: false,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Text(
                            '$reservedInActive/${activeItems.length} выбрано',
                            style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                          ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 14),
                    Divider(height: 1, color: ext.line),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        _wvFilterChip(
                          ext,
                          col: col,
                          label: 'Актуальные',
                          count: activeItems.length,
                          selected: !_showGiven,
                          onTap: () => setState(() => _showGiven = false),
                        ),
                        _wvFilterChip(
                          ext,
                          col: col,
                          label: 'Подарено',
                          count: givenItems.length,
                          selected: _showGiven,
                          onTap: () => setState(() => _showGiven = true),
                        ),
                        const SizedBox(width: 4),
                        for (final p in [0, 3, 2, 1])
                          _wvFilterChip(
                            ext,
                            col: col,
                            label: p == 0 ? 'Все' : '★' * p,
                            selected: _priorityFilter == p,
                            onTap: () => setState(() => _priorityFilter = p),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              if (_itemsLoading)
                Padding(
                  padding: const EdgeInsets.only(top: 60),
                  child: Center(child: CircularProgressIndicator(color: col)),
                )
              else if (filtered.isEmpty)
                DotCard(
                  flatSurface: true,
                  borderRadius: 18,
                  padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
                  child: Text(
                    _showGiven ? 'Архив подаренных пока пуст.' : 'В этой витрине пока нет желаний.',
                    textAlign: TextAlign.center,
                    style: KikiTheme.monoStyle(fontSize: 13.5, color: ext.ink2),
                  ),
                )
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filtered.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: cols,
                    mainAxisSpacing: 16,
                    crossAxisSpacing: 16,
                    mainAxisExtent: 298,
                  ),
                  itemBuilder: (context, index) {
                    final gift = filtered[index];
                    final isReserved = gift.reserved != null;
                    final byMe = gift.reserved?.byMe == true;
                    final isTakenByOther = isReserved && !byMe;
                    final hasImg = gift.image != null && gift.image!.trim().isNotEmpty;

                    final cardBorder = byMe
                        ? mint.withValues(alpha: 0.50)
                        : ext.line;

                    final String badgeText;
                    final Color badgeCol;
                    if (gift.given) {
                      badgeText = 'Подарено';
                      badgeCol = mint;
                    } else if (byMe) {
                      badgeText = 'Вы дарите';
                      badgeCol = mint;
                    } else if (isTakenByOther) {
                      badgeText = 'Забронировано';
                      badgeCol = peach;
                    } else {
                      badgeText = 'Свободно';
                      badgeCol = ext.ink;
                    }

                    return Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(18),
                        color: ext.surface,
                        border: Border.all(color: cardBorder),
                        boxShadow: [
                          BoxShadow(
                            color: ext.isDark
                                ? Colors.black.withValues(alpha: 0.5)
                                : const Color(0xFF1A162E).withValues(alpha: 0.09),
                            blurRadius: ext.isDark ? 18 : 12,
                            offset: const Offset(0, 5),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(17),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Верхняя область превью товара `.wv-media` + угловой 3-сегментный LED-приоритет
                            Opacity(
                              opacity: (isTakenByOther || gift.given) ? 0.62 : 1.0,
                              child: Container(
                                height: 150,
                                decoration: BoxDecoration(
                                  color: ext.isDark ? const Color(0xFF181926) : const Color(0xFFDCD9E7),
                                  border: Border(bottom: BorderSide(color: ext.line.withValues(alpha: 0.6))),
                                ),
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    DecoratedBox(
                                      decoration: BoxDecoration(
                                        gradient: RadialGradient(
                                          center: const Alignment(0.65, -0.5),
                                          radius: 0.9,
                                          colors: [
                                            col.withValues(alpha: 0.18),
                                            Colors.transparent,
                                          ],
                                        ),
                                      ),
                                    ),
                                    if (hasImg)
                                      Image.network(
                                  cacheWidth: 480,
                                        gift.image!,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, _, _) => Center(
                                          child: Icon(
                                            Icons.card_giftcard_rounded,
                                            size: 40,
                                            color: col.withValues(alpha: 0.68),
                                          ),
                                        ),
                                      )
                                    else
                                      Center(
                                        child: Icon(
                                          Icons.card_giftcard_rounded,
                                          size: 40,
                                          color: col.withValues(alpha: 0.68),
                                        ),
                                      ),
                                    // Угловой 3-сегментный пиксельный LED-приоритет `.wv-pr`
                                    Positioned(
                                      top: 10,
                                      right: 10,
                                      child: _CornerPriorityLed(priority: gift.priority, color: col),
                                    ),
                                    // Бейдж статуса `.wv-badge`
                                    if (!wl.isOwner || gift.given)
                                      Positioned(
                                        left: 10,
                                        bottom: 10,
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(8),
                                            color: ext.isDark
                                                ? const Color(0xE00E0F18)
                                                : const Color(0xEBE8E6F0),
                                            border: Border.all(
                                              color: badgeCol == ext.ink
                                                  ? ext.line
                                                  : badgeCol.withValues(alpha: 0.48),
                                            ),
                                          ),
                                          child: Text(
                                            badgeText,
                                            style: KikiTheme.monoStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600,
                                              color: badgeCol,
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                            // Тело карточки `.wv-body`
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      gift.title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: KikiTheme.monoStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w600,
                                        color: ext.ink,
                                        height: 1.32,
                                      ),
                                    ),
                                    const Spacer(),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            gift.shop.isNotEmpty ? gift.shop : _priorityCaption(gift.priority),
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: KikiTheme.monoStyle(
                                              fontSize: 11.5,
                                              color: ext.ink2,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            // Футер карточки `.wv-foot`
                            Container(
                              padding: const EdgeInsets.fromLTRB(14, 9, 12, 11),
                              decoration: BoxDecoration(
                                border: Border(top: BorderSide(color: ext.line.withValues(alpha: 0.65))),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      gift.price.isNotEmpty ? gift.price : '—',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: KikiTheme.monoStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                        color: ext.ink,
                                      ),
                                    ),
                                  ),
                                  if (wl.isOwner) ...[
                                    KikiMatteButton(
                                      height: 30,
                                      borderRadius: 9,
                                      ghost: gift.given,
                                      accentColor: col,
                                      label: gift.given ? 'Вернуть' : 'Подарено',
                                      onPressed: () => _toggleGiven(gift),
                                    ),
                                    const SizedBox(width: 4),
                                    InkWell(
                                      borderRadius: BorderRadius.circular(8),
                                      onTap: () => _openGiftEditor(gift: gift),
                                      child: SizedBox(
                                        width: 30,
                                        height: 30,
                                        child: Icon(Icons.edit_outlined, size: 17, color: ext.ink2),
                                      ),
                                    ),
                                  ] else if (!gift.given) ...[
                                    if (!isReserved || byMe)
                                      KikiMatteButton(
                                        height: 30,
                                        borderRadius: 9,
                                        ghost: byMe,
                                        accentColor: col,
                                        label: byMe ? 'Снять бронь' : 'Забронировать',
                                        onPressed: () => _toggleReserve(gift),
                                      )
                                    else
                                      Text(
                                        gift.reserved!.name,
                                        style: KikiTheme.monoStyle(fontSize: 11.5, color: ext.ink2),
                                      ),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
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

  Widget _hudPill(KikiThemeExt ext, String text, {Color? accent}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3.5),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: accent != null
            ? Color.lerp(ext.surface2, accent, 0.14)
            : ext.surface2,
        border: Border.all(
          color: accent != null ? accent.withValues(alpha: 0.38) : ext.line,
        ),
      ),
      child: Text(
        text,
        style: KikiTheme.monoStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w500,
          color: accent ?? ext.ink2,
        ),
      ),
    );
  }

  Widget _wvFilterChip(
    KikiThemeExt ext, {
    required Color col,
    required String label,
    int? count,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5.5),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(10),
          color: selected ? Color.lerp(ext.surface2, col, 0.18) : ext.surface2,
          border: Border.all(
            color: selected ? col.withValues(alpha: 0.50) : ext.line,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: KikiTheme.monoStyle(
                fontSize: 12,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                color: selected ? (ext.isDark ? ext.kh : ext.ink) : ext.ink2,
              ),
            ),
            if (count != null) ...[
              const SizedBox(width: 5),
              Text(
                '$count',
                style: KikiTheme.monoStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: ext.ink2.withValues(alpha: 0.8),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Угловой 3-сегментный пиксельный LED-приоритет (`.wv-pr` из `wishlists.css`).
class _CornerPriorityLed extends StatelessWidget {
  final int priority;
  final Color color;

  const _CornerPriorityLed({required this.priority, required this.color});

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        color: ext.isDark ? const Color(0xD60E0F18) : const Color(0xE0E8E6F0),
        border: Border.all(color: ext.line),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(3, (i) {
          final on = i < priority;
          return Container(
            width: 10,
            height: 7,
            margin: EdgeInsets.only(right: i == 2 ? 0 : 3),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(2),
              color: on
                  ? color
                  : (ext.isDark
                      ? Colors.white.withValues(alpha: 0.12)
                      : const Color(0x29201C34)),
            ),
            child: on
                ? CustomPaint(painter: _TinyLedDotPainter())
                : null,
          );
        }),
      ),
    );
  }
}

class _TinyLedDotPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = Colors.white.withValues(alpha: 0.68);
    for (double y = 2; y < size.height; y += 3) {
      for (double x = 2; x < size.width; x += 3) {
        canvas.drawCircle(Offset(x, y), 0.75, p);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _WishGiftEditorSheet extends StatefulWidget {
  final AppState appState;
  final int wishlistId;
  final WishGift? gift;

  const _WishGiftEditorSheet({
    required this.appState,
    required this.wishlistId,
    this.gift,
  });

  @override
  State<_WishGiftEditorSheet> createState() => _WishGiftEditorSheetState();
}

class _WishGiftEditorSheetState extends State<_WishGiftEditorSheet> {
  late final TextEditingController _titleCtrl;
  late final TextEditingController _priceCtrl;
  late final TextEditingController _shopCtrl;
  late int _priority;
  bool _saving = false;
  String? _error;

  bool get _isEdit => widget.gift != null;

  @override
  void initState() {
    super.initState();
    _titleCtrl = TextEditingController(text: widget.gift?.title ?? '');
    _priceCtrl = TextEditingController(text: widget.gift?.price ?? '');
    _shopCtrl = TextEditingController(text: widget.gift?.shop ?? '');
    _priority = widget.gift?.priority ?? 2;
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _priceCtrl.dispose();
    _shopCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final title = _titleCtrl.text.trim();
    if (title.isEmpty) {
      setState(() => _error = 'Введите название желания');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (_isEdit) {
        await widget.appState.api.patchWishItem(
          widget.gift!.id,
          title: title,
          price: _priceCtrl.text,
          shop: _shopCtrl.text,
          priority: _priority,
        );
      } else {
        await widget.appState.api.createWishItem(
          widget.wishlistId,
          title: title,
          price: _priceCtrl.text,
          shop: _shopCtrl.text,
          priority: _priority,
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
      await widget.appState.api.deleteWishItem(widget.gift!.id);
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

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: DotCard(
          borderRadius: 20,
          padding: const EdgeInsets.all(18),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Text(
                      _isEdit ? 'Желание' : 'Новое желание',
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
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _priceCtrl,
                        decoration: const InputDecoration(labelText: 'Цена'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _shopCtrl,
                        decoration: const InputDecoration(labelText: 'Магазин / ссылка'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Text('Приоритет:', style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink2)),
                    const SizedBox(width: 10),
                    for (final p in [1, 2, 3])
                      Padding(
                        padding: const EdgeInsets.only(right: 6),
                        child: ChoiceChip(
                          label: Text('★' * p, style: KikiTheme.monoStyle(fontSize: 12, color: ext.ink)),
                          selected: _priority == p,
                          onSelected: (_) => setState(() => _priority = p),
                        ),
                      ),
                  ],
                ),
                if (_error != null) ...[
                  const SizedBox(height: 8),
                  Text(_error!, style: KikiTheme.monoStyle(fontSize: 12, color: ext.danger)),
                ],
                const SizedBox(height: 14),
                FilledButton(
                  onPressed: _saving ? null : _save,
                  child: Text(_isEdit ? 'Сохранить' : 'Добавить желание'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
