import 'package:material_ui/material_ui.dart';

import '../api/kiki_api.dart';
import '../state/app_state.dart';
import '../theme/kiki_theme.dart';
import '../widgets/dot_card.dart';
import '../widgets/dot_matrix_bg.dart';
import '../widgets/kiki_mascot.dart';

class LoginScreen extends StatefulWidget {
  final AppState appState;

  const LoginScreen({
    super.key,
    required this.appState,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();

  bool _passwordFocused = false;
  bool _obscurePassword = true;
  bool _submitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _passwordFocus.addListener(_onPasswordFocusChanged);
  }

  void _onPasswordFocusChanged() {
    if (!mounted) return;
    if (_passwordFocused != _passwordFocus.hasFocus) {
      setState(() => _passwordFocused = _passwordFocus.hasFocus);
    }
  }

  @override
  void dispose() {
    _passwordFocus.removeListener(_onPasswordFocusChanged);
    _emailController.dispose();
    _passwordController.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    setState(() => _errorMessage = null);

    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    FocusScope.of(context).unfocus();
    setState(() => _submitting = true);

    try {
      await widget.appState.login(
        _emailController.text.trim(),
        _passwordController.text,
      );
    } on KikiApiException catch (e) {
      if (!mounted) return;
      setState(() => _errorMessage = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _errorMessage = 'Не удалось войти. Проверьте подключение.');
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final ext = KikiThemeExt.of(context);
    final accent = ext.isDark ? ext.palette.c1 : ext.palette.c2;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: DotMatrixBg(
        child: SafeArea(
          child: Stack(
            children: [
              Positioned(
                top: 12,
                right: 16,
                child: IconButton.outlined(
                  tooltip: ext.isDark ? 'Светлая тема' : 'OLED-тема',
                  onPressed: widget.appState.toggleTheme,
                  icon: Icon(
                    ext.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                    color: accent,
                    size: 20,
                  ),
                  style: IconButton.styleFrom(
                    side: BorderSide(color: ext.line),
                    backgroundColor: ext.surface.withValues(alpha: 0.7),
                  ),
                ),
              ),
              Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 32),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 420),
                    child: DotCard(
                      accentColor: accent,
                      padding: const EdgeInsets.fromLTRB(24, 28, 24, 24),
                      borderRadius: 24,
                      child: AutofillGroup(
                        child: Form(
                          key: _formKey,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Center(
                                child: KikiMascot(
                                  key: const ValueKey<String>('login_kiki_mascot'),
                                  size: 118,
                                  closeEyes: _passwordFocused,
                                ),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                'KIKI',
                                textAlign: TextAlign.center,
                                style: KikiTheme.displayStyle(
                                  fontSize: 34,
                                  color: ext.ink,
                                  letterSpacing: 2.2,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Семейный космос дел и планов',
                                textAlign: TextAlign.center,
                                style: KikiTheme.monoStyle(
                                  fontSize: 12.5,
                                  color: ext.ink2,
                                ),
                              ),
                              const SizedBox(height: 24),
                              TextFormField(
                                key: const ValueKey<String>('login_email_field'),
                                controller: _emailController,
                                focusNode: _emailFocus,
                                keyboardType: TextInputType.emailAddress,
                                autofillHints: const [AutofillHints.email],
                                textInputAction: TextInputAction.next,
                                enabled: !_submitting,
                                decoration: const InputDecoration(
                                  labelText: 'Email',
                                  hintText: 'you@example.com',
                                  prefixIcon: Icon(Icons.alternate_email_rounded, size: 18),
                                ),
                                validator: (value) {
                                  final v = value?.trim() ?? '';
                                  if (v.isEmpty) return 'Введите email';
                                  if (!v.contains('@')) return 'Некорректный email';
                                  return null;
                                },
                                onFieldSubmitted: (_) => _passwordFocus.requestFocus(),
                              ),
                              const SizedBox(height: 14),
                              TextFormField(
                                key: const ValueKey<String>('login_password_field'),
                                controller: _passwordController,
                                focusNode: _passwordFocus,
                                obscureText: _obscurePassword,
                                autofillHints: const [AutofillHints.password],
                                textInputAction: TextInputAction.done,
                                enabled: !_submitting,
                                decoration: InputDecoration(
                                  labelText: 'Пароль',
                                  prefixIcon: const Icon(Icons.lock_outline_rounded, size: 18),
                                  suffixIcon: IconButton(
                                    tooltip: _obscurePassword ? 'Показать' : 'Скрыть',
                                    onPressed: () => setState(
                                      () => _obscurePassword = !_obscurePassword,
                                    ),
                                    icon: Icon(
                                      _obscurePassword
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                      size: 18,
                                    ),
                                  ),
                                ),
                                validator: (value) {
                                  if ((value ?? '').isEmpty) {
                                    return 'Введите пароль';
                                  }
                                  return null;
                                },
                                onFieldSubmitted: (_) => _submit(),
                              ),
                              if (_errorMessage != null) ...[
                                const SizedBox(height: 14),
                                Container(
                                  key: const ValueKey<String>('login_error_box'),
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: ext.danger.withValues(alpha: 0.14),
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: ext.danger.withValues(alpha: 0.45),
                                    ),
                                  ),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Icon(
                                        Icons.error_outline_rounded,
                                        color: ext.danger,
                                        size: 18,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          _errorMessage!,
                                          style: KikiTheme.monoStyle(
                                            fontSize: 12,
                                            color: ext.danger,
                                            height: 1.4,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                              const SizedBox(height: 20),
                              SizedBox(
                                height: 48,
                                child: FilledButton(
                                  key: const ValueKey<String>('login_submit_button'),
                                  onPressed: _submitting ? null : _submit,
                                  child: _submitting
                                      ? SizedBox(
                                          width: 20,
                                          height: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2.2,
                                            color: Theme.of(context).colorScheme.onPrimary,
                                          ),
                                        )
                                      : const Text('Войти'),
                                ),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                'kiki.orwell-1.ru',
                                textAlign: TextAlign.center,
                                style: KikiTheme.monoStyle(
                                  fontSize: 11,
                                  color: ext.ink2.withValues(alpha: 0.7),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}