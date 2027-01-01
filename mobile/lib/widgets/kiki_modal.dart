import 'package:material_ui/material_ui.dart';

/// Единое центрированное модальное окно KIKI (вместо нижнего BottomSheet).
Future<T?> showKikiModal<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  double maxWidth = 640,
}) {
  return showDialog<T>(
    context: context,
    barrierColor: Colors.black.withValues(alpha: 0.62),
    builder: (ctx) {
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
              child: builder(ctx),
            ),
          ),
        ),
      );
    },
  );
}
