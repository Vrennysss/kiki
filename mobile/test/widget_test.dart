import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kiki_mobile/api/kiki_api.dart';
import 'package:kiki_mobile/models/models.dart';
import 'package:kiki_mobile/screens/login_screen.dart';
import 'package:kiki_mobile/state/app_state.dart';
import 'package:kiki_mobile/theme/kiki_theme.dart';
import 'package:kiki_mobile/utils/regular_logic.dart';
import 'package:kiki_mobile/widgets/kiki_controls.dart';
import 'package:kiki_mobile/widgets/kiki_mascot.dart';
import 'package:kiki_mobile/widgets/led_progress.dart';
import 'package:kiki_mobile/widgets/vault_icons.dart';

class _FailingLoginApi extends KikiApi {
  final KikiApiException errorToThrow;

  _FailingLoginApi(this.errorToThrow);

  @override
  Future<AuthTokenResult> login({
    required String email,
    required String password,
    String deviceName = 'Android',
  }) async {
    throw errorToThrow;
  }
}

Widget _wrapWithTheme(Widget child, {bool isDark = true}) {
  return MaterialApp(
    theme: KikiTheme.build(
      isDark: isDark,
      paletteId: KikiPaletteId.oled,
      dotMatrix: DotMatrixMode.high,
    ),
    home: Scaffold(body: child),
  );
}

void main() {
  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  group('LedProgress', () {
    testWidgets('renders 20 discrete LED segments and accurate lit count', (tester) async {
      const widget = LedProgress(
        completed: 5,
        total: 10,
        label: 'Прогресс дня',
      );
      expect(widget.litSegments, 10);

      await tester.pumpWidget(_wrapWithTheme(const Padding(
        padding: EdgeInsets.all(16),
        child: widget,
      )));

      for (int i = 0; i < 20; i++) {
        expect(find.byKey(ValueKey<String>('led_segment_$i')), findsOneWidget);
      }
      expect(find.text('5/10 · 50%'), findsOneWidget);
      expect(find.text('Прогресс дня'), findsOneWidget);
    });

    test('computes edge values cleanly', () {
      expect(const LedProgress(completed: 0, total: 0).litSegments, 0);
      expect(const LedProgress(completed: 3, total: 3).litSegments, 20);
      expect(const LedProgress(completed: 1, total: 4).litSegments, 5);
    });
  });

  group('KikiControls & Theme', () {
    testWidgets('KikiSegControl switches options in Soft Dusk and Calm Cosmos', (tester) async {
      String current = 'all';
      await tester.pumpWidget(
        _wrapWithTheme(
          StatefulBuilder(
            builder: (ctx, setState) => KikiSegControl<String>(
              value: current,
              onChanged: (v) => setState(() => current = v),
              options: const [
                KikiSegOption(value: 'all', label: 'Все'),
                KikiSegOption(value: 'mine', label: 'Личные', count: 3),
              ],
            ),
          ),
          isDark: false,
        ),
      );

      expect(find.text('Все'), findsOneWidget);
      expect(find.text('Личные'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);

      await tester.tap(find.text('Личные'));
      await tester.pump();
      expect(current, 'mine');
    });

    testWidgets('VaultFileSlot detects cosmic types and renders cleanly', (tester) async {
      final (pdfMeta, pdfTag) = detectVaultFileType('contract_2027.pdf');
      expect(pdfMeta.id, 'pdf');
      expect(pdfTag, 'PDF');

      final (codeMeta, codeTag) = detectVaultFileType('app.dart');
      expect(codeMeta.id, 'code');
      expect(codeTag, 'DART');

      await tester.pumpWidget(
        _wrapWithTheme(
          const Row(
            children: [
              VaultFileSlot(filename: 'scan.png'),
              VaultFileSlot(filename: 'archive.zip'),
              VaultGroupHudIcon(iconId: 'passports', color: Color(0xFF38BDF8)),
            ],
          ),
        ),
      );
      expect(find.byType(VaultFileSlot), findsNWidgets(2));
      expect(find.byType(VaultGroupHudIcon), findsOneWidget);
    });

    test('regular logic calculates interval, weekly, overdue and labels', () {
      final dailyTask = const TaskItem(
        id: 1,
        listId: 10,
        title: 'Витамины',
        done: false,
        date: '2026-12-01',
        occurrence: '2026-12-30',
        repeat: {'type': 'interval', 'every': 1, 'days': <int>[], 'until': null},
      );

      expect(repeatOccursOn(dailyTask.repeat!, dailyTask.date!, '2027-01-01'), isTrue);
      expect(repeatCompactLabel(dailyTask.repeat!), '1д');

      final overdue = overdueRegularHits([dailyTask], '2027-01-01');
      expect(overdue.length, 1);
      expect(overdue.first.daysOverdue, 2);
      expect(pluralOverdue(overdue.length), '1 просрочена');

      final upcoming = nextRegularHits([dailyTask], '2027-01-01', count: 3);
      expect(upcoming.length, 3);
      expect(upcoming.first.date, '2027-01-01');
    });
  });

  group('KikiMascot', () {
    testWidgets('renders, responds to closeEyes and tap wink without errors', (tester) async {
      bool tapped = false;
      await tester.pumpWidget(
        _wrapWithTheme(
          Center(
            child: KikiMascot(
              size: 100,
              closeEyes: false,
              onTap: () => tapped = true,
            ),
          ),
        ),
      );

      expect(find.byType(KikiMascot), findsOneWidget);
      await tester.tap(find.byType(KikiMascot));
      await tester.pump(const Duration(milliseconds: 200));
      expect(tapped, isTrue);

      await tester.pumpWidget(
        _wrapWithTheme(
          const Center(
            child: KikiMascot(size: 100, closeEyes: true),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 500));

      final mascot = tester.widget<KikiMascot>(find.byType(KikiMascot));
      expect(mascot.closeEyes, isTrue);
    });
  });

  group('LoginScreen', () {
    testWidgets('closes KIKI eyes on password focus and validates inputs', (tester) async {
      final api = _FailingLoginApi(
        const KikiApiException(
          'На сервере ещё не включён мобильный вход (/api/auth/token/).',
          statusCode: 404,
          isTokenEndpointMissing: true,
        ),
      );
      final appState = AppState(
        api: api,
        initialStatus: AuthStatus.unauthenticated,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: KikiTheme.build(
            isDark: true,
            paletteId: KikiPaletteId.oled,
            dotMatrix: DotMatrixMode.high,
          ),
          home: LoginScreen(appState: appState),
        ),
      );

      expect(find.text('KIKI'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('login_email_field')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('login_password_field')), findsOneWidget);
      expect(find.text('Войти'), findsOneWidget);

      KikiMascot mascot = tester.widget<KikiMascot>(
        find.byKey(const ValueKey<String>('login_kiki_mascot')),
      );
      expect(mascot.closeEyes, isFalse);

      await tester.tap(find.byKey(const ValueKey<String>('login_password_field')));
      await tester.pump();
      mascot = tester.widget<KikiMascot>(
        find.byKey(const ValueKey<String>('login_kiki_mascot')),
      );
      expect(mascot.closeEyes, isTrue);

      await tester.tap(find.byKey(const ValueKey<String>('login_submit_button')));
      await tester.pump();
      expect(find.text('Введите email'), findsOneWidget);
      expect(find.text('Введите пароль'), findsOneWidget);

      await tester.enterText(
        find.byKey(const ValueKey<String>('login_email_field')),
        'user@kiki.app',
      );
      await tester.enterText(
        find.byKey(const ValueKey<String>('login_password_field')),
        'secret123',
      );
      await tester.tap(find.byKey(const ValueKey<String>('login_submit_button')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));

      expect(find.byKey(const ValueKey<String>('login_error_box')), findsOneWidget);
      expect(
        find.textContaining('/api/auth/token/'),
        findsOneWidget,
      );
    });
  });
}
