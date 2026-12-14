# Справочник REST API

Базовый префикс всех маршрутов — `/api`.
Веб-клиент использует **httpOnly-cookie** сессию и CSRF-токен (`kiki_csrf` / заголовок `X-CSRFToken`), мобильный клиент — **Bearer-токен** (`Authorization: Bearer <token>`).

---

## Аутентификация, профиль и люди

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/auth/csrf` | Выдаёт CSRF-cookie |
| `POST` | `/api/auth/login` | Вход по почте и паролю (сессионная cookie) |
| `POST` | `/api/auth/logout` | Завершение сессии |
| `POST` | `/api/auth/token/` | Выпуск Bearer-токена для мобильного клиента |
| `DELETE` | `/api/auth/token/` | Отзыв текущего Bearer-токена |
| `GET`, `PATCH` | `/api/auth/me` | Профиль текущего пользователя и настройки (`prefs`) |
| `POST`, `DELETE` | `/api/auth/me/avatar/` | Загрузить (`multipart`, поле `avatar`) или удалить свой аватар |
| `GET` | `/api/users/<id>/avatar/` | Получить аватар пользователя |
| `POST` | `/api/auth/password` | Смена пароля (завершает остальные сессии) |
| `GET` | `/api/invitations/<token>` | Предпросмотр приглашения до регистрации |
| `POST` | `/api/invitations/<token>/accept` | Принять приглашение: создать аккаунт и сразу войти |
| `GET` | `/api/people/` | Список активных пользователей (имя, цвет, аватар, замаскированная почта) для совместного доступа |

---

## Списки задач, регулярные дела и «Сегодня»

| Метод | Путь | Описание |
|---|---|---|
| `GET`, `POST` | `/api/lists/` | Мои списки (включая приглашения), создание с приглашениями и сроком |
| `GET` | `/api/lists/regular/` | Получить или лениво создать личный список «Регулярные» |
| `GET`, `PATCH`, `DELETE` | `/api/lists/<id>/` | Детали списка, изменение (`name`, `color`, `icon`, `pattern`, `pattern_level`, `tile_size`, `sched`), удаление (владелец) |
| `POST`, `DELETE` | `/api/lists/<id>/cover/` | Загрузить свою обложку списка (`multipart`) или сбросить её |
| `POST` | `/api/lists/<id>/members/` | Пригласить пользователей (владелец) |
| `PATCH`, `DELETE` | `/api/lists/<id>/members/<user>/` | Изменить роль (`edit` / `view`), убрать участника или выйти |
| `POST` | `/api/lists/<id>/respond/` | `{ "accept": true | false }` — принять или отклонить приглашение |
| `GET`, `POST` | `/api/lists/<id>/tasks/?date=YYYY-MM-DD` | Задачи списка и создание; у повторяющихся `occurrence` и `done` привязаны к запрошенной дате |
| `PATCH`, `DELETE` | `/api/tasks/<id>/` | Изменить (`done`, `assignee_id`, `date`, `repeat`) или удалить задачу |
| `GET` | `/api/today/?date=YYYY-MM-DD` | Дела на указанную дату (по часовому поясу клиента), сгруппированные по спискам |
| `GET` | `/api/deadlines/?from=YYYY-MM-DD&to=...` | Сроки списков и задач для строки «Сроки» в календаре |

> **Формат правила повтора (`repeat`):** `{ "type": "weekly" | "monthly" | "interval", "days": number[], "every": number, "until": "YYYY-MM-DD" | null }`. Отметка выполнения повторяющейся задачи требует `occurrence`.

---

## Календари, события и дни рождения

| Метод | Путь | Описание |
|---|---|---|
| `GET`, `POST` | `/api/calendars/` | Мои календари и приглашения; создание нового календаря |
| `GET`, `PATCH`, `DELETE` | `/api/calendars/<id>/` | Календарь; владелец меняет имя/цвет, любой участник переключает личную видимость (`visible`) |
| `POST` | `/api/calendars/<id>/members/` | Пригласить пользователей |
| `PATCH`, `DELETE` | `/api/calendars/<id>/members/<user>/` | Сменить права, убрать участника или выйти |
| `POST` | `/api/calendars/<id>/respond/` | Принять или отклонить приглашение |
| `POST` | `/api/calendars/<id>/events/` | Создать событие (`title`, `starts_at`, `ends_at`, `all_day`, `note`, `location`, `lat`, `lon`, `mention_ids`, `attachment_ids`) |
| `PATCH`, `DELETE` | `/api/events/<id>/` | Изменить событие (в том числе перенести в другой календарь) или удалить |
| `GET` | `/api/events/<id>/attachments/<file_id>/download/` | Скачать вложение события |
| `GET` | `/api/events/?from=<ISO>&to=<ISO>` | События видимых календарей за период (до 62 дней) |
| `GET` | `/api/events/summary/?from=YYYY-MM-DD&to=...&tz=...` | Сводка занятости по дням (до 370 дней) для годового вида |
| `GET`, `POST` | `/api/birthdays/` | Личный список дней рождения |
| `PATCH`, `DELETE` | `/api/birthdays/<id>/` | Изменить или удалить день рождения |
| `GET` | `/api/geo/config/`, `/api/geo/search/?q=`, `/api/geo/reverse/?lat=&lon=` | Геокодер адресов (проксируется сервером с кешированием) |

---

## Заметки

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/notes/?view=active\|archive\|trash&q=&tag=` | Заметки по вкладкам с поиском, списком тегов и счётчиками вкладок |
| `POST` | `/api/notes/` | Создать заметку (`title`, `body`, `color`, `cover_preset`, `cover_layout`, `tags`, `invite_user_ids`, `role`) |
| `GET`, `PATCH` | `/api/notes/<id>/` | Открыть или обновить заметку (доступно участникам с ролью `edit`) |
| `DELETE` | `/api/notes/<id>/` | Первое удаление — в корзину на 30 дней; повторное из корзины — удаление навсегда (владелец) |
| `POST` | `/api/notes/<id>/archive/` | Отправить в личный архив / вернуть из архива (`{ "archived": true \| false }`) |
| `POST` | `/api/notes/<id>/restore/` | Восстановить заметку из корзины |
| `POST` | `/api/notes/trash/empty/` | Очистить всю корзину владельца |
| `POST` | `/api/notes/images/` | Загрузить картинку для вставки в заметку (`multipart`) |
| `GET` | `/api/notes/images/<id>/` | Получить картинку заметки (только для участников) |
| `POST` | `/api/notes/<id>/members/` | Пригласить пользователей (владелец) |
| `PATCH`, `DELETE` | `/api/notes/<id>/members/<user>/` | Изменить роль, убрать участника или выйти |
| `POST` | `/api/notes/<id>/respond/` | Принять или отклонить приглашение |

---

## Напоминания (Web Push)

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/reminders/` | Публичный ключ VAPID, настройки пользователя и список устройств |
| `PATCH` | `/api/reminders/prefs/` | `event_lead` (0, 5, 10, 15, 30, 60, 120, 1440 мин), `digest_on`, `digest_time`, `timezone` |
| `POST` | `/api/reminders/devices/` | Зарегистрировать или обновить Push-подписку устройства (`endpoint`, `p256dh`, `auth`, `name`) |
| `DELETE` | `/api/reminders/devices/<id>/` | Отвязать устройство |
| `POST` | `/api/reminders/devices/<id>/test/` | Отправить тестовое уведомление (лимит 20/час) |

---

## Вишлисты и гостевые ссылки

| Метод | Путь | Описание |
|---|---|---|
| `GET`, `POST` | `/api/wishlists/` | Мои вишлисты и приглашения; создание с приглашениями |
| `GET`, `PATCH`, `DELETE` | `/api/wishlists/<id>/` | Вишлист (редактирование/удаление только автором) |
| `POST`, `DELETE` | `/api/wishlists/<id>/cover/` | Загрузить или удалить обложку плитки |
| `POST` | `/api/wishlists/<id>/members/` | Пригласить пользователей |
| `DELETE` | `/api/wishlists/<id>/members/<user>/` | Убрать участника или выйти |
| `POST` | `/api/wishlists/<id>/respond/` | Принять или отклонить приглашение |
| `PUT`, `DELETE` | `/api/wishlists/<id>/link/` | Включить/обновить публичную ссылку (`expires_days`, пароль, `regenerate`) или отозвать её |
| `GET`, `POST` | `/api/wishlists/<id>/items/` | Список желаний (без поля брони для автора) и добавление желания |
| `PATCH`, `DELETE` | `/api/wishlist-items/<id>/` | Обновить или удалить желание (автор) |
| `GET`, `POST`, `DELETE` | `/api/wishlist-items/<id>/image/` | Получить, загрузить или удалить картинку желания |
| `POST`, `DELETE` | `/api/wishlist-items/<id>/reserve/` | Отметить/снять бронь подарка («Я подарю», не автор) |
| `GET` | `/api/public/wishlists/<token>/` | Публичная страница по ссылке без входа (пароль в `X-Wishlist-Password`) |
| `GET` | `/api/public/wishlists/<token>/items/<id>/image/` | Картинка желания по публичной ссылке |
| `POST`, `DELETE` | `/api/public/wishlists/<token>/items/<id>/reserve/` | Бронь подарка гостем (возвращает `key`, отмена по заголовку `X-Guest-Key`) |

---

## Зашифрованное хранилище (Vault)

| Метод | Путь | Описание |
|---|---|---|
| `GET`, `POST` | `/api/vault/files/` | Мои файлы и использованная квота; загрузка (`multipart`, поле `file`, опционально `group_id`) |
| `PATCH`, `DELETE` | `/api/vault/files/<id>/` | Переименовать, переложить в группу (`group_id`) или удалить файл |
| `GET` | `/api/vault/files/<id>/download/` | Расшифровать и скачать (владелец или участник активной зоны) |
| `PUT`, `DELETE` | `/api/vault/files/<id>/shares/<zone>/` | Открыть доступ в зоне (`expires_days`: 0 бессрочно, 1, 7, 30) или закрыть доступ |
| `GET`, `POST` | `/api/vault/zones/` | Зоны обмена и приглашения; создание зоны |
| `GET`, `PATCH`, `DELETE` | `/api/vault/zones/<id>/` | Детали, изменение и удаление зоны |
| `POST` | `/api/vault/zones/<id>/members/` | Пригласить участников в зону |
| `DELETE` | `/api/vault/zones/<id>/members/<user>/` | Убрать участника или выйти (файлы ушедшего открепляются) |
| `POST` | `/api/vault/zones/<id>/respond/` | Принять или отклонить приглашение в зону |
| `GET` | `/api/vault/zones/<id>/files/` | Доступные файлы зоны |
| `PATCH`, `DELETE` | `/api/vault/zones/<id>/files/<file>/` | Переложить файл в группу зоны или убрать его из зоны |
| `GET`, `POST` | `/api/vault/groups/` | Личные группы файлов |
| `PATCH`, `DELETE` | `/api/vault/groups/<id>/` | Изменить или удалить личную группу |
| `GET`, `POST` | `/api/vault/zones/<id>/groups/` | Группы зоны |
| `PATCH`, `DELETE` | `/api/vault/zone-groups/<id>/` | Изменить или удалить группу зоны |

---

## Администрирование

Все маршруты `/api/admin/...` доступны только суперпользователю (`is_admin`).

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/admin/users/` | Пользователи, занятое ими место, квоты и свободное место на диске сервера |
| `GET`, `POST` | `/api/admin/invitations/` | Список приглашений и выпуск новой одноразовой ссылки (`email`, `days`) |
| `DELETE` | `/api/admin/invitations/<id>/` | Отозвать активное приглашение |
| `POST` | `/api/admin/users/<id>/reset-password/` | Выпустить одноразовую ссылку сброса пароля (действует 3 дня) |
| `GET` | `/api/password-reset/<token>` | Предпросмотр ссылки сброса (без входа) |
| `POST` | `/api/password-reset/<token>/confirm` | Установить новый пароль по ссылке (без входа) |
