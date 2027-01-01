import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/kiki_api.dart';
import '../models/models.dart';
import '../theme/kiki_theme.dart';

enum AuthStatus { loading, unauthenticated, authenticated }

class AppState extends ChangeNotifier {
  static const _tokenKey = 'kiki_auth_token';
  static const _darkKey = 'kiki_is_dark';
  static const _paletteKey = 'kiki_palette';
  static const _dotMatrixKey = 'kiki_dot_matrix';

  final KikiApi api;
  final FlutterSecureStorage _secureStorage;

  AuthStatus _authStatus = AuthStatus.loading;
  KikiUser? _user;
  bool _isDark = true;
  KikiPaletteId _paletteId = KikiPaletteId.oled;
  DotMatrixMode _dotMatrix = DotMatrixMode.high;

  int _activeTab = 0;
  int? _pendingListId;
  int _listsVersion = 0;

  AppState({
    KikiApi? api,
    FlutterSecureStorage? secureStorage,
    AuthStatus initialStatus = AuthStatus.loading,
  })  : api = api ?? KikiApi(),
        _secureStorage = secureStorage ?? const FlutterSecureStorage(),
        _authStatus = initialStatus {
    this.api.onUnauthorized = _handleUnauthorized;
  }

  AuthStatus get authStatus => _authStatus;
  KikiUser? get user => _user;
  bool get isDark => _isDark;
  KikiPaletteId get paletteId => _paletteId;
  KikiPalette get palette =>
      kKikiPalettes[_paletteId] ?? kKikiPalettes[KikiPaletteId.oled]!;
  DotMatrixMode get dotMatrix => _dotMatrix;
  int get activeTab => _activeTab;
  int? get pendingListId => _pendingListId;
  int get listsVersion => _listsVersion;

  Future<void> bootstrap() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _isDark = prefs.getBool(_darkKey) ?? true;
      _paletteId = parsePaletteId(prefs.getString(_paletteKey));
      _dotMatrix = parseDotMatrixMode(prefs.getString(_dotMatrixKey));
    } catch (_) {
      // Используем значения по умолчанию.
    }

    String? savedToken;
    try {
      savedToken = await _secureStorage.read(key: _tokenKey);
    } catch (_) {
      savedToken = null;
    }

    if (savedToken == null || savedToken.isEmpty) {
      _authStatus = AuthStatus.unauthenticated;
      notifyListeners();
      return;
    }

    api.setToken(savedToken);
    try {
      _user = await api.getMe();
      _authStatus = AuthStatus.authenticated;
    } on KikiApiException catch (e) {
      if (e.statusCode == 401 || e.statusCode == 403) {
        await _clearToken();
        _authStatus = AuthStatus.unauthenticated;
      } else {
        // Нет сети или временная ошибка сервера — отправляем на вход с чистым состоянием,
        // чтобы пользователь не завис на вечной загрузке.
        _authStatus = AuthStatus.unauthenticated;
      }
    } catch (_) {
      _authStatus = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<void> login(String email, String password) async {
    final result = await api.login(email: email, password: password);
    try {
      await _secureStorage.write(key: _tokenKey, value: result.token);
    } catch (_) {}
    _user = result.user;
    _authStatus = AuthStatus.authenticated;
    _activeTab = 0;
    notifyListeners();
  }

  Future<void> logout() async {
    await api.logout();
    await _clearToken();
    _user = null;
    _authStatus = AuthStatus.unauthenticated;
    _activeTab = 0;
    _pendingListId = null;
    notifyListeners();
  }

  void _handleUnauthorized() {
    _clearToken();
    _user = null;
    _authStatus = AuthStatus.unauthenticated;
    notifyListeners();
  }

  Future<void> _clearToken() async {
    api.setToken(null);
    try {
      await _secureStorage.delete(key: _tokenKey);
    } catch (_) {}
  }

  Future<void> toggleTheme() async {
    _isDark = !_isDark;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_darkKey, _isDark);
    } catch (_) {}
  }

  Future<void> setPalette(KikiPaletteId id) async {
    if (_paletteId == id) return;
    _paletteId = id;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_paletteKey, id.name);
    } catch (_) {}
  }

  Future<void> setDotMatrix(DotMatrixMode mode) async {
    if (_dotMatrix == mode) return;
    _dotMatrix = mode;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_dotMatrixKey, mode.name);
    } catch (_) {}
  }

  void setTab(int index) {
    if (_activeTab == index) return;
    _activeTab = index;
    notifyListeners();
  }

  void openList(int listId) {
    _pendingListId = listId;
    _activeTab = 1;
    notifyListeners();
  }

  int? consumePendingListId() {
    final id = _pendingListId;
    _pendingListId = null;
    return id;
  }

  Future<void> updateProfileName(String displayName) async {
    final updated = await api.updateMe(displayName: displayName);
    _user = updated;
    notifyListeners();
  }

  void notifyDataChanged() {
    _listsVersion++;
    notifyListeners();
  }
}