import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/kiki_theme.dart';

class VaultFileTypeMeta {
  final String id;
  final String color;
  final String tag;
  final String name;

  const VaultFileTypeMeta({
    required this.id,
    required this.color,
    required this.tag,
    required this.name,
  });
}

class VaultGroupIconMeta {
  final String id;
  final String name;
  final String color;

  const VaultGroupIconMeta({
    required this.id,
    required this.name,
    required this.color,
  });
}

/// 26 космических типов файлов 1-в-1 с `VaultIcons.tsx`.
const Map<String, VaultFileTypeMeta> kVaultFileTypes = {
  'pdf': VaultFileTypeMeta(id: 'pdf', color: 'rose', tag: 'PDF', name: 'PDF · Датапад'),
  'img': VaultFileTypeMeta(id: 'img', color: 'sky', tag: 'JPG', name: 'Скан / Фото'),
  'zip': VaultFileTypeMeta(id: 'zip', color: 'butter', tag: 'ZIP', name: 'Архив / Капсула'),
  'doc': VaultFileTypeMeta(id: 'doc', color: 'mint', tag: 'DOC', name: 'Документ / Журнал'),
  'media': VaultFileTypeMeta(id: 'media', color: 'lilac', tag: 'MED', name: 'Медиа-сигнал'),
  'key': VaultFileTypeMeta(id: 'key', color: 'peach', tag: 'KEY', name: 'Ключ / Файл'),
  'table': VaultFileTypeMeta(id: 'table', color: 'mint', tag: 'XLS', name: 'Таблица'),
  'slides': VaultFileTypeMeta(id: 'slides', color: 'peach', tag: 'PPT', name: 'Презентация'),
  'markdown': VaultFileTypeMeta(id: 'markdown', color: 'sky', tag: 'MD', name: 'Текст / Заметка'),
  'code': VaultFileTypeMeta(id: 'code', color: 'lilac', tag: 'CODE', name: 'Код / Скрипт'),
  'config': VaultFileTypeMeta(id: 'config', color: 'butter', tag: 'JSON', name: 'Конфиг'),
  'database': VaultFileTypeMeta(id: 'database', color: 'mint', tag: 'SQL', name: 'База данных'),
  'audio': VaultFileTypeMeta(id: 'audio', color: 'lilac', tag: 'WAV', name: 'Аудио'),
  'video': VaultFileTypeMeta(id: 'video', color: 'rose', tag: 'MP4', name: 'Видео'),
  'vector': VaultFileTypeMeta(id: 'vector', color: 'sky', tag: 'SVG', name: 'Вектор / Чертёж'),
  'model3d': VaultFileTypeMeta(id: 'model3d', color: 'peach', tag: 'GLB', name: '3D-модель'),
  'font': VaultFileTypeMeta(id: 'font', color: 'butter', tag: 'OTF', name: 'Шрифт'),
  'ebook': VaultFileTypeMeta(id: 'ebook', color: 'mint', tag: 'EPUB', name: 'Книга'),
  'cert': VaultFileTypeMeta(id: 'cert', color: 'rose', tag: 'CRT', name: 'Сертификат / ЭЦП'),
  'pass': VaultFileTypeMeta(id: 'pass', color: 'peach', tag: 'KDBX', name: 'Пароли / Секреты'),
  'backup': VaultFileTypeMeta(id: 'backup', color: 'butter', tag: 'BAK', name: 'Бэкап / Снимок'),
  'link': VaultFileTypeMeta(id: 'link', color: 'sky', tag: 'URL', name: 'Ссылка / Маяк'),
  'contact': VaultFileTypeMeta(id: 'contact', color: 'rose', tag: 'VCF', name: 'Контакт'),
  'calendar': VaultFileTypeMeta(id: 'calendar', color: 'mint', tag: 'ICS', name: 'Расписание'),
  'log': VaultFileTypeMeta(id: 'log', color: 'lilac', tag: 'LOG', name: 'Лог / Телеметрия'),
  'disk': VaultFileTypeMeta(id: 'disk', color: 'sky', tag: 'ISO', name: 'Образ диска'),
};

const Map<String, String> _kExtToType = {
  'pdf': 'pdf',
  'jpg': 'img', 'jpeg': 'img', 'png': 'img', 'webp': 'img', 'gif': 'img', 'heic': 'img', 'avif': 'img', 'bmp': 'img',
  'zip': 'zip', 'rar': 'zip', '7z': 'zip', 'gz': 'zip', 'bz2': 'zip', 'xz': 'zip',
  'doc': 'doc', 'docx': 'doc', 'rtf': 'doc', 'odt': 'doc', 'pages': 'doc',
  'xlsx': 'table', 'xls': 'table', 'csv': 'table', 'ods': 'table', 'numbers': 'table',
  'pptx': 'slides', 'ppt': 'slides', 'odp': 'slides',
  'md': 'markdown', 'txt': 'markdown',
  'py': 'code', 'ts': 'code', 'tsx': 'code', 'js': 'code', 'jsx': 'code', 'html': 'code', 'css': 'code', 'sh': 'code', 'rs': 'code', 'go': 'code', 'java': 'code', 'cpp': 'code', 'c': 'code', 'dart': 'code',
  'json': 'config', 'yaml': 'config', 'yml': 'config', 'toml': 'config', 'ini': 'config', 'conf': 'config', 'xml': 'config',
  'db': 'database', 'sqlite': 'database', 'sqlite3': 'database', 'sql': 'database',
  'mp3': 'audio', 'wav': 'audio', 'flac': 'audio', 'ogg': 'audio', 'm4a': 'audio', 'aac': 'audio', 'opus': 'audio',
  'mp4': 'video', 'mov': 'video', 'mkv': 'video', 'webm': 'video', 'avi': 'video',
  'svg': 'vector', 'fig': 'vector', 'ai': 'vector', 'eps': 'vector', 'dwg': 'vector', 'dxf': 'vector',
  'glb': 'model3d', 'gltf': 'model3d', 'obj': 'model3d', 'stl': 'model3d', 'fbx': 'model3d', 'blend': 'model3d',
  'ttf': 'font', 'otf': 'font', 'woff': 'font', 'woff2': 'font',
  'epub': 'ebook', 'fb2': 'ebook', 'djvu': 'ebook', 'mobi': 'ebook',
  'crt': 'cert', 'cer': 'cert', 'p12': 'cert', 'pfx': 'cert', 'sig': 'cert', 'p7s': 'cert',
  'kdbx': 'pass', 'env': 'pass',
  'key': 'key', 'pem': 'key', 'pub': 'key', 'ppk': 'key',
  'bak': 'backup', 'tar': 'backup', 'tgz': 'backup', 'dump': 'backup',
  'url': 'link', 'webloc': 'link',
  'vcf': 'contact',
  'ics': 'calendar',
  'log': 'log', 'trace': 'log',
  'iso': 'disk', 'dmg': 'disk', 'vmdk': 'disk',
};

/// 25 космических категорий/групп 1-в-1 с `VAULT_GROUP_ICONS` из `VaultIcons.tsx`.
const List<VaultGroupIconMeta> kVaultGroupIcons = [
  VaultGroupIconMeta(id: 'all', name: 'Все файлы', color: 'lilac'),
  VaultGroupIconMeta(id: 'passports', name: 'Паспорта', color: 'sky'),
  VaultGroupIconMeta(id: 'contracts', name: 'Договоры', color: 'mint'),
  VaultGroupIconMeta(id: 'medicine', name: 'Медицина', color: 'rose'),
  VaultGroupIconMeta(id: 'none', name: 'Без группы', color: 'lilac'),
  VaultGroupIconMeta(id: 'finance', name: 'Финансы / Банк', color: 'butter'),
  VaultGroupIconMeta(id: 'home', name: 'Дом / Недвижимость', color: 'peach'),
  VaultGroupIconMeta(id: 'auto', name: 'Авто / Транспорт', color: 'sky'),
  VaultGroupIconMeta(id: 'travel', name: 'Путешествия / Билеты', color: 'sky'),
  VaultGroupIconMeta(id: 'work', name: 'Работа / Карьера', color: 'lilac'),
  VaultGroupIconMeta(id: 'study', name: 'Учёба / Дипломы', color: 'lilac'),
  VaultGroupIconMeta(id: 'family', name: 'Семья / Близкие', color: 'rose'),
  VaultGroupIconMeta(id: 'pets', name: 'Питомцы', color: 'peach'),
  VaultGroupIconMeta(id: 'tech', name: 'Техника / Гарантии', color: 'sky'),
  VaultGroupIconMeta(id: 'taxes', name: 'Налоги / Квитанции', color: 'butter'),
  VaultGroupIconMeta(id: 'insurance', name: 'Страховки', color: 'mint'),
  VaultGroupIconMeta(id: 'invest', name: 'Инвестиции', color: 'mint'),
  VaultGroupIconMeta(id: 'projects', name: 'Проекты / Идеи', color: 'butter'),
  VaultGroupIconMeta(id: 'servers', name: 'Серверы / IT', color: 'sky'),
  VaultGroupIconMeta(id: 'photos', name: 'Фотоархив', color: 'rose'),
  VaultGroupIconMeta(id: 'books', name: 'Книги / Библиотека', color: 'lilac'),
  VaultGroupIconMeta(id: 'recipes', name: 'Рецепты / Кухня', color: 'peach'),
  VaultGroupIconMeta(id: 'sport', name: 'Спорт / Здоровье', color: 'mint'),
  VaultGroupIconMeta(id: 'gifts', name: 'Подарки / Праздники', color: 'rose'),
  VaultGroupIconMeta(id: 'secret', name: 'Секретное / Сейф', color: 'peach'),
];

List<VaultGroupIconMeta> get kPickableVaultGroupIcons =>
    kVaultGroupIcons.where((g) => g.id != 'all' && g.id != 'none').toList();

(VaultFileTypeMeta meta, String ext) detectVaultFileType(String filename) {
  final match = RegExp(r'\.([a-z0-9]{1,8})$').firstMatch(filename.toLowerCase());
  final ext = match?.group(1) ?? '';
  final id = _kExtToType[ext] ?? 'key';
  final meta = kVaultFileTypes[id] ?? kVaultFileTypes['key']!;
  final rawTag = ext.isNotEmpty ? ext.toUpperCase() : meta.tag;
  final tag = rawTag.length > 5 ? rawTag.substring(0, 5) : rawTag;
  return (meta, tag);
}

/// Скошенный слот 38×38 (`.vf-slot`) с векторной космической HUD-иконкой типа файла.
class VaultFileSlot extends StatelessWidget {
  final String filename;
  final double size;

  const VaultFileSlot({
    super.key,
    required this.filename,
    this.size = 38,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final (meta, _) = detectVaultFileType(filename);
    final col = spaceAccentByName(meta.color, ext.isDark);

    return Tooltip(
      message: meta.name,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(9),
            topRight: Radius.circular(4),
            bottomLeft: Radius.circular(9),
            bottomRight: Radius.circular(9),
          ),
          color: col.withValues(alpha: 0.12),
          border: Border.all(color: col.withValues(alpha: 0.34), width: 1),
        ),
        child: Center(
          child: SizedBox(
            width: size * 0.68,
            height: size * 0.68,
            child: CustomPaint(
              painter: _VaultFileHudPainter(typeId: meta.id, color: col),
            ),
          ),
        ),
      ),
    );
  }
}

class _VaultFileHudPainter extends CustomPainter {
  final String typeId;
  final Color color;

  const _VaultFileHudPainter({required this.typeId, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width / 36.0;
    canvas.save();
    canvas.scale(s, s);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.45
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final fill = Paint()
      ..color = color.withValues(alpha: 0.14)
      ..style = PaintingStyle.fill;
    final dot = Paint()
      ..color = color
      ..style = PaintingStyle.fill;

    switch (typeId) {
      case 'pdf':
      case 'markdown':
        final p = Path()
          ..moveTo(8.5, 6.5)
          ..lineTo(22, 6.5)
          ..lineTo(28, 12.5)
          ..lineTo(28, 29.5)
          ..lineTo(11.5, 29.5)
          ..lineTo(8.5, 26.5)
          ..close();
        canvas.drawPath(p, fill);
        canvas.drawPath(p, stroke);
        canvas.drawPath(Path()..moveTo(22, 6.5)..lineTo(22, 12.5)..lineTo(28, 12.5), stroke);
        canvas.drawLine(const Offset(12.5, 16.5), const Offset(23.5, 16.5), stroke);
        canvas.drawLine(const Offset(12.5, 20.3), const Offset(21, 20.3), stroke);
        canvas.drawLine(const Offset(12.5, 24.1), const Offset(17.5, 24.1), stroke);
        canvas.drawCircle(const Offset(23.6, 24.2), 1.6, dot);
        break;
      case 'img':
        // Видоискатель + планета с кольцом
        canvas.drawPath(Path()..moveTo(6.5, 12)..lineTo(6.5, 8.5)..lineTo(8.5, 6.5)..lineTo(12, 6.5), stroke);
        canvas.drawPath(Path()..moveTo(24, 6.5)..lineTo(27.5, 6.5)..lineTo(29.5, 8.5)..lineTo(29.5, 12), stroke);
        canvas.drawPath(Path()..moveTo(29.5, 24)..lineTo(29.5, 27.5)..lineTo(27.5, 29.5)..lineTo(24, 29.5), stroke);
        canvas.drawPath(Path()..moveTo(12, 29.5)..lineTo(8.5, 29.5)..lineTo(6.5, 27.5)..lineTo(6.5, 24), stroke);
        canvas.drawCircle(const Offset(18, 18.5), 5.1, fill);
        canvas.drawCircle(const Offset(18, 18.5), 5.1, stroke);
        canvas.save();
        canvas.translate(18, 18.5);
        canvas.rotate(-0.38);
        canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: 19, height: 5.5), stroke);
        canvas.restore();
        canvas.drawCircle(const Offset(24.8, 10.8), 1.3, dot);
        break;
      case 'zip':
      case 'backup':
        final p = Path()
          ..moveTo(11.5, 6.5)
          ..lineTo(24.5, 6.5)
          ..lineTo(29.5, 11.5)
          ..lineTo(29.5, 24.5)
          ..lineTo(24.5, 29.5)
          ..lineTo(11.5, 29.5)
          ..lineTo(6.5, 24.5)
          ..lineTo(6.5, 11.5)
          ..close();
        canvas.drawPath(p, fill);
        canvas.drawPath(p, stroke);
        canvas.drawLine(const Offset(15.5, 10.5), const Offset(18.5, 10.5), stroke);
        canvas.drawLine(const Offset(17.5, 13.8), const Offset(20.5, 13.8), stroke);
        canvas.drawLine(const Offset(15.5, 17.1), const Offset(18.5, 17.1), stroke);
        canvas.drawRect(const Rect.fromLTWH(15, 21.5, 6, 5.2), stroke);
        canvas.drawCircle(const Offset(18, 24.1), 1.1, dot);
        break;
      case 'doc':
      case 'table':
      case 'calendar':
        final p = Path()
          ..moveTo(10.5, 6.5)
          ..lineTo(28.5, 6.5)
          ..lineTo(28.5, 25.5)
          ..lineTo(25, 29)
          ..lineTo(7.5, 29)
          ..lineTo(7.5, 9.5)
          ..close();
        canvas.drawPath(p, fill);
        canvas.drawPath(p, stroke);
        canvas.drawLine(const Offset(7.5, 12.5), const Offset(28.5, 12.5), stroke);
        canvas.drawLine(const Offset(14.8, 12.5), const Offset(14.8, 29), stroke);
        canvas.drawLine(const Offset(7.5, 18.2), const Offset(28.5, 18.2), stroke);
        canvas.drawLine(const Offset(7.5, 23.6), const Offset(27.4, 23.6), stroke);
        canvas.drawCircle(const Offset(24.8, 9.5), 1.2, dot);
        break;
      case 'code':
      case 'config':
        final p = Path()
          ..moveTo(10.5, 6.5)
          ..lineTo(25.5, 6.5)
          ..lineTo(29.5, 10.5)
          ..lineTo(29.5, 25.5)
          ..lineTo(25.5, 29.5)
          ..lineTo(10.5, 29.5)
          ..lineTo(6.5, 25.5)
          ..lineTo(6.5, 10.5)
          ..close();
        canvas.drawPath(p, fill);
        canvas.drawPath(p, stroke);
        canvas.drawPath(Path()..moveTo(13.8, 14)..lineTo(9.8, 18)..lineTo(13.8, 22), stroke);
        canvas.drawPath(Path()..moveTo(22.2, 14)..lineTo(26.2, 18)..lineTo(22.2, 22), stroke);
        canvas.drawLine(const Offset(19.8, 12.6), const Offset(16.2, 23.4), stroke);
        break;
      case 'video':
      case 'media':
        canvas.drawCircle(const Offset(18, 18), 8.5, fill);
        canvas.drawCircle(const Offset(18, 18), 8.5, stroke);
        final tri = Path()
          ..moveTo(15.6, 14.0)
          ..lineTo(22.2, 18.0)
          ..lineTo(15.6, 22.0)
          ..close();
        canvas.drawPath(tri, dot);
        canvas.drawArc(const Rect.fromLTWH(5.5, 5.5, 25, 25), -0.6, 1.2, false, stroke);
        canvas.drawArc(const Rect.fromLTWH(5.5, 5.5, 25, 25), math.pi - 0.6, 1.2, false, stroke);
        break;
      case 'audio':
      case 'log':
        final p = Path()
          ..moveTo(9.5, 7.5)
          ..lineTo(26.5, 7.5)
          ..lineTo(29.5, 10.5)
          ..lineTo(29.5, 25.5)
          ..lineTo(26.5, 28.5)
          ..lineTo(9.5, 28.5)
          ..lineTo(6.5, 25.5)
          ..lineTo(6.5, 10.5)
          ..close();
        canvas.drawPath(p, fill);
        canvas.drawPath(p, stroke);
        canvas.drawLine(const Offset(11.2, 15.5), const Offset(11.2, 20.5), stroke);
        canvas.drawLine(const Offset(14.6, 12.8), const Offset(14.6, 23.2), stroke);
        canvas.drawLine(const Offset(18.0, 10.6), const Offset(18.0, 25.4), stroke);
        canvas.drawLine(const Offset(21.4, 13.4), const Offset(21.4, 22.6), stroke);
        canvas.drawLine(const Offset(24.8, 15.8), const Offset(24.8, 20.2), stroke);
        break;
      case 'database':
        canvas.drawOval(const Rect.fromLTWH(8.5, 7.0, 19, 6.4), fill);
        canvas.drawOval(const Rect.fromLTWH(8.5, 7.0, 19, 6.4), stroke);
        canvas.drawLine(const Offset(8.5, 10.2), const Offset(8.5, 25.8), stroke);
        canvas.drawLine(const Offset(27.5, 10.2), const Offset(27.5, 25.8), stroke);
        canvas.drawArc(const Rect.fromLTWH(8.5, 12.2, 19, 6.4), 0, math.pi, false, stroke);
        canvas.drawArc(const Rect.fromLTWH(8.5, 17.4, 19, 6.4), 0, math.pi, false, stroke);
        canvas.drawArc(const Rect.fromLTWH(8.5, 22.6, 19, 6.4), 0, math.pi, false, stroke);
        break;
      case 'cert':
      case 'pass':
        final shield = Path()
          ..moveTo(18, 6.5)
          ..lineTo(27.5, 10.2)
          ..lineTo(27.5, 18.6)
          ..quadraticBezierTo(27.5, 25.4, 18, 29.5)
          ..quadraticBezierTo(8.5, 25.4, 8.5, 18.6)
          ..lineTo(8.5, 10.2)
          ..close();
        canvas.drawPath(shield, fill);
        canvas.drawPath(shield, stroke);
        canvas.drawCircle(const Offset(18, 17.5), 4.5, stroke);
        canvas.drawCircle(const Offset(18, 17.5), 1.6, dot);
        break;
      case 'disk':
        canvas.drawCircle(const Offset(18, 18), 10.5, fill);
        canvas.drawCircle(const Offset(18, 18), 10.5, stroke);
        canvas.drawCircle(const Offset(18, 18), 3.4, stroke);
        canvas.drawCircle(const Offset(18, 18), 1.2, dot);
        canvas.drawLine(const Offset(20.6, 20.6), const Offset(26, 26), stroke);
        break;
      default:
        // Космический кристалл-ключ (default `key`, `model3d`, etc.)
        final hex = Path()
          ..moveTo(18, 6.5)
          ..lineTo(27.5, 12)
          ..lineTo(27.5, 24)
          ..lineTo(18, 29.5)
          ..lineTo(8.5, 24)
          ..lineTo(8.5, 12)
          ..close();
        canvas.drawPath(hex, fill);
        canvas.drawPath(hex, stroke);
        final inner = Path()
          ..moveTo(18, 13.2)
          ..lineTo(22.8, 18)
          ..lineTo(18, 22.8)
          ..lineTo(13.2, 18)
          ..close();
        canvas.drawPath(inner, stroke);
        canvas.drawCircle(const Offset(18, 18), 1.4, dot);
        break;
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _VaultFileHudPainter old) =>
      old.typeId != typeId || old.color != color;
}

/// Космическая HUD-иконка категории/группы (18×18, `.grp-ico`).
class VaultGroupHudIcon extends StatelessWidget {
  final String iconId;
  final Color color;
  final double size;

  const VaultGroupHudIcon({
    super.key,
    required this.iconId,
    required this.color,
    this.size = 18,
  });

  static IconData _iconFor(String id) {
    switch (id) {
      case 'all':
        return Icons.auto_awesome_rounded;
      case 'none':
        return Icons.crop_square_rounded;
      case 'passports':
        return Icons.badge_outlined;
      case 'contracts':
        return Icons.description_outlined;
      case 'medicine':
        return Icons.medical_services_outlined;
      case 'finance':
        return Icons.credit_card_outlined;
      case 'home':
        return Icons.home_outlined;
      case 'auto':
        return Icons.directions_car_outlined;
      case 'travel':
        return Icons.flight_takeoff_rounded;
      case 'work':
        return Icons.work_outline_rounded;
      case 'study':
        return Icons.school_outlined;
      case 'family':
        return Icons.favorite_border_rounded;
      case 'pets':
        return Icons.pets_rounded;
      case 'tech':
        return Icons.memory_rounded;
      case 'taxes':
        return Icons.receipt_long_outlined;
      case 'insurance':
        return Icons.verified_user_outlined;
      case 'invest':
        return Icons.trending_up_rounded;
      case 'projects':
        return Icons.lightbulb_outline_rounded;
      case 'servers':
        return Icons.dns_outlined;
      case 'photos':
        return Icons.photo_camera_outlined;
      case 'books':
        return Icons.menu_book_outlined;
      case 'recipes':
        return Icons.restaurant_outlined;
      case 'sport':
        return Icons.monitor_heart_outlined;
      case 'gifts':
        return Icons.card_giftcard_outlined;
      case 'secret':
        return Icons.shield_outlined;
      default:
        return Icons.folder_outlined;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size + 6,
      height: size + 6,
      decoration: BoxDecoration(
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(6),
          topRight: Radius.circular(3),
          bottomLeft: Radius.circular(6),
          bottomRight: Radius.circular(6),
        ),
        color: color.withValues(alpha: 0.12),
        border: Border.all(color: color.withValues(alpha: 0.28), width: 0.9),
      ),
      child: Icon(_iconFor(iconId), size: size * 0.80, color: color),
    );
  }
}

/// Пикер космической HUD-иконки категории (`.vg-pick`).
class VaultGroupIconPicker extends StatelessWidget {
  final String value;
  final Color color;
  final ValueChanged<String> onChanged;

  const VaultGroupIconPicker({
    super.key,
    required this.value,
    required this.color,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final opts = [
      const VaultGroupIconMeta(id: '', name: 'Без значка', color: 'lilac'),
      ...kPickableVaultGroupIcons,
    ];

    return ConstrainedBox(
      constraints: const BoxConstraints(maxHeight: 168),
      child: SingleChildScrollView(
        child: Wrap(
          spacing: 6,
          runSpacing: 6,
          children: opts.map((meta) {
            final selected = value == meta.id;
            return Tooltip(
              message: meta.name,
              child: InkWell(
                borderRadius: BorderRadius.circular(9),
                onTap: () => onChanged(meta.id),
                child: Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(9),
                    color: selected
                        ? color.withValues(alpha: 0.18)
                        : ext.surface2,
                    border: Border.all(
                      color: selected ? color : ext.line,
                      width: selected ? 1.4 : 1,
                    ),
                  ),
                  child: VaultGroupHudIcon(
                    iconId: meta.id.isEmpty ? 'none' : meta.id,
                    color: selected ? color : ext.ink2,
                    size: 16,
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }
}
