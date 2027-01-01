import 'package:material_ui/material_ui.dart';

import 'kiki_mascot.dart';

/// Единое центрированное модальное окно KIKI в стиле веб-версии с маскотом KIKI.
Future<T?> showKikiModal<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  double maxWidth = 640,
  bool showMascot = true,
}) {
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Закрыть',
    barrierColor: Colors.black.withValues(alpha: 0.62),
    transitionDuration: const Duration(milliseconds: 180),
    pageBuilder: (ctx, _, _) {
      final media = MediaQuery.of(ctx);
      return AnimatedPadding(
        duration: const Duration(milliseconds: 140),
        curve: Curves.easeOut,
        padding: EdgeInsets.only(bottom: media.viewInsets.bottom),
        child: Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: maxWidth,
              maxHeight: media.size.height * 0.90,
            ),
            child: Material(
              type: MaterialType.transparency,
              child: showMascot
                  ? Stack(
                      clipBehavior: Clip.none,
                      children: [
                        builder(ctx),
                        const Positioned(
                          top: -12,
                          right: 18,
                          child: IgnorePointer(
                            child: KikiMascot(size: 52),
                          ),
                        ),
                      ],
                    )
                  : builder(ctx),
            ),
          ),
        ),
      );
    },
    transitionBuilder: (ctx, anim, _, child) {
      final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
      return FadeTransition(
        opacity: curved,
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.96, end: 1.0).animate(curved),
          child: child,
        ),
      );
    },
  );
}
