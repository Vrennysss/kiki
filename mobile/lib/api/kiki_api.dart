import 'package:dio/dio.dart';

import '../models/models.dart';

class KikiApiException implements Exception {
  final String message;
  final int? statusCode;
  final bool isTokenEndpointMissing;

  const KikiApiException(
    this.message, {
    this.statusCode,
    this.isTokenEndpointMissing = false,
  });

  @override
  String toString() => message;
}

class KikiApi {
  static const String defaultBaseUrl = 'https://kiki.orwell-1.ru/api';

  final Dio _dio;
  String? _token;
  void Function()? onUnauthorized;

  KikiApi({
    String baseUrl = defaultBaseUrl,
    Dio? dio,
    this.onUnauthorized,
  }) : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: baseUrl,
                connectTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 15),
                sendTimeout: const Duration(seconds: 15),
                headers: const {
                  'Accept': 'application/json',
                  'Content-Type': 'application/json',
                },
              ),
            ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final t = _token;
          if (t != null && t.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $t';
          }
          handler.next(options);
        },
        onError: (err, handler) {
          final status = err.response?.statusCode;
          final path = err.requestOptions.path;
          final isAuthPost =
              path.contains('/auth/token') && err.requestOptions.method == 'POST';
          if (status == 401 && !isAuthPost && _token != null) {
            _token = null;
            onUnauthorized?.call();
          }
          handler.next(err);
        },
      ),
    );
  }

  String? get token => _token;

  String get baseUrl => _dio.options.baseUrl;

  Map<String, String>? get authHeaders {
    final t = _token;
    if (t == null || t.isEmpty) return null;
    return {'Authorization': 'Bearer $t'};
  }

  /// Превращает относительный путь (например `/api/users/1/avatar/?v=2`) в полный URL.
  String? resolveUrl(String? path) {
    if (path == null) return null;
    final trimmed = path.trim();
    if (trimmed.isEmpty) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    final uri = Uri.tryParse(baseUrl);
    if (uri == null || !uri.hasScheme) return null;
    final origin = '${uri.scheme}://${uri.host}${uri.hasPort ? ':${uri.port}' : ''}';
    return trimmed.startsWith('/') ? '$origin$trimmed' : '$origin/$trimmed';
  }

  void setToken(String? value) {
    _token = (value != null && value.trim().isNotEmpty) ? value.trim() : null;
  }

  KikiApiException _mapError(Object error, {bool isLogin = false}) {
    if (error is KikiApiException) return error;
    if (error is DioException) {
      final status = error.response?.statusCode;
      final data = error.response?.data;

      if (isLogin && (status == 404 || status == 405)) {
        return KikiApiException(
          'На сервере ещё не включён мобильный вход (/api/auth/token/). '
          'Обновите бэкенд KIKI и попробуйте снова.',
          statusCode: status,
          isTokenEndpointMissing: true,
        );
      }

      final detail = _extractDetail(data);
      if (detail != null && detail.isNotEmpty) {
        return KikiApiException(detail, statusCode: status);
      }

      if (status == 401 || (isLogin && status == 400)) {
        return KikiApiException(
          isLogin ? 'Неверная почта или пароль' : 'Сессия истекла. Войдите снова.',
          statusCode: status,
        );
      }
      if (status == 403) {
        return KikiApiException('Нет доступа к этому действию', statusCode: status);
      }
      if (status == 429) {
        return KikiApiException(
          'Слишком много запросов. Подождите немного и попробуйте снова.',
          statusCode: status,
        );
      }
      if (status != null && status >= 500) {
        return KikiApiException(
          'Ошибка сервера KIKI ($status). Попробуйте позже.',
          statusCode: status,
        );
      }

      switch (error.type) {
        case DioExceptionType.connectionTimeout:
        case DioExceptionType.sendTimeout:
        case DioExceptionType.receiveTimeout:
          return const KikiApiException(
            'Сервер KIKI не отвечает (таймаут 15 сек). Проверьте соединение.',
          );
        case DioExceptionType.connectionError:
          return const KikiApiException(
            'Нет подключения к серверу kiki.orwell-1.ru.',
          );
        default:
          return const KikiApiException('Не удалось выполнить запрос к серверу.');
      }
    }
    return const KikiApiException('Произошла непредвиденная ошибка.');
  }

  String? _extractDetail(dynamic data) {
    if (data is Map) {
      final d = data['detail'];
      if (d is String && d.trim().isNotEmpty) return d.trim();
      for (final value in data.values) {
        if (value is List && value.isNotEmpty && value.first is String) {
          return (value.first as String).trim();
        }
        if (value is String && value.trim().isNotEmpty) {
          return value.trim();
        }
      }
    }
    return null;
  }

  Future<AuthTokenResult> login({
    required String email,
    required String password,
    String deviceName = 'Android',
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/auth/token/',
        data: {
          'email': email.trim(),
          'password': password,
          'device_name': deviceName,
        },
      );
      final body = res.data;
      if (body == null || body['token'] == null) {
        throw const KikiApiException('Сервер вернул пустой ответ при входе.');
      }
      final result = AuthTokenResult.fromJson(body);
      setToken(result.token);
      return result;
    } catch (e) {
      throw _mapError(e, isLogin: true);
    }
  }

  Future<void> logout() async {
    try {
      if (_token != null) {
        await _dio.delete<void>('/auth/token/');
      }
    } catch (_) {
      // Локальный выход должен сработать всегда, даже без сети.
    } finally {
      _token = null;
    }
  }

  Future<KikiUser> updateMe({required String displayName}) async {
    try {
      final res = await _dio.patch<Map<String, dynamic>>(
        '/auth/me/',
        data: {'display_name': displayName.trim()},
      );
      return KikiUser.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<KikiUser> getMe() async {
    try {
      final res = await _dio.get<Map<String, dynamic>>('/auth/me/');
      return KikiUser.fromJson(res.data ?? const {});
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) {
        try {
          final fallback = await _dio.get<Map<String, dynamic>>('/auth/me');
          return KikiUser.fromJson(fallback.data ?? const {});
        } catch (inner) {
          throw _mapError(inner);
        }
      }
      throw _mapError(e);
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TodayResponse> getToday(String dateYmd) async {
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        '/today/',
        queryParameters: {'date': dateYmd},
      );
      return TodayResponse.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  // ---------------------------------------------------------------- Календарь

  Future<List<CalEvent>> getEvents({
    required DateTime from,
    required DateTime to,
  }) async {
    try {
      final res = await _dio.get<List<dynamic>>(
        '/events/',
        queryParameters: {
          'from': from.toUtc().toIso8601String(),
          'to': to.toUtc().toIso8601String(),
        },
      );
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(CalEvent.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<KikiCalendar>> getCalendars() async {
    try {
      final res = await _dio.get<List<dynamic>>('/calendars/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(KikiCalendar.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<KikiCalendar> patchCalendarVisible(int calendarId, bool visible) async {
    try {
      final res = await _dio.patch<Map<String, dynamic>>(
        '/calendars/$calendarId/',
        data: {'visible': visible},
      );
      return KikiCalendar.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<CalEvent> createEvent(
    int calendarId, {
    required String title,
    required DateTime startsAt,
    required DateTime endsAt,
    bool allDay = false,
    String location = '',
    String note = '',
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/calendars/$calendarId/events/',
        data: {
          'title': title.trim(),
          'starts_at': startsAt.toUtc().toIso8601String(),
          'ends_at': endsAt.toUtc().toIso8601String(),
          'all_day': allDay,
          'location': location.trim(),
          'note': note.trim(),
        },
      );
      return CalEvent.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<CalEvent> patchEvent(
    int eventId, {
    String? title,
    DateTime? startsAt,
    DateTime? endsAt,
    bool? allDay,
    String? location,
    String? note,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (title != null) payload['title'] = title.trim();
      if (startsAt != null) payload['starts_at'] = startsAt.toUtc().toIso8601String();
      if (endsAt != null) payload['ends_at'] = endsAt.toUtc().toIso8601String();
      if (allDay != null) payload['all_day'] = allDay;
      if (location != null) payload['location'] = location.trim();
      if (note != null) payload['note'] = note.trim();
      final res = await _dio.patch<Map<String, dynamic>>(
        '/events/$eventId/',
        data: payload,
      );
      return CalEvent.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteEvent(int eventId) async {
    try {
      await _dio.delete<void>('/events/$eventId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<KikiCalendar> createCalendar({
    required String name,
    required String color,
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/calendars/',
        data: {'name': name.trim(), 'color': color},
      );
      return KikiCalendar.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<KikiCalendar> patchCalendar(
    int calendarId, {
    String? name,
    String? color,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (name != null) payload['name'] = name.trim();
      if (color != null) payload['color'] = color;
      final res = await _dio.patch<Map<String, dynamic>>(
        '/calendars/$calendarId/',
        data: payload,
      );
      return KikiCalendar.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteCalendar(int calendarId) async {
    try {
      await _dio.delete<void>('/calendars/$calendarId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<Map<String, Map<String, dynamic>>> getYearSummary({
    required String fromYmd,
    required String toYmd,
  }) async {
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        '/events/summary/',
        queryParameters: {'from': fromYmd, 'to': toYmd},
      );
      final raw = res.data?['days'] as Map<String, dynamic>? ?? const {};
      return raw.map(
        (k, v) => MapEntry(k, v is Map<String, dynamic> ? v : const <String, dynamic>{}),
      );
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<DeadlinesResponse> getDeadlines({
    required String fromYmd,
    required String toYmd,
  }) async {
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        '/deadlines/',
        queryParameters: {'from': fromYmd, 'to': toYmd},
      );
      final data = res.data ?? const <String, dynamic>{};
      final rawLists = data['lists'] as List<dynamic>? ?? const [];
      final rawTasks = data['tasks'] as List<dynamic>? ?? const [];
      return DeadlinesResponse(
        lists: rawLists.whereType<Map<String, dynamic>>().map(DeadlineList.fromJson).toList(),
        tasks: rawTasks.whereType<Map<String, dynamic>>().map(DeadlineTask.fromJson).toList(),
      );
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<BirthdayItem> createBirthday({
    required String name,
    required int day,
    required int month,
    int? year,
    String note = '',
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/birthdays/',
        data: {
          'name': name.trim(),
          'day': day,
          'month': month,
          'year': year,
          'note': note.trim(),
        },
      );
      return BirthdayItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteBirthday(int birthdayId) async {
    try {
      await _dio.delete<void>('/birthdays/$birthdayId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<BirthdayItem>> getBirthdays() async {
    try {
      final res = await _dio.get<List<dynamic>>('/birthdays/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(BirthdayItem.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  // ---------------------------------------------------------------- Заметки

  Future<List<NoteItem>> getNotes({String view = 'active'}) async {
    final page = await getNotesPage(view: view);
    return page.notes;
  }

  Future<NotesPageResult> getNotesPage({String view = 'active'}) async {
    try {
      final res = await _dio.get<Map<String, dynamic>>(
        '/notes/',
        queryParameters: {'view': view},
      );
      final data = res.data ?? const <String, dynamic>{};
      final raw = data['notes'] as List<dynamic>? ?? const [];
      final rawCounts = data['counts'] as Map<String, dynamic>? ?? const {};
      final counts = <String, int>{
        'active': (rawCounts['active'] as num?)?.toInt() ?? 0,
        'archived': (rawCounts['archived'] as num?)?.toInt() ?? 0,
        'trash': (rawCounts['trash'] as num?)?.toInt() ?? 0,
      };
      return NotesPageResult(
        notes: raw
            .whereType<Map<String, dynamic>>()
            .map(NoteItem.fromJson)
            .toList(),
        counts: counts,
      );
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<NoteItem> createNote({
    required String title,
    required String body,
    required String color,
    String? coverPreset,
    List<String> tags = const [],
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/notes/',
        data: {
          'title': title.trim(),
          'body': body,
          'color': color,
          'tags': tags,
          'cover_preset': ?coverPreset,
          'cover_layout': 'bg',
        },
      );
      return NoteItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<NoteItem> patchNote(
    int noteId, {
    String? title,
    String? body,
    String? color,
    String? coverPreset,
    List<String>? tags,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (title != null) payload['title'] = title.trim();
      if (body != null) payload['body'] = body;
      if (color != null) payload['color'] = color;
      if (coverPreset != null) payload['cover_preset'] = coverPreset;
      if (tags != null) payload['tags'] = tags;
      final res = await _dio.patch<Map<String, dynamic>>(
        '/notes/$noteId/',
        data: payload,
      );
      return NoteItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> archiveNote(int noteId, {required bool archived}) async {
    try {
      await _dio.post<void>(
        '/notes/$noteId/archive/',
        data: {'archived': archived},
      );
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> restoreNote(int noteId) async {
    try {
      await _dio.post<void>('/notes/$noteId/restore/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteNote(int noteId) async {
    try {
      await _dio.delete<void>('/notes/$noteId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<NoteItem> shareNote(int noteId, {bool regenerate = false}) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/notes/$noteId/share/',
        data: {'regenerate': regenerate},
      );
      return NoteItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<NoteItem> unshareNote(int noteId) async {
    try {
      final res = await _dio.delete<Map<String, dynamic>>('/notes/$noteId/share/');
      return NoteItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> emptyNotesTrash() async {
    try {
      await _dio.post<void>('/notes/trash/empty/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  // ---------------------------------------------------------------- Списки задач

  Future<List<TaskList>> getLists() async {
    try {
      final res = await _dio.get<List<dynamic>>('/lists/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(TaskList.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TaskList> getRegularList() async {
    try {
      final res = await _dio.get<Map<String, dynamic>>('/lists/regular/');
      return TaskList.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TaskList> createList({
    required String name,
    required String color,
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/lists/',
        data: {
          'name': name.trim(),
          'color': color,
        },
      );
      return TaskList.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TaskList> archiveList(int listId, {required bool archived}) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/lists/$listId/archive/',
        data: {'archived': archived},
      );
      return TaskList.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<TaskItem>> getListTasks(int listId, {String? dateYmd}) async {
    try {
      final res = await _dio.get<List<dynamic>>(
        '/lists/$listId/tasks/',
        queryParameters: dateYmd != null ? {'date': dateYmd} : null,
      );
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(TaskItem.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TaskItem> createTask(
    int listId, {
    required String title,
    String? dateYmd,
  }) async {
    try {
      final payload = <String, dynamic>{
        'title': title.trim(),
      };
      if (dateYmd != null) {
        payload['date'] = dateYmd;
      }
      final res = await _dio.post<Map<String, dynamic>>(
        '/lists/$listId/tasks/',
        data: payload,
      );
      return TaskItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<TaskItem> patchTask(
    int taskId, {
    bool? done,
    String? title,
    String? occurrence,
    String? dateYmd,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (done != null) payload['done'] = done;
      if (title != null) payload['title'] = title.trim();
      if (occurrence != null) payload['occurrence'] = occurrence;
      final res = await _dio.patch<Map<String, dynamic>>(
        '/tasks/$taskId/',
        data: payload,
        queryParameters: dateYmd != null ? {'date': dateYmd} : null,
      );
      return TaskItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteTask(int taskId) async {
    try {
      await _dio.delete<void>('/tasks/$taskId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  // ---------------------------------------------------------------- Вишлисты

  Future<List<WishlistItemSummary>> getWishlists() async {
    try {
      final res = await _dio.get<List<dynamic>>('/wishlists/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(WishlistItemSummary.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<WishlistItemSummary> createWishlist({
    required String name,
    required String color,
    String note = '',
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/wishlists/',
        data: {
          'name': name.trim(),
          'color': color,
          'note': note.trim(),
          'cover_layout': 'bg',
        },
      );
      return WishlistItemSummary.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<WishGift>> getWishlistItems(int wishlistId) async {
    try {
      final res = await _dio.get<List<dynamic>>('/wishlists/$wishlistId/items/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(WishGift.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<WishGift> createWishItem(
    int wishlistId, {
    required String title,
    String price = '',
    String shop = '',
    int priority = 2,
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/wishlists/$wishlistId/items/',
        data: {
          'title': title.trim(),
          'price': price.trim(),
          'shop': shop.trim(),
          'priority': priority,
        },
      );
      return WishGift.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<WishGift> patchWishItem(
    int itemId, {
    String? title,
    String? price,
    String? shop,
    int? priority,
    bool? given,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (title != null) payload['title'] = title.trim();
      if (price != null) payload['price'] = price.trim();
      if (shop != null) payload['shop'] = shop.trim();
      if (priority != null) payload['priority'] = priority;
      if (given != null) payload['given'] = given;
      final res = await _dio.patch<Map<String, dynamic>>(
        '/wishlist-items/$itemId/',
        data: payload,
      );
      return WishGift.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteWishItem(int itemId) async {
    try {
      await _dio.delete<void>('/wishlist-items/$itemId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<WishGift> reserveWishItem(int itemId) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>('/wishlist-items/$itemId/reserve/');
      return WishGift.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<WishGift> unreserveWishItem(int itemId) async {
    try {
      final res = await _dio.delete<Map<String, dynamic>>('/wishlist-items/$itemId/reserve/');
      return WishGift.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  // ---------------------------------------------------------------- Хранилище

  Future<VaultFilesResponse> getVaultFiles() async {
    try {
      final res = await _dio.get<Map<String, dynamic>>('/vault/files/');
      final data = res.data ?? const <String, dynamic>{};
      final rawFiles = data['files'] as List<dynamic>? ?? const [];
      final rawQuota = data['quota'] as Map<String, dynamic>? ?? const {};
      return VaultFilesResponse(
        files: rawFiles
            .whereType<Map<String, dynamic>>()
            .map(VaultFileItem.fromJson)
            .toList(),
        quota: VaultQuota.fromJson(rawQuota),
      );
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<VaultGroup>> getVaultGroups() async {
    try {
      final res = await _dio.get<List<dynamic>>('/vault/groups/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(VaultGroup.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<VaultGroup> createVaultGroup({
    required String name,
    required String color,
    String icon = '',
  }) async {
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/vault/groups/',
        data: {
          'name': name.trim(),
          'color': color,
          if (icon.isNotEmpty) 'icon': icon,
        },
      );
      return VaultGroup.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<VaultGroup> patchVaultGroup(
    int groupId, {
    String? name,
    String? color,
    String? icon,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (name != null) payload['name'] = name.trim();
      if (color != null) payload['color'] = color;
      if (icon != null) payload['icon'] = icon;
      final res = await _dio.patch<Map<String, dynamic>>(
        '/vault/groups/$groupId/',
        data: payload,
      );
      return VaultGroup.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteVaultGroup(int groupId) async {
    try {
      await _dio.delete<void>('/vault/groups/$groupId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<VaultFileItem> patchVaultFile(
    int fileId, {
    String? name,
    int? groupId,
    bool clearGroup = false,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (name != null) payload['name'] = name.trim();
      if (clearGroup) {
        payload['group_id'] = null;
      } else if (groupId != null) {
        payload['group_id'] = groupId;
      }
      final res = await _dio.patch<Map<String, dynamic>>(
        '/vault/files/$fileId/',
        data: payload,
      );
      return VaultFileItem.fromJson(res.data ?? const {});
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> deleteVaultFile(int fileId) async {
    try {
      await _dio.delete<void>('/vault/files/$fileId/');
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<VaultZone>> getVaultZones() async {
    try {
      final res = await _dio.get<List<dynamic>>('/vault/zones/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(VaultZone.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<VaultFileItem>> getZoneFiles(int zoneId) async {
    try {
      final res = await _dio.get<List<dynamic>>('/vault/zones/$zoneId/files/');
      return (res.data ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(VaultFileItem.fromJson)
          .toList();
    } catch (e) {
      throw _mapError(e);
    }
  }
}
