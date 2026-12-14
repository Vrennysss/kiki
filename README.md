<div align="center">

<img src="docs/assets/kiki-logo.svg" alt="KIKI — Чёрная дыра" width="148" height="148" />

# KIKI

**Семейный и дружеский менеджер дел, расписаний, заметок, вишлистов и зашифрованного хранилища**

Космический Dot-Matrix интерфейс, OLED и светлая темы, Web Push уведомления и интерактивный маскот **KIKI «Чёрная дыра»**

[![CI](https://github.com/Vrennysss/kiki/actions/workflows/ci.yml/badge.svg)](https://github.com/Vrennysss/kiki/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-5.2-092E20?style=flat-square&logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

<br />

<img src="docs/screenshots/01-today-oled.png" alt="KIKI — экран Сегодня в OLED-теме с Dot-Matrix и LED-прогрессом" width="100%" />

</div>

---

## О проекте

**KIKI** — это self-hosted рабочее пространство для семьи или небольшой компании друзей. У каждого участника есть только личные данные, а делиться можно отдельными сущностями: списками задач, календарями, заметками, вишлистами и зонами файлов. Приглашённый пользователь сам решает, принять ли доступ, и получает права **«правит»** или **«читает»**.

---

## Ключевые возможности

- **Экран «Сегодня»** — единый дашборд: задачи на день по спискам, 20-сегментный **LED-прогресс выполнения**, быстрое добавление дела в «Личное», мини-календарь месяца с событиями и штриховкой многодневных периодов, ближайшие регулярные дела, плитки списков и свежие заметки.
- **Списки и регулярные задачи** — личные и совместные списки со сроками (дата или период), назначением исполнителя, 21 космической SVG-обложкой и 5 фоновыми узорами в 3 раскладках (`hdr`, `mark`, `bg`). Отдельный блок **«Регулярные»** для повторяющихся задач (по дням недели, числам месяца, последнему дню или интервалу `N` дней).
- **Календарь и дни рождения** — 4 вида (**День / Неделя / Месяц / Год**), полосы многодневных событий, поиск адресов и выбор места на карте, упоминания участников, вложения из хранилища, детектор пересечений по времени и отдельный календарь дней рождения с расчётом возраста и юбилеев.
- **Заметки «Звёздная карта»** — режим чтения на стилизованном листочке и просторный редактор с разметкой (`**жирный**`, `_курсив_`, заголовки, списки и чеклисты `- [ ]`), тегами, зашифрованными изображениями (кнопка, drag-and-drop и вставка из буфера), космическими обложками, личным архивом и **корзиной с автоочисткой через 30 дней**.
- **Вишлисты и гостевые ссылки** — совместные списки желаний с фото, ценами, магазинами и приоритетами. Бронь подарка («Я подарю») скрыта от автора вишлиста. Можно выпустить временную публичную ссылку `/w/<token>` с защитой паролем.
- **Зашифрованное хранилище (Vault)** — файлы до 100 МБ шифруются потоковым **AES-256-GCM** (конвертное шифрование: уникальный ключ на файл + мастер-ключ). Обмен через «Зоны доступа» с автоистечением срока (`1 / 7 / 30 дней` или бессрочно) и группами.
- **Напоминания (Web Push)** — фоновый воркер `run_reminders` рассылает уведомления о событиях и утренний дайджест с учётом часового пояса каждого пользователя.
- **Закрытый контур и админка** — регистрация строго по одноразовым приглашениям от администратора, одноразовые ссылки сброса пароля, контроль квот на диск и хранилище, отсутствие доступа администратора к чужим файлам и заметкам.

---

## Космический дизайн и маскот KIKI

- **Маскот «Чёрная дыра»** (`src/kiki/`) — живой интерактивный компаньон на `Canvas`: 3 формы (**Неоновый горизонт**, **Гаргантюа Неон**, **Сингулярность Мини**), 5 неоновых палитр (**Сирень OLED**, **Тёплый LED**, **Кибер-неон**, **Гаргантюа**, **Ультрафиолет**), слежение взглядом за курсором и реакции на действия пользователя.
- **6 режимов космического фона** — *Без фона*, *Гравитационное свечение*, *Звёздная пыль*, *Орбитальные дуги*, *Градиент + зерно* и *Гармония* с синхронизацией палитры.
- **4-слойный Dot-Matrix** — опциональная светодиодная матрица (*Выкл / Тонко / Выразительно*) для фона, маскота (включая глаза), карточек, LED-шкалы и штриховки многодневных событий.
- **Типографика и темы** — контрастная пара `Pixelify Sans` (заголовки и счётчики) + `JetBrains Mono` (тексты и цифры) в чистой **OLED** и **Светлой** темах.

---

## Галерея интерфейса

<table>
  <tr>
    <td width="50%">
      <strong>Списки задач и регулярные дела</strong><br />
      <sub>Космические обложки, узоры, прогресс и общие участники</sub><br /><br />
      <img src="docs/screenshots/02-lists-cosmic.png" alt="Списки задач с космическими обложками и регулярными делами" width="100%" />
    </td>
    <td width="50%">
      <strong>Календарь «Звёздная карта»</strong><br />
      <sub>Сетка месяца, точечная штриховка отпусков, сроки и дни рождения</sub><br /><br />
      <img src="docs/screenshots/03-calendar-cosmic.png" alt="Календарь на месяц в стиле Звёздной карты" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Заметки с обложками и тегами</strong><br />
      <sub>Чеклисты, архив, корзина 30 дней и 6 цветовых палитр</sub><br /><br />
      <img src="docs/screenshots/04-notes-cosmic.png" alt="Заметки с космическими обложками, тегами и чеклистами" width="100%" />
    </td>
    <td width="50%">
      <strong>Настройка KIKI «Чёрная дыра»</strong><br />
      <sub>3 варианта силуэта, 5 палитр неона и превью всех реакций</sub><br /><br />
      <img src="docs/screenshots/05-settings-kiki.png" alt="Настройки маскота KIKI Чёрная дыра" width="100%" />
    </td>
  </tr>
</table>

<details>
<summary><b>Сравнение тем: OLED (тёмная) vs Светлая</b></summary>
<br />
<table>
  <tr>
    <td width="50%" align="center">
      <b>OLED-тема</b><br /><br />
      <img src="docs/screenshots/01-today-oled.png" alt="Сегодня — OLED тема" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>Светлая тема</b><br /><br />
      <img src="docs/screenshots/06-today-light.png" alt="Сегодня — Светлая тема" width="100%" />
    </td>
  </tr>
</table>
</details>

---

## Архитектура и стек

```text
Браузер / PWA ──HTTPS──▶ Внешний Nginx ──HTTP──▶ Frontend (Nginx + React 19 SPA)
                                                       │
                                                       ▼ /api, /static
                                              Backend (Django 5.2 + DRF + Gunicorn)
                                                ├──▶ PostgreSQL 16 (данные и кеш)
                                                ├──▶ Vault Media (AES-256-GCM файлы)
                                                └──▶ Worker (run_reminders → Web Push)
```

| Слой | Технологии |
|---|---|
| **Backend** | Python 3.12+, Django 5.2, Django REST Framework 3.16, Gunicorn, WhiteNoise |
| **Frontend** | React 19, TypeScript, Vite 8, Zustand 5, React Router 7, Leaflet, PWA |
| **База и хранение** | PostgreSQL 16 (prod) / SQLite (dev), `cryptography` (AES-256-GCM), Pillow, `pywebpush` |
| **Тестирование и CI** | Django `TestCase`, Vitest + Testing Library + jsdom, GitHub Actions |
| **Инфраструктура** | Docker, Docker Compose (включая шаблон под TrueNAS SCALE) |

---

## Структура репозитория

```text
.
├── .github/workflows/   # CI: тесты Django + typecheck, Vitest и сборка Vite
├── backend/             # Django 5.2 + DRF
│   ├── config/          #   настройки, маршрутизация, заголовки безопасности
│   ├── core/            #   пользователи, приглашения, сброс пароля, аватары, Bearer-токены, админка
│   ├── tasks/           #   списки, регулярные задачи, «Сегодня», оформление плиток
│   ├── calendars/       #   календари, события, вложения, дни рождения, геокодер
│   ├── notes/           #   заметки, зашифрованные картинки, архив, 30-дневная корзина
│   ├── wishlists/       #   вишлисты, резервы подарков, публичные ссылки
│   ├── vault/           #   AES-256-GCM хранилище, зоны обмена и группы
│   └── reminders/       #   настройки Web Push и фоновый воркер run_reminders
├── frontend/            # React 19 + TypeScript + Vite SPA + PWA
│   └── src/
│       ├── api/         #   axios-клиент с CSRF и типы API
│       ├── kiki/        #   движок маскота KIKI «Чёрная дыра» и реакции
│       ├── components/  #   UI-компоненты, сетки календаря, диалоги и плитки
│       ├── pages/       #   экраны приложения
│       ├── store/       #   состояние Zustand
│       └── styles/      #   темы OLED/Light, Dot-Matrix, космические обложки и узоры
├── infra/               # Docker Compose, шаблон TrueNAS SCALE, скрипт сборки и инструкции
└── docs/                # Справочник REST API и скриншоты интерфейса
```

---

## Быстрый старт

### 1. Запуск в Docker Compose

```bash
cp .env.example .env
# Задайте POSTGRES_PASSWORD, DJANGO_SECRET_KEY и VAULT_MASTER_KEY в .env
docker compose -f infra/docker-compose.yml --env-file .env up --build
```

Приложение откроется на `http://localhost:8080`. Для продакшена с внешним HTTPS/Nginx и **TrueNAS SCALE** смотрите [infra/INSTALL.md](infra/INSTALL.md) и [infra/DEPLOY.md](infra/DEPLOY.md).

### 2. Локальная разработка

<details>
<summary><b>Backend (Django на SQLite, без Postgres)</b></summary>

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

export DJANGO_DEBUG=true           # Windows PowerShell: $env:DJANGO_DEBUG="true"
python manage.py migrate
python manage.py createcachetable
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=dev-pass-12345 python manage.py ensure_superuser

python manage.py runserver 8000
python manage.py test
```

</details>

<details>
<summary><b>Frontend (React + Vite + Vitest)</b></summary>

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173 (проксирует /api на :8000)
npm run typecheck    # проверка типов TypeScript
npm test             # запуск тестов Vitest
npm run build        # production-сборка в dist/
```

</details>

Подробный перечень всех эндпоинтов вынесен в **[docs/API.md](docs/API.md)**.

---

## Безопасность

- **Регистрация только по приглашению:** одноразовые ссылки с ограниченным сроком жизни и отзывом; перебор входа ограничивается общим кешем в БД с учётом доверенных прокси (`NUM_PROXIES`).
- **Конвертное шифрование файлов и картинок заметок:** потоковый **AES-256-GCM** с уникальным ключом на каждый файл, проверкой целостности блоков и отдачей через API с `nosniff` и `sandbox`.
- **Изоляция доступа (404 вместо 403):** недоступные списки, календари, заметки, вишлисты и файлы неотличимы от несуществующих; приглашения не раскрывают содержимое до принятия.
- **Защита веб-слоя:** httpOnly-сессии + CSRF (`kiki_csrf`), отключённый открытый `/admin` в prod, строгие **CSP** и **HSTS**, пересохранение загружаемых изображений через Pillow (отсекает SVG и битые файлы), проверка доверенных push-доменов против SSRF и защита гостевых ссылок вишлиста (`noindex`, `Referrer-Policy: no-referrer`, лимиты подбора пароля).
- **Отсутствие секретов в репозитории:** все ключи и боевые конфигурации вынесены в `.env` / локальные файлы и заблокированы в `.gitignore`.
