import 'package:material_ui/material_ui.dart';

import 'screens/app_shell.dart';
import 'screens/login_screen.dart';
import 'state/app_state.dart';
import 'theme/kiki_theme.dart';
import 'widgets/dot_matrix_bg.dart';
import 'widgets/kiki_mascot.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final appState = AppState();
  appState.bootstrap();
  runApp(KikiApp(appState: appState));
}

class KikiApp extends StatelessWidget {
  final AppState appState;

  const KikiApp({
    super.key,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        final theme = KikiTheme.build(
          isDark: appState.isDark,
          paletteId: appState.paletteId,
          dotMatrix: appState.dotMatrix,
        );

        return MaterialApp(
          title: 'KIKI',
          debugShowCheckedModeBanner: false,
          theme: theme,
          home: switch (appState.authStatus) {
            AuthStatus.loading => const _SplashScreen(),
            AuthStatus.unauthenticated => LoginScreen(appState: appState),
            AuthStatus.authenticated => AppShell(appState: appState),
          },
        );
      },
    );
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: DotMatrixBg(
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const KikiMascot(size: 112),
              const SizedBox(height: 16),
              Text(
                'KIKI',
                style: KikiTheme.displayStyle(
                  fontSize: 32,
                  color: ext.ink,
                  letterSpacing: 2.2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}