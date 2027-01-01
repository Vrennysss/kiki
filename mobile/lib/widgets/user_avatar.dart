import 'package:material_ui/material_ui.dart';

import '../api/kiki_api.dart';
import '../models/models.dart';
import '../theme/kiki_theme.dart';

/// Аватар пользователя KIKI с загрузкой реального изображения с сервера
/// (с Bearer-авторизацией) и фолбэком в инициал.
class KikiUserAvatar extends StatelessWidget {
  final KikiUser? user;
  final KikiApi api;
  final double size;
  final bool octagon;
  final bool activeBorder;
  final VoidCallback? onTap;
  final String? tooltip;

  const KikiUserAvatar({
    super.key,
    required this.user,
    required this.api,
    this.size = 44,
    this.octagon = true,
    this.activeBorder = false,
    this.onTap,
    this.tooltip,
  });

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final name = user?.displayName.trim() ?? '';
    final initial = name.isNotEmpty ? name.characters.first.toUpperCase() : 'K';
    final resolvedUrl = api.resolveUrl(user?.avatar);
    final headers = api.authHeaders;
    final borderWidth = activeBorder ? 2.5 : 2.0;
    final innerSize = (size - borderWidth * 2).clamp(16.0, size);

    final fallback = Text(
      initial,
      style: KikiTheme.displayStyle(
        fontSize: (size * 0.40).clamp(14.0, 32.0),
        color: const Color(0xFF2B2542),
      ),
    );

    final innerContent = Container(
      width: innerSize,
      height: innerSize,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color.lerp(ext.palette.c1, Colors.white, 0.25)!,
            ext.palette.c1,
          ],
        ),
      ),
      alignment: Alignment.center,
      child: resolvedUrl != null
          ? Image.network(
              resolvedUrl,
              headers: headers,
              fit: BoxFit.cover,
              width: innerSize,
              height: innerSize,
              cacheWidth: (innerSize * MediaQuery.devicePixelRatioOf(context))
                  .round()
                  .clamp(32, 256),
              gaplessPlayback: true,
              errorBuilder: (_, _, _) => fallback,
            )
          : fallback,
    );

    final framed = Container(
      width: size,
      height: size,
      padding: EdgeInsets.all(borderWidth),
      decoration: BoxDecoration(
        shape: octagon ? BoxShape.rectangle : BoxShape.circle,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: activeBorder ? [ext.kh, ext.o1] : [ext.o1, ext.o2],
        ),
      ),
      child: octagon
          ? ClipPath(
              clipper: const KikiOctagonClipper(),
              child: innerContent,
            )
          : ClipOval(child: innerContent),
    );

    Widget result = octagon
        ? ClipPath(
            clipper: const KikiOctagonClipper(),
            child: framed,
          )
        : framed;

    if (onTap != null) {
      result = GestureDetector(
        onTap: onTap,
        child: result,
      );
    }

    if (tooltip != null && tooltip!.isNotEmpty) {
      result = Tooltip(message: tooltip!, child: result);
    }

    return result;
  }
}

class KikiOctagonClipper extends CustomClipper<Path> {
  const KikiOctagonClipper();

  @override
  Path getClip(Size size) {
    final w = size.width;
    final h = size.height;
    return Path()
      ..moveTo(w * 0.28, 0)
      ..lineTo(w * 0.72, 0)
      ..lineTo(w, h * 0.28)
      ..lineTo(w, h * 0.72)
      ..lineTo(w * 0.72, h)
      ..lineTo(w * 0.28, h)
      ..lineTo(0, h * 0.72)
      ..lineTo(0, h * 0.28)
      ..close();
  }

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}
