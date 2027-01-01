class KikiUser {
  final int id;
  final String email;
  final String displayName;
  final Map<String, dynamic> prefs;
  final bool isAdmin;
  final String? avatar;

  const KikiUser({
    required this.id,
    required this.email,
    required this.displayName,
    required this.prefs,
    required this.isAdmin,
    this.avatar,
  });

  factory KikiUser.fromJson(Map<String, dynamic> json) {
    return KikiUser(
      id: (json['id'] as num?)?.toInt() ?? 0,
      email: (json['email'] as String?) ?? '',
      displayName: (json['display_name'] as String?) ?? '',
      prefs: json['prefs'] is Map<String, dynamic>
          ? Map<String, dynamic>.from(json['prefs'] as Map)
          : const {},
      isAdmin: (json['is_admin'] as bool?) ?? false,
      avatar: json['avatar'] as String?,
    );
  }
}

class ListSched {
  final String type;
  final String? from;
  final String? to;

  const ListSched({
    required this.type,
    this.from,
    this.to,
  });

  factory ListSched.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ListSched(type: 'none');
    return ListSched(
      type: (json['type'] as String?) ?? 'none',
      from: json['from'] as String?,
      to: json['to'] as String?,
    );
  }
}

class ListMember {
  final int userId;
  final String displayName;
  final String role;
  final String status;
  final String? color;
  final String? avatar;

  const ListMember({
    required this.userId,
    required this.displayName,
    required this.role,
    required this.status,
    this.color,
    this.avatar,
  });

  factory ListMember.fromJson(Map<String, dynamic> json) {
    return ListMember(
      userId: (json['user_id'] as num?)?.toInt() ?? 0,
      displayName: (json['display_name'] as String?) ?? '',
      role: (json['role'] as String?) ?? 'view',
      status: (json['status'] as String?) ?? 'ok',
      color: json['color'] as String?,
      avatar: json['avatar'] as String?,
    );
  }
}

class TaskList {
  final int id;
  final String name;
  final String color;
  final String icon;
  final bool isRegular;
  final bool isOwner;
  final int? ownerId;
  final String? myRole;
  final String? myStatus;
  final bool archived;
  final int doneCount;
  final int totalCount;
  final int repeating;
  final ListSched sched;
  final List<ListMember> members;
  final String pattern;
  final String tileSize;
  final String coverPreset;

  const TaskList({
    required this.id,
    required this.name,
    required this.color,
    required this.icon,
    required this.isRegular,
    required this.isOwner,
    this.ownerId,
    this.myRole,
    this.myStatus,
    this.archived = false,
    required this.doneCount,
    required this.totalCount,
    this.repeating = 0,
    required this.sched,
    required this.members,
    required this.pattern,
    required this.tileSize,
    this.coverPreset = '',
  });

  bool get isShared => !isOwner || members.length > 1;
  bool get isPersonal => isOwner && members.length <= 1;
  bool get canEdit => isOwner || myRole == null || myRole == 'edit';

  TaskList copyWith({
    String? name,
    String? color,
    int? doneCount,
    int? totalCount,
    bool? archived,
  }) {
    return TaskList(
      id: id,
      name: name ?? this.name,
      color: color ?? this.color,
      icon: icon,
      isRegular: isRegular,
      isOwner: isOwner,
      ownerId: ownerId,
      myRole: myRole,
      myStatus: myStatus,
      archived: archived ?? this.archived,
      doneCount: doneCount ?? this.doneCount,
      totalCount: totalCount ?? this.totalCount,
      repeating: repeating,
      sched: sched,
      members: members,
      pattern: pattern,
      tileSize: tileSize,
      coverPreset: coverPreset,
    );
  }

  factory TaskList.fromJson(Map<String, dynamic> json) {
    final rawMembers = json['members'] as List<dynamic>? ?? const [];
    final doneVal = json['done_count'] ?? json['done'] ?? 0;
    final totalVal = json['total_count'] ?? json['total'] ?? 0;
    final repVal = json['repeating'] ?? 0;
    return TaskList(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'lilac',
      icon: (json['icon'] as String?) ?? '',
      isRegular: (json['is_regular'] as bool?) ?? false,
      isOwner: (json['is_owner'] as bool?) ?? true,
      ownerId: (json['owner_id'] as num?)?.toInt(),
      myRole: json['my_role'] as String?,
      myStatus: json['my_status'] as String?,
      archived: (json['archived'] as bool?) ?? false,
      doneCount: (doneVal as num?)?.toInt() ?? 0,
      totalCount: (totalVal as num?)?.toInt() ?? 0,
      repeating: (repVal as num?)?.toInt() ?? 0,
      sched: ListSched.fromJson(
        json['sched'] is Map<String, dynamic>
            ? json['sched'] as Map<String, dynamic>
            : null,
      ),
      members: rawMembers
          .whereType<Map<String, dynamic>>()
          .map(ListMember.fromJson)
          .toList(),
      pattern: (json['pattern'] as String?) ?? '',
      tileSize: (json['tile_size'] as String?) ?? '',
      coverPreset: ((json['cover'] is Map ? (json['cover'] as Map)['preset'] : null) as String?) ??
          (json['cover_preset'] as String?) ??
          '',
    );
  }
}

class TaskItem {
  final int id;
  final int listId;
  final String title;
  final String note;
  final bool done;
  final String? doneAt;
  final String? date;
  final String? occurrence;
  final int? assigneeId;
  final Map<String, dynamic>? repeat;

  const TaskItem({
    required this.id,
    required this.listId,
    required this.title,
    this.note = '',
    required this.done,
    this.doneAt,
    this.date,
    this.occurrence,
    this.assigneeId,
    this.repeat,
  });

  bool get isRecurring => repeat != null;

  TaskItem copyWith({
    String? title,
    bool? done,
    String? doneAt,
    String? occurrence,
  }) {
    return TaskItem(
      id: id,
      listId: listId,
      title: title ?? this.title,
      note: note,
      done: done ?? this.done,
      doneAt: doneAt ?? this.doneAt,
      date: date,
      occurrence: occurrence ?? this.occurrence,
      assigneeId: assigneeId,
      repeat: repeat,
    );
  }

  factory TaskItem.fromJson(Map<String, dynamic> json) {
    final sched = json['sched'];
    String? dateStr = json['date'] as String?;
    if (dateStr == null && sched is Map<String, dynamic>) {
      dateStr = sched['from'] as String?;
    }
    return TaskItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      listId: (json['list_id'] as num?)?.toInt() ?? 0,
      title: (json['title'] as String?) ?? '',
      note: (json['note'] as String?) ?? '',
      done: (json['done'] as bool?) ?? false,
      doneAt: json['done_at'] as String?,
      date: dateStr,
      occurrence: json['occurrence'] as String?,
      assigneeId: (json['assignee_id'] as num?)?.toInt(),
      repeat: json['repeat'] is Map<String, dynamic>
          ? Map<String, dynamic>.from(json['repeat'] as Map)
          : null,
    );
  }
}

class TodayListInfo {
  final int id;
  final String name;
  final String color;
  final String icon;
  final bool isRegular;

  const TodayListInfo({
    required this.id,
    required this.name,
    required this.color,
    required this.icon,
    required this.isRegular,
  });

  factory TodayListInfo.fromJson(Map<String, dynamic> json) {
    return TodayListInfo(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'lilac',
      icon: (json['icon'] as String?) ?? '',
      isRegular: (json['is_regular'] as bool?) ?? false,
    );
  }
}

class TodayGroup {
  final TodayListInfo list;
  final List<TaskItem> tasks;

  const TodayGroup({
    required this.list,
    required this.tasks,
  });

  factory TodayGroup.fromJson(Map<String, dynamic> json) {
    final listJson = json['list'] as Map<String, dynamic>? ?? const {};
    final rawTasks = json['tasks'] as List<dynamic>? ?? const [];
    return TodayGroup(
      list: TodayListInfo.fromJson(listJson),
      tasks: rawTasks
          .whereType<Map<String, dynamic>>()
          .map(TaskItem.fromJson)
          .toList(),
    );
  }
}

class TodayResponse {
  final String date;
  final List<TodayGroup> groups;

  const TodayResponse({
    required this.date,
    required this.groups,
  });

  factory TodayResponse.fromJson(Map<String, dynamic> json) {
    final rawGroups = json['groups'] as List<dynamic>? ?? const [];
    return TodayResponse(
      date: (json['date'] as String?) ?? '',
      groups: rawGroups
          .whereType<Map<String, dynamic>>()
          .map(TodayGroup.fromJson)
          .toList(),
    );
  }
}

class KikiCalendar {
  final int id;
  final String name;
  final String color;
  final bool visible;
  final bool isOwner;
  final String? myRole;
  final String? myStatus;

  const KikiCalendar({
    required this.id,
    required this.name,
    required this.color,
    required this.visible,
    this.isOwner = true,
    this.myRole,
    this.myStatus,
  });

  bool get canEdit => isOwner || myRole == 'edit';

  KikiCalendar copyWith({bool? visible}) {
    return KikiCalendar(
      id: id,
      name: name,
      color: color,
      visible: visible ?? this.visible,
      isOwner: isOwner,
      myRole: myRole,
      myStatus: myStatus,
    );
  }

  factory KikiCalendar.fromJson(Map<String, dynamic> json) {
    return KikiCalendar(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'sky',
      visible: (json['visible'] as bool?) ?? true,
      isOwner: (json['is_owner'] as bool?) ?? true,
      myRole: json['my_role'] as String?,
      myStatus: json['my_status'] as String?,
    );
  }
}

class CalEvent {
  final int id;
  final int calendarId;
  final String title;
  final String note;
  final DateTime startsAt;
  final DateTime endsAt;
  final bool allDay;
  final String location;

  const CalEvent({
    required this.id,
    required this.calendarId,
    required this.title,
    this.note = '',
    required this.startsAt,
    required this.endsAt,
    required this.allDay,
    this.location = '',
  });

  factory CalEvent.fromJson(Map<String, dynamic> json) {
    final startsRaw = (json['starts_at'] as String?) ?? '';
    final endsRaw = (json['ends_at'] as String?) ?? startsRaw;
    final starts = DateTime.tryParse(startsRaw)?.toLocal() ?? DateTime.now();
    final ends = DateTime.tryParse(endsRaw)?.toLocal() ?? starts;
    return CalEvent(
      id: (json['id'] as num?)?.toInt() ?? 0,
      calendarId: (json['calendar_id'] as num?)?.toInt() ?? 0,
      title: (json['title'] as String?) ?? '',
      note: (json['note'] as String?) ?? '',
      startsAt: starts,
      endsAt: ends,
      allDay: (json['all_day'] as bool?) ?? false,
      location: (json['location'] as String?) ?? '',
    );
  }
}

class BirthdayItem {
  final int id;
  final String name;
  final int month;
  final int day;
  final int? year;
  final String note;

  const BirthdayItem({
    required this.id,
    required this.name,
    required this.month,
    required this.day,
    this.year,
    this.note = '',
  });

  factory BirthdayItem.fromJson(Map<String, dynamic> json) {
    return BirthdayItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      month: (json['month'] as num?)?.toInt() ?? 1,
      day: (json['day'] as num?)?.toInt() ?? 1,
      year: (json['year'] as num?)?.toInt(),
      note: (json['note'] as String?) ?? '',
    );
  }
}

class NoteItem {
  final int id;
  final String title;
  final String body;
  final String color;
  final List<String> tags;
  final String updatedAt;
  final String createdAt;
  final bool archived;
  final String? trashedAt;
  final bool canEdit;
  final bool isOwner;
  final String coverPreset;
  final String? shareToken;

  const NoteItem({
    required this.id,
    required this.title,
    required this.body,
    required this.color,
    required this.tags,
    required this.updatedAt,
    this.createdAt = '',
    this.archived = false,
    this.trashedAt,
    this.canEdit = true,
    this.isOwner = true,
    this.coverPreset = '',
    this.shareToken,
  });

  NoteItem copyWith({
    String? title,
    String? body,
    String? color,
    List<String>? tags,
    String? updatedAt,
    bool? archived,
    String? trashedAt,
    String? shareToken,
  }) {
    return NoteItem(
      id: id,
      title: title ?? this.title,
      body: body ?? this.body,
      color: color ?? this.color,
      tags: tags ?? this.tags,
      updatedAt: updatedAt ?? this.updatedAt,
      createdAt: createdAt,
      archived: archived ?? this.archived,
      trashedAt: trashedAt ?? this.trashedAt,
      canEdit: canEdit,
      isOwner: isOwner,
      coverPreset: coverPreset,
      shareToken: shareToken ?? this.shareToken,
    );
  }

  factory NoteItem.fromJson(Map<String, dynamic> json) {
    final rawTags = json['tags'] as List<dynamic>? ?? const [];
    return NoteItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      title: (json['title'] as String?) ?? '',
      body: (json['body'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'lilac',
      tags: rawTags.map((e) => e.toString()).toList(),
      updatedAt: (json['updated_at'] as String?) ?? '',
      createdAt: (json['created_at'] as String?) ?? '',
      archived: (json['archived'] as bool?) ?? false,
      trashedAt: json['trashed_at'] as String?,
      canEdit: (json['can_edit'] as bool?) ?? true,
      isOwner: (json['is_owner'] as bool?) ?? true,
      coverPreset: (json['cover_preset'] as String?) ?? '',
      shareToken: json['share_token'] as String?,
    );
  }
}

class NotesPageResult {
  final List<NoteItem> notes;
  final Map<String, int> counts;

  const NotesPageResult({
    required this.notes,
    required this.counts,
  });
}

// ---------------------------------------------------------------- Вишлисты

class WishlistItemSummary {
  final int id;
  final String name;
  final String note;
  final String color;
  final bool isOwner;
  final String? myStatus;
  final int total;
  final int? free;
  final String coverPreset;

  const WishlistItemSummary({
    required this.id,
    required this.name,
    this.note = '',
    required this.color,
    required this.isOwner,
    this.myStatus,
    required this.total,
    this.free,
    this.coverPreset = '',
  });

  factory WishlistItemSummary.fromJson(Map<String, dynamic> json) {
    return WishlistItemSummary(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      note: (json['note'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'rose',
      isOwner: (json['is_owner'] as bool?) ?? false,
      myStatus: json['my_status'] as String?,
      total: (json['total'] as num?)?.toInt() ?? 0,
      free: (json['free'] as num?)?.toInt(),
      coverPreset: ((json['cover'] is Map ? (json['cover'] as Map)['preset'] : null) as String?) ??
          (json['cover_preset'] as String?) ??
          '',
    );
  }
}

class WishReserved {
  final bool byMe;
  final String name;

  const WishReserved({required this.byMe, required this.name});

  factory WishReserved.fromJson(Map<String, dynamic> json) {
    return WishReserved(
      byMe: (json['by_me'] as bool?) ?? false,
      name: (json['name'] as String?) ?? '',
    );
  }
}

class WishGift {
  final int id;
  final int wishlistId;
  final String title;
  final String price;
  final String shop;
  final String? shopUrl;
  final int priority;
  final String? image;
  final bool given;
  final WishReserved? reserved;

  const WishGift({
    required this.id,
    required this.wishlistId,
    required this.title,
    this.price = '',
    this.shop = '',
    this.shopUrl,
    this.priority = 2,
    this.image,
    this.given = false,
    this.reserved,
  });

  factory WishGift.fromJson(Map<String, dynamic> json) {
    final resRaw = json['reserved'];
    return WishGift(
      id: (json['id'] as num?)?.toInt() ?? 0,
      wishlistId: (json['wishlist_id'] as num?)?.toInt() ?? 0,
      title: (json['title'] as String?) ?? '',
      price: (json['price'] as String?) ?? '',
      shop: (json['shop'] as String?) ?? '',
      shopUrl: json['shop_url'] as String?,
      priority: (json['priority'] as num?)?.toInt() ?? 2,
      image: json['image'] as String?,
      given: (json['given'] as bool?) ?? false,
      reserved: resRaw is Map<String, dynamic> ? WishReserved.fromJson(resRaw) : null,
    );
  }
}

// ---------------------------------------------------------------- Хранилище

class VaultQuota {
  final int used;
  final int limit;
  final int maxFile;

  const VaultQuota({
    required this.used,
    required this.limit,
    required this.maxFile,
  });

  factory VaultQuota.fromJson(Map<String, dynamic> json) {
    return VaultQuota(
      used: (json['used'] as num?)?.toInt() ?? 0,
      limit: (json['limit'] as num?)?.toInt() ?? (2 * 1024 * 1024 * 1024),
      maxFile: (json['max_file'] as num?)?.toInt() ?? (50 * 1024 * 1024),
    );
  }
}

class VaultGroup {
  final int id;
  final String name;
  final String color;
  final String icon;

  const VaultGroup({
    required this.id,
    required this.name,
    required this.color,
    this.icon = '',
  });

  factory VaultGroup.fromJson(Map<String, dynamic> json) {
    return VaultGroup(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'sky',
      icon: (json['icon'] as String?) ?? '',
    );
  }
}

class VaultFileItem {
  final int id;
  final String name;
  final int size;
  final String mime;
  final String createdAt;
  final int? groupId;
  final String? ownerName;

  const VaultFileItem({
    required this.id,
    required this.name,
    required this.size,
    required this.mime,
    required this.createdAt,
    this.groupId,
    this.ownerName,
  });

  factory VaultFileItem.fromJson(Map<String, dynamic> json) {
    return VaultFileItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? 'Файл',
      size: (json['size'] as num?)?.toInt() ?? 0,
      mime: (json['mime'] as String?) ?? '',
      createdAt: (json['created_at'] as String?) ?? '',
      groupId: (json['group_id'] as num?)?.toInt(),
      ownerName: json['owner_name'] as String?,
    );
  }
}

class VaultFilesResponse {
  final List<VaultFileItem> files;
  final VaultQuota quota;

  const VaultFilesResponse({required this.files, required this.quota});
}

class VaultZone {
  final int id;
  final String name;
  final String color;
  final int filesCount;
  final bool isOwner;
  final String? myStatus;

  const VaultZone({
    required this.id,
    required this.name,
    required this.color,
    required this.filesCount,
    required this.isOwner,
    this.myStatus,
  });

  factory VaultZone.fromJson(Map<String, dynamic> json) {
    return VaultZone(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'mint',
      filesCount: (json['files'] as num?)?.toInt() ?? 0,
      isOwner: (json['is_owner'] as bool?) ?? false,
      myStatus: json['my_status'] as String?,
    );
  }
}

class AuthTokenResult {
  final String token;
  final KikiUser user;

  const AuthTokenResult({
    required this.token,
    required this.user,
  });

  factory AuthTokenResult.fromJson(Map<String, dynamic> json) {
    return AuthTokenResult(
      token: (json['token'] as String?) ?? '',
      user: KikiUser.fromJson(
        json['user'] as Map<String, dynamic>? ?? const {},
      ),
    );
  }
}

class DeadlineTask {
  final int id;
  final int listId;
  final String title;
  final String date;
  final bool done;
  final String color;
  final bool repeat;

  const DeadlineTask({
    required this.id,
    required this.listId,
    required this.title,
    required this.date,
    required this.done,
    required this.color,
    required this.repeat,
  });

  DeadlineTask copyWith({bool? done}) {
    return DeadlineTask(
      id: id,
      listId: listId,
      title: title,
      date: date,
      done: done ?? this.done,
      color: color,
      repeat: repeat,
    );
  }

  factory DeadlineTask.fromJson(Map<String, dynamic> json) {
    return DeadlineTask(
      id: (json['id'] as num?)?.toInt() ?? 0,
      listId: (json['list_id'] as num?)?.toInt() ?? 0,
      title: (json['title'] as String?) ?? '',
      date: (json['date'] as String?) ?? '',
      done: (json['done'] as bool?) ?? false,
      color: (json['color'] as String?) ?? 'lilac',
      repeat: (json['repeat'] as bool?) ?? false,
    );
  }
}

class DeadlineList {
  final int id;
  final String name;
  final String color;
  final String schedType;
  final String? from;
  final String? to;

  const DeadlineList({
    required this.id,
    required this.name,
    required this.color,
    required this.schedType,
    this.from,
    this.to,
  });

  factory DeadlineList.fromJson(Map<String, dynamic> json) {
    final sched = json['sched'] is Map<String, dynamic>
        ? json['sched'] as Map<String, dynamic>
        : const <String, dynamic>{};
    return DeadlineList(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? '',
      color: (json['color'] as String?) ?? 'sky',
      schedType: (sched['type'] as String?) ?? 'none',
      from: sched['from'] as String?,
      to: sched['to'] as String?,
    );
  }
}

class DeadlinesResponse {
  final List<DeadlineList> lists;
  final List<DeadlineTask> tasks;

  const DeadlinesResponse({required this.lists, required this.tasks});
}
