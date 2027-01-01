import type { SpaceColor } from '../api/types'
import { Mark } from './Mark'

export interface FileTypeMeta {
  id: string
  color: SpaceColor
  tag: string
  name: string
  inner: string
}

export interface GroupIconMeta {
  id: string
  name: string
  color: SpaceColor
  inner: string
}

/** 26 космических HUD-иконок типов файлов (viewBox="0 0 36 36"). */
export const VAULT_FILE_ICONS: Record<string, FileTypeMeta> = {
  "pdf": {
    "id": "pdf",
    "color": "rose",
    "tag": "PDF",
    "name": "PDF · Датапад",
    "inner": "<path d=\"M8.5 6.5 H22 L28 12.5 V29.5 H11.5 L8.5 26.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M22 6.5 V12.5 H28\"/>\n        <path d=\"M12.5 16.5 H23.5\"/>\n        <path d=\"M12.5 20.3 H21\"/>\n        <path d=\"M12.5 24.1 H17.5\"/>\n        <path d=\"M23.6 22.1 L24.2 23.6 L25.7 24.2 L24.2 24.8 L23.6 26.3 L23.0 24.8 L21.5 24.2 L23.0 23.6 Z\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "img": {
    "id": "img",
    "color": "sky",
    "tag": "JPG",
    "name": "Скан / Фото",
    "inner": "<path d=\"M6.5 12 V8.5 L8.5 6.5 H12\"/>\n        <path d=\"M24 6.5 H27.5 L29.5 8.5 V12\"/>\n        <path d=\"M29.5 24 V27.5 L27.5 29.5 H24\"/>\n        <path d=\"M12 29.5 H8.5 L6.5 27.5 V24\"/>\n        <circle cx=\"18\" cy=\"18.5\" r=\"5.1\" fill=\"currentColor\" fill-opacity=\"0.15\"/>\n        <path d=\"M12.95 17.52 A10.2 3.1 -22 1 0 20.95 14.28\"/>\n        <circle cx=\"24.8\" cy=\"10.8\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "zip": {
    "id": "zip",
    "color": "butter",
    "tag": "ZIP",
    "name": "Архив / Капсула",
    "inner": "<path d=\"M11.5 6.5 H24.5 L29.5 11.5 V24.5 L24.5 29.5 H11.5 L6.5 24.5 V11.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M18 6.5 V21.5\" stroke-opacity=\"0.45\"/>\n        <path d=\"M15.8 10.6 H18.5 M17.5 13.6 H20.2 M15.8 16.6 H18.5 M17.5 19.6 H20.2\"/>\n        <path d=\"M15 22.4 H21 V26.2 L19.6 27.6 H16.4 L15 26.2 Z\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <circle cx=\"18\" cy=\"24.9\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "doc": {
    "id": "doc",
    "color": "mint",
    "tag": "DOC",
    "name": "Документ / Журнал",
    "inner": "<path d=\"M11 6.5 H28.5 V25 L24.5 29.5 H7.5 V10 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M7.5 12.5 H28.5\"/>\n        <path d=\"M15.5 12.5 V29.5\"/>\n        <path d=\"M7.5 18.5 H28.5\"/>\n        <path d=\"M7.5 24 H27.2\"/>\n        <path d=\"M18.8 15.5 H24.6 M18.8 21.3 H23.2\"/>\n        <circle cx=\"25\" cy=\"9.5\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "media": {
    "id": "media",
    "color": "lilac",
    "tag": "MED",
    "name": "Медиа-сигнал",
    "inner": "<circle cx=\"18\" cy=\"18\" r=\"8\" fill=\"currentColor\" fill-opacity=\"0.13\"/>\n        <path d=\"M15.8 14.4 L22.1 18 L15.8 21.6 Z\" fill=\"currentColor\" fill-opacity=\"0.24\"/>\n        <path d=\"M8.5 10.7 A12.2 12.2 0 0 0 8.5 25.3\"/>\n        <path d=\"M27.5 10.7 A12.2 12.2 0 0 1 27.5 25.3\"/>\n        <circle cx=\"18\" cy=\"10\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "key": {
    "id": "key",
    "color": "peach",
    "tag": "KEY",
    "name": "Ключ / Файл",
    "inner": "<path d=\"M18 6.5 L27.5 12 V24 L18 29.5 L8.5 24 V12 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M18 13.4 L22.6 18 L18 22.6 L13.4 18 Z\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <path d=\"M18 6.5 V13.4 M18 22.6 V29.5 M6 18 H13.4 M22.6 18 H30\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "table": {
    "id": "table",
    "color": "mint",
    "tag": "XLS",
    "name": "Таблица",
    "inner": "<path d=\"M10.5 6.5 H28.5 V25.5 L25 29 H7.5 V9.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M10.5 6.5 H28.5 V12.5 H7.5 V9.5 Z\" fill=\"currentColor\" fill-opacity=\"0.16\" stroke=\"none\"/>\n        <path d=\"M7.5 12.5 H28.5\"/>\n        <path d=\"M14.5 12.5 V29 M21.5 12.5 V29\"/>\n        <path d=\"M7.5 18 H28.5 M7.5 23.5 H28.5\"/>\n        <circle cx=\"24.8\" cy=\"9.5\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "slides": {
    "id": "slides",
    "color": "peach",
    "tag": "PPT",
    "name": "Презентация",
    "inner": "<path d=\"M9.5 7 H26.5 L29.5 10 V21.5 L26.5 24.5 H9.5 L6.5 21.5 V10 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M18 24.5 V29 M12.5 29 H23.5\"/>\n        <circle cx=\"13.2\" cy=\"15.8\" r=\"3.4\" fill=\"currentColor\" fill-opacity=\"0.20\"/>\n        <path d=\"M13.2 12.4 V15.8 H16.6\"/>\n        <path d=\"M19.4 13.8 H25.2 M19.4 17.6 H23.6\"/>\n        <circle cx=\"25.6\" cy=\"10.4\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "markdown": {
    "id": "markdown",
    "color": "sky",
    "tag": "MD",
    "name": "Текст / Заметка",
    "inner": "<path d=\"M8.5 6.5 H22.5 L28 12 V29.5 H11.5 L8.5 26.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M22.5 6.5 V12 H28\"/>\n        <path d=\"M13.8 11.4 L12.7 18.2 M17.3 11.4 L16.2 18.2 M11.5 13.5 H18.5 M11.1 16.1 H18.1\"/>\n        <path d=\"M12 21.6 H24.2 M12 25 H20.2\"/>\n        <circle cx=\"23.4\" cy=\"16.2\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "code": {
    "id": "code",
    "color": "lilac",
    "tag": "CODE",
    "name": "Код / Скрипт",
    "inner": "<path d=\"M10.5 6.5 H25.5 L29.5 10.5 V25.5 L25.5 29.5 H10.5 L6.5 25.5 V10.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M13.8 14 L9.8 18 L13.8 22\"/>\n        <path d=\"M22.2 14 L26.2 18 L22.2 22\"/>\n        <path d=\"M19.8 12.6 L16.2 23.4\"/>\n        <circle cx=\"11.4\" cy=\"10.2\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"24.6\" cy=\"25.8\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "config": {
    "id": "config",
    "color": "butter",
    "tag": "JSON",
    "name": "Конфиг",
    "inner": "<path d=\"M9.5 6.5 H26.5 L29.5 9.5 V26.5 L26.5 29.5 H9.5 L6.5 26.5 V9.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M14.5 11.8 C12.7 11.8 12.2 12.8 12.2 14.5 V16 C12.2 17.2 11.4 18 10.2 18 C11.4 18 12.2 18.8 12.2 20 V21.5 C12.2 23.2 12.7 24.2 14.5 24.2\"/>\n        <path d=\"M21.5 11.8 C23.3 11.8 23.8 12.8 23.8 14.5 V16 C23.8 17.2 24.6 18 25.8 18 C24.6 18 23.8 18.8 23.8 20 V21.5 C23.8 23.2 23.3 24.2 21.5 24.2\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"2.2\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "database": {
    "id": "database",
    "color": "mint",
    "tag": "SQL",
    "name": "База данных",
    "inner": "<path d=\"M8.5 10.2 V25.8 A9.5 3.2 0 0 0 27.5 25.8 V10.2 Z\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <ellipse cx=\"18\" cy=\"10.2\" rx=\"9.5\" ry=\"3.2\" fill=\"currentColor\" fill-opacity=\"0.18\"/>\n        <path d=\"M8.5 15.4 A9.5 3.2 0 0 0 27.5 15.4\"/>\n        <path d=\"M8.5 20.6 A9.5 3.2 0 0 0 27.5 20.6\"/>\n        <circle cx=\"23.2\" cy=\"14.5\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"23.2\" cy=\"19.7\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"23.2\" cy=\"24.9\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "audio": {
    "id": "audio",
    "color": "lilac",
    "tag": "WAV",
    "name": "Аудио",
    "inner": "<path d=\"M9.5 7.5 H26.5 L29.5 10.5 V25.5 L26.5 28.5 H9.5 L6.5 25.5 V10.5 Z\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <path d=\"M11.2 15.5 V20.5 M14.6 12.8 V23.2 M18 10.6 V25.4 M21.4 13.4 V22.6 M24.8 15.8 V20.2\"/>\n        <circle cx=\"18\" cy=\"10.6\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"14.6\" cy=\"23.2\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "video": {
    "id": "video",
    "color": "rose",
    "tag": "MP4",
    "name": "Видео",
    "inner": "<path d=\"M9.5 7.5 H26.5 L29.5 10.5 V25.5 L26.5 28.5 H9.5 L6.5 25.5 V10.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M11 7.5 V28.5 M25 7.5 V28.5\"/>\n        <path d=\"M6.8 13 H11 M6.8 18 H11 M6.8 23 H11\"/>\n        <path d=\"M25 13 H29.2 M25 18 H29.2 M25 23 H29.2\"/>\n        <path d=\"M15.6 14.2 L21.8 18 L15.6 21.8 Z\" fill=\"currentColor\" fill-opacity=\"0.24\"/>"
  },
  "vector": {
    "id": "vector",
    "color": "sky",
    "tag": "SVG",
    "name": "Вектор / Чертёж",
    "inner": "<path d=\"M9 26.2 C9.5 13.5 26.5 13.5 27 26.2\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <path d=\"M9.5 12 H26.5\" stroke-opacity=\"0.65\"/>\n        <circle cx=\"8.5\" cy=\"12\" r=\"1.5\" fill=\"currentColor\" fill-opacity=\"0.24\"/>\n        <circle cx=\"27.5\" cy=\"12\" r=\"1.5\" fill=\"currentColor\" fill-opacity=\"0.24\"/>\n        <rect x=\"15.8\" y=\"9.8\" width=\"4.4\" height=\"4.4\" rx=\"0.8\" fill=\"currentColor\" fill-opacity=\"0.28\"/>\n        <rect x=\"7\" y=\"24.2\" width=\"4\" height=\"4\" rx=\"0.7\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <rect x=\"25\" y=\"24.2\" width=\"4\" height=\"4\" rx=\"0.7\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <circle cx=\"18\" cy=\"21.5\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "model3d": {
    "id": "model3d",
    "color": "peach",
    "tag": "GLB",
    "name": "3D-модель",
    "inner": "<path d=\"M18 6.5 L28 12.2 V23.8 L18 29.5 L8 23.8 V12.2 Z\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <path d=\"M18 6.5 L28 12.2 L18 18 L8 12.2 Z\" fill=\"currentColor\" fill-opacity=\"0.14\"/>\n        <path d=\"M18 18 V29.5\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"2.4\" fill=\"currentColor\" fill-opacity=\"0.24\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "font": {
    "id": "font",
    "color": "butter",
    "tag": "OTF",
    "name": "Шрифт",
    "inner": "<path d=\"M9.5 6.5 H26.5 L29.5 9.5 V26.5 L26.5 29.5 H9.5 L6.5 26.5 V9.5 Z\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <path d=\"M8.5 11.4 H27.5 M8.5 24.6 H27.5\" stroke-opacity=\"0.35\" stroke-dasharray=\"2.2 2\"/>\n        <path d=\"M12.2 24.6 L18 11.4 L23.8 24.6\"/>\n        <path d=\"M14.3 20.2 H21.7\"/>\n        <circle cx=\"18\" cy=\"11.4\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"12.2\" cy=\"24.6\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"23.8\" cy=\"24.6\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "ebook": {
    "id": "ebook",
    "color": "mint",
    "tag": "EPUB",
    "name": "Книга",
    "inner": "<path d=\"M6.8 10.6 L9 8.5 H16.5 L18 10.4 V27.4 L16.5 25.8 H6.8 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M29.2 10.6 L27 8.5 H19.5 L18 10.4 V27.4 L19.5 25.8 H29.2 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M10 13.6 H15 M10 17.2 H15 M10 20.8 H13.6\"/>\n        <path d=\"M21 13.6 H26 M21 17.2 H26 M21 20.8 H24.4\"/>\n        <circle cx=\"18\" cy=\"6.4\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "cert": {
    "id": "cert",
    "color": "rose",
    "tag": "CRT",
    "name": "Сертификат / ЭЦП",
    "inner": "<path d=\"M18 6.5 L27.5 10.2 V18.6 C27.5 23.8 23.2 27.6 18 29.5 C12.8 27.6 8.5 23.8 8.5 18.6 V10.2 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <circle cx=\"18\" cy=\"17.5\" r=\"4.9\" fill=\"currentColor\" fill-opacity=\"0.15\"/>\n        <path d=\"M18 13.7 L19.05 16.45 L21.8 17.5 L19.05 18.55 L18 21.3 L16.95 18.55 L14.2 17.5 L16.95 16.45 Z\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "pass": {
    "id": "pass",
    "color": "peach",
    "tag": "KDBX",
    "name": "Пароли / Секреты",
    "inner": "<path d=\"M13 15.2 V11.4 L15.6 8.2 H20.4 L23 11.4 V15.2\"/>\n        <path d=\"M10.2 15.2 H25.8 L28.2 17.6 V25.8 L25.2 28.8 H10.8 L7.8 25.8 V17.6 Z\" fill=\"currentColor\" fill-opacity=\"0.13\"/>\n        <circle cx=\"18\" cy=\"20.8\" r=\"2.0\" fill=\"currentColor\" fill-opacity=\"0.26\"/>\n        <path d=\"M18 22.8 V25.6\"/>\n        <path d=\"M11.4 21.4 H13.6 M22.4 21.4 H24.6\"/>"
  },
  "backup": {
    "id": "backup",
    "color": "butter",
    "tag": "BAK",
    "name": "Бэкап / Снимок",
    "inner": "<path d=\"M26.8 13.6 A9.8 9.8 0 1 0 27.6 19.8\"/>\n        <path d=\"M23.3 13.8 H27.2 V9.9\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"5.3\" fill=\"currentColor\" fill-opacity=\"0.15\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"1.8\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"26.4\" cy=\"23.4\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "link": {
    "id": "link",
    "color": "sky",
    "tag": "URL",
    "name": "Ссылка / Маяк",
    "inner": "<path d=\"M16.5 13 H10 L7 16 V20 L10 23 H16.5 L18.5 21 V15 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M19.5 13 H26 L29 16 V20 L26 23 H19.5 L17.5 21 V15 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M13.2 18 H22.8\"/>\n        <path d=\"M18 8.4 V10.6 M18 25.4 V27.6\" stroke-opacity=\"0.6\"/>\n        <circle cx=\"11.6\" cy=\"18\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"24.4\" cy=\"18\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "contact": {
    "id": "contact",
    "color": "rose",
    "tag": "VCF",
    "name": "Контакт",
    "inner": "<path d=\"M6.8 9.8 H25.2 L29.2 13.8 V26.2 H10.8 L6.8 22.2 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <circle cx=\"13.8\" cy=\"15.8\" r=\"2.7\" fill=\"currentColor\" fill-opacity=\"0.24\"/>\n        <path d=\"M9.8 22.8 C10.6 20.1 17 20.1 17.8 22.8\"/>\n        <path d=\"M19.8 15.2 H25.8 M19.8 18.8 H24.5 M19.8 22.4 H23.0\"/>\n        <circle cx=\"26.5\" cy=\"9.4\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "calendar": {
    "id": "calendar",
    "color": "mint",
    "tag": "ICS",
    "name": "Расписание",
    "inner": "<path d=\"M7.5 10.2 H28.5 V25.8 L25 29.3 H7.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M13 6.8 V11.8 M23 6.8 V11.8\"/>\n        <path d=\"M7.5 15.2 H28.5\"/>\n        <path d=\"M14.5 15.2 V29.3 M21.5 15.2 V29.3 M7.5 20.2 H28.5 M7.5 25 H27.4\" stroke-opacity=\"0.5\"/>\n        <circle cx=\"18\" cy=\"22.6\" r=\"1.8\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "log": {
    "id": "log",
    "color": "lilac",
    "tag": "LOG",
    "name": "Лог / Телеметрия",
    "inner": "<path d=\"M9.5 7.5 H26.5 L29.5 10.5 V25.5 L26.5 28.5 H9.5 L6.5 25.5 V10.5 Z\" fill=\"currentColor\" fill-opacity=\"0.12\"/>\n        <path d=\"M8.8 18.5 H27.2\" stroke-opacity=\"0.28\"/>\n        <path d=\"M9.4 18.5 H12.8 L15.2 12.2 L18.2 24.2 L20.7 15.6 L22.5 18.5 H26.6\"/>\n        <circle cx=\"15.2\" cy=\"12.2\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"25.2\" cy=\"11\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  "disk": {
    "id": "disk",
    "color": "sky",
    "tag": "ISO",
    "name": "Образ диска",
    "inner": "<circle cx=\"18\" cy=\"18\" r=\"11\" fill=\"currentColor\" fill-opacity=\"0.11\"/>\n        <path d=\"M11.6 14.3 A7.4 7.4 0 0 1 21.7 11.6\"/>\n        <path d=\"M24.4 21.7 A7.4 7.4 0 0 1 14.3 24.4\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"3.3\" fill=\"currentColor\" fill-opacity=\"0.22\"/>\n        <circle cx=\"18\" cy=\"18\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>\n        <path d=\"M20.4 20.4 L26 26\"/>\n        <circle cx=\"26.2\" cy=\"26.2\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  }
} as Record<string, FileTypeMeta>

/** 25 космических HUD-иконок категорий и групп хранилища (viewBox="0 0 18 18"). */
export const VAULT_GROUP_ICONS: GroupIconMeta[] = [
  {
    "id": "all",
    "name": "Все файлы",
    "color": "lilac",
    "inner": "<circle class=\"gi-fill\" cx=\"9\" cy=\"9\" r=\"6.5\"/>\n        <path d=\"M9 4.7 L10.05 7.95 L13.3 9 L10.05 10.05 L9 13.3 L7.95 10.05 L4.7 9 L7.95 7.95 Z\" fill=\"currentColor\" fill-opacity=\"0.24\" stroke-width=\"1.25\"/>\n        <circle cx=\"13.8\" cy=\"4.2\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "passports",
    "name": "Паспорта",
    "color": "sky",
    "inner": "<path class=\"gi-fill\" d=\"M2 4.3 H13.4 L16 6.9 V13.7 H4.6 L2 11.1 Z\"/>\n        <circle cx=\"6.2\" cy=\"8.1\" r=\"1.35\" fill=\"currentColor\" fill-opacity=\"0.28\"/>\n        <path d=\"M4.4 11.35 C4.9 10.45 7.5 10.45 8 11.35\"/>\n        <path d=\"M9.8 7.5 H13.6 M9.8 10.3 H12.5\"/>"
  },
  {
    "id": "contracts",
    "name": "Договоры",
    "color": "mint",
    "inner": "<path class=\"gi-fill\" d=\"M3.4 2.1 H11.3 L14.6 5.4 V15.9 H5.8 L3.4 13.5 Z\"/>\n        <path d=\"M11.1 2.1 V5.5 H14.5\"/>\n        <path d=\"M6 7.8 H11.8 M6 10.4 H9.6\"/>\n        <path d=\"M11.3 10.9 L11.8 12.1 L13 12.6 L11.8 13.1 L11.3 14.3 L10.8 13.1 L9.6 12.6 L10.8 12.1 Z\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "medicine",
    "name": "Медицина",
    "color": "rose",
    "inner": "<path class=\"gi-fill\" d=\"M9 1.9 L15.1 5.4 V12.6 L9 16.1 L2.9 12.6 V5.4 Z\"/>\n        <path d=\"M9 6.1 V11.9 M6.1 9 H11.9\"/>"
  },
  {
    "id": "none",
    "name": "Без группы",
    "color": "muted",
    "inner": "<path d=\"M5.4 2.4 H12.6 L15.6 5.4 V12.6 L12.6 15.6 H5.4 L2.4 12.6 V5.4 Z\" stroke-dasharray=\"3.3 2.2\"/>\n        <circle cx=\"9\" cy=\"9\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "finance",
    "name": "Финансы / Банк",
    "color": "butter",
    "inner": "<path class=\"gi-fill\" d=\"M2 4.6 H13.8 L16 6.8 V13.4 H4.2 L2 11.2 Z\"/>\n        <path d=\"M2 7.5 H16\"/>\n        <rect x=\"4.6\" y=\"9.6\" width=\"2.8\" height=\"2\" rx=\"0.4\" fill=\"currentColor\" fill-opacity=\"0.26\"/>\n        <circle cx=\"12.8\" cy=\"10.6\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "home",
    "name": "Дом / Недвижимость",
    "color": "peach",
    "inner": "<path class=\"gi-fill\" d=\"M9 2.2 L15.4 7.3 V15.2 H2.6 V7.3 Z\"/>\n        <path d=\"M7.1 15.2 V10.8 L9 9.5 L10.9 10.8 V15.2\"/>\n        <circle cx=\"9\" cy=\"6.1\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "auto",
    "name": "Авто / Транспорт",
    "color": "sky",
    "inner": "<path class=\"gi-fill\" d=\"M2.6 10.2 L4.8 5.4 H13.2 L15.4 10.2 V13.6 H2.6 Z\"/>\n        <path d=\"M4.2 9.3 H13.8\"/>\n        <path d=\"M4.6 13.6 V15.2 M13.4 13.6 V15.2\"/>\n        <circle cx=\"5.4\" cy=\"11.5\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"12.6\" cy=\"11.5\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "travel",
    "name": "Путешествия / Билеты",
    "color": "sky",
    "inner": "<path d=\"M2.8 14.5 Q7.2 13.8 10.4 9.8\" stroke-dasharray=\"2.4 1.8\"/>\n        <path class=\"gi-fill\" d=\"M15.4 2.6 L12.6 10.4 L10.4 7.6 L7.6 5.4 Z\"/>\n        <circle cx=\"3.1\" cy=\"14.3\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "work",
    "name": "Работа / Карьера",
    "color": "lilac",
    "inner": "<path class=\"gi-fill\" d=\"M2.2 6.2 H15.8 V13.4 L13.8 15.2 H4.2 L2.2 13.4 Z\"/>\n        <path d=\"M6.6 6.2 V4.3 L7.7 3.2 H10.3 L11.4 4.3 V6.2\"/>\n        <path d=\"M2.2 9.8 H15.8\"/>\n        <circle cx=\"9\" cy=\"9.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "study",
    "name": "Учёба / Дипломы",
    "color": "lilac",
    "inner": "<path class=\"gi-fill\" d=\"M9 3.1 L15.8 6.8 L9 10.5 L2.2 6.8 Z\"/>\n        <path d=\"M5.2 8.7 V12.5 C5.2 13.8 7 14.8 9 14.8 C11 14.8 12.8 13.8 12.8 12.5 V8.7\"/>\n        <path d=\"M15 7.4 V12.2\"/>\n        <circle cx=\"15\" cy=\"12.8\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "family",
    "name": "Семья / Близкие",
    "color": "rose",
    "inner": "<path class=\"gi-fill\" d=\"M9 15.2 L3.1 9.5 C1.8 8.1 2.1 5.3 4.1 4.3 C5.8 3.4 7.8 4.2 9 5.9 C10.2 4.2 12.2 3.4 13.9 4.3 C15.9 5.3 16.2 8.1 14.9 9.5 Z\"/>\n        <path d=\"M7.3 8.1 H10.7\"/>\n        <circle cx=\"6.3\" cy=\"8.1\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"11.7\" cy=\"8.1\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "pets",
    "name": "Питомцы",
    "color": "peach",
    "inner": "<path class=\"gi-fill\" d=\"M5.5 12.2 C5.5 10.1 7.1 9.1 9 9.1 C10.9 9.1 12.5 10.1 12.5 12.2 C12.5 13.8 11.1 14.9 9 14.9 C6.9 14.9 5.5 13.8 5.5 12.2 Z\"/>\n        <circle cx=\"4.1\" cy=\"8.2\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"7.0\" cy=\"5.2\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"11.0\" cy=\"5.2\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"13.9\" cy=\"8.2\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "tech",
    "name": "Техника / Гарантии",
    "color": "sky",
    "inner": "<path class=\"gi-fill\" d=\"M6.2 5 H11.8 L13 6.2 V11.8 L11.8 13 H6.2 L5 11.8 V6.2 Z\"/>\n        <path d=\"M7.2 2.4 V5 M10.8 2.4 V5 M7.2 13 V15.6 M10.8 13 V15.6\"/>\n        <path d=\"M2.4 7.2 H5 M2.4 10.8 H5 M13 7.2 H15.6 M13 10.8 H15.6\"/>\n        <circle cx=\"9\" cy=\"9\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "taxes",
    "name": "Налоги / Квитанции",
    "color": "butter",
    "inner": "<path class=\"gi-fill\" d=\"M3.8 2.3 H12.4 L14.4 4.3 V15.5 L12.3 14 L10.2 15.5 L8.1 14 L6 15.5 L3.8 14 Z\"/>\n        <path d=\"M6.3 6.6 H11.8 M6.3 9.2 H11.8 M6.3 11.7 H9.4\"/>\n        <circle cx=\"11.6\" cy=\"11.7\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "insurance",
    "name": "Страховки",
    "color": "mint",
    "inner": "<path class=\"gi-fill\" d=\"M9 2 L14.8 4.6 V9.4 C14.8 12.8 12.3 15 9 16.1 C5.7 15 3.2 12.8 3.2 9.4 V4.6 Z\"/>\n        <path d=\"M6.4 9.1 L8.2 11 L11.8 7.1\"/>"
  },
  {
    "id": "invest",
    "name": "Инвестиции",
    "color": "mint",
    "inner": "<path d=\"M2.6 15 H15.4\" stroke-opacity=\"0.45\"/>\n        <path d=\"M3 12.6 L6.8 9.2 L9.8 10.8 L14.1 4.9 V15 H3 Z\" fill=\"currentColor\" fill-opacity=\"0.12\" stroke=\"none\"/>\n        <path d=\"M3 12.6 L6.8 9.2 L9.8 10.8 L14.1 4.9\"/>\n        <path d=\"M14.1 2.4 L14.65 4.05 L16.3 4.6 L14.65 5.15 L14.1 6.8 L13.55 5.15 L11.9 4.6 L13.55 4.05 Z\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"6.8\" cy=\"9.2\" r=\"1.0\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "projects",
    "name": "Проекты / Идеи",
    "color": "butter",
    "inner": "<path class=\"gi-fill\" d=\"M9 2.2 L13.5 5.3 V9.5 L11.2 12 H6.8 L4.5 9.5 V5.3 Z\"/>\n        <path d=\"M7.1 14.2 H10.9 M7.8 15.9 H10.2\"/>\n        <path d=\"M9 5.3 L9.65 7.15 L11.5 7.8 L9.65 8.45 L9 10.3 L8.35 8.45 L6.5 7.8 L8.35 7.15 Z\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "servers",
    "name": "Серверы / IT",
    "color": "sky",
    "inner": "<path class=\"gi-fill\" d=\"M2.5 3.3 H13.8 L15.5 5 V7.8 H2.5 Z\"/>\n        <path class=\"gi-fill\" d=\"M2.5 10.2 H15.5 V13 L13.8 14.7 H2.5 Z\"/>\n        <path d=\"M8.8 5.6 H12.6 M8.8 12.4 H12.6\"/>\n        <circle cx=\"5.2\" cy=\"5.6\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"5.2\" cy=\"12.4\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "photos",
    "name": "Фотоархив",
    "color": "rose",
    "inner": "<path class=\"gi-fill\" d=\"M2.2 5.4 H5.4 L6.7 3.6 H11.3 L12.6 5.4 H15.8 V13 L14 14.8 H4 L2.2 13 Z\"/>\n        <circle cx=\"9\" cy=\"9.9\" r=\"2.7\" fill=\"currentColor\" fill-opacity=\"0.20\"/>\n        <circle cx=\"9\" cy=\"9.9\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>\n        <circle cx=\"13.5\" cy=\"7.4\" r=\"0.85\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "books",
    "name": "Книги / Библиотека",
    "color": "lilac",
    "inner": "<path class=\"gi-fill\" d=\"M2.5 3.3 H5.6 V14.8 H2.5 Z\"/>\n        <path class=\"gi-fill\" d=\"M6.6 2.5 H9.7 V14.8 H6.6 Z\"/>\n        <path class=\"gi-fill\" d=\"M10.9 4.5 L13.7 3.7 L15.7 14.1 L12.9 14.9 Z\"/>\n        <path d=\"M3.4 6 H4.7 M7.5 5.4 H8.8\"/>"
  },
  {
    "id": "recipes",
    "name": "Рецепты / Кухня",
    "color": "peach",
    "inner": "<path class=\"gi-fill\" d=\"M2.5 9.2 H15.5 L13.6 14.2 H4.4 Z\"/>\n        <path d=\"M6.2 15.8 H11.8\"/>\n        <path d=\"M6.2 6.8 V4.4 M9 6.2 V2.9 M11.8 6.8 V4.4\"/>"
  },
  {
    "id": "sport",
    "name": "Спорт / Здоровье",
    "color": "mint",
    "inner": "<path class=\"gi-fill\" d=\"M4.6 2.5 H13.4 L15.8 4.9 V13.1 L13.4 15.5 H4.6 L2.2 13.1 V4.9 Z\"/>\n        <path d=\"M3.8 9.2 H6.4 L7.8 5.9 L10.2 12.4 L11.6 9.2 H14.2\"/>\n        <circle cx=\"7.8\" cy=\"5.9\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>"
  },
  {
    "id": "gifts",
    "name": "Подарки / Праздники",
    "color": "rose",
    "inner": "<path class=\"gi-fill\" d=\"M3 7.3 H15 V13.7 L13.4 15.3 H4.6 L3 13.7 Z\"/>\n        <path d=\"M2.4 7.3 H15.6 M9 7.3 V15.3\"/>\n        <path d=\"M9 7.3 L5.8 4.6 L7.5 3.1 L9 5.5 L10.5 3.1 L12.2 4.6 Z\" fill=\"currentColor\" fill-opacity=\"0.22\"/>"
  },
  {
    "id": "secret",
    "name": "Секретное / Сейф",
    "color": "peach",
    "inner": "<path class=\"gi-fill\" d=\"M6.1 2.2 H11.9 L15.8 6.1 V11.9 L11.9 15.8 H6.1 L2.2 11.9 V6.1 Z\"/>\n        <circle cx=\"9\" cy=\"9\" r=\"3.2\" fill=\"currentColor\" fill-opacity=\"0.18\"/>\n        <path d=\"M9 5.8 V3.8 M9 12.2 V14.2 M5.8 9 H3.8 M12.2 9 H14.2\"/>\n        <circle cx=\"9\" cy=\"9\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/>"
  }
] as GroupIconMeta[]

const GROUP_ICON_MAP = new Map<string, GroupIconMeta>(VAULT_GROUP_ICONS.map((g) => [g.id, g]))

/** Иконки, доступные пользователю для выбора в GroupFormDialog (без служебных all/none). */
export const PICKABLE_GROUP_ICONS = VAULT_GROUP_ICONS.filter((g) => g.id !== 'all' && g.id !== 'none')

const EXT_TO_TYPE: Record<string, string> = {
  pdf: 'pdf',
  jpg: 'img', jpeg: 'img', png: 'img', webp: 'img', gif: 'img', heic: 'img', avif: 'img', bmp: 'img',
  zip: 'zip', rar: 'zip', '7z': 'zip', gz: 'zip', bz2: 'zip', xz: 'zip',
  doc: 'doc', docx: 'doc', rtf: 'doc', odt: 'doc', pages: 'doc',
  xlsx: 'table', xls: 'table', csv: 'table', ods: 'table', numbers: 'table',
  pptx: 'slides', ppt: 'slides', odp: 'slides',
  md: 'markdown', txt: 'markdown',
  py: 'code', ts: 'code', tsx: 'code', js: 'code', jsx: 'code', html: 'code', css: 'code', sh: 'code', rs: 'code', go: 'code', java: 'code', cpp: 'code', c: 'code',
  json: 'config', yaml: 'config', yml: 'config', toml: 'config', ini: 'config', conf: 'config', xml: 'config',
  db: 'database', sqlite: 'database', sqlite3: 'database', sql: 'database',
  mp3: 'audio', wav: 'audio', flac: 'audio', ogg: 'audio', m4a: 'audio', aac: 'audio', opus: 'audio',
  mp4: 'video', mov: 'video', mkv: 'video', webm: 'video', avi: 'video',
  svg: 'vector', fig: 'vector', ai: 'vector', eps: 'vector', dwg: 'vector', dxf: 'vector',
  glb: 'model3d', gltf: 'model3d', obj: 'model3d', stl: 'model3d', fbx: 'model3d', blend: 'model3d',
  ttf: 'font', otf: 'font', woff: 'font', woff2: 'font',
  epub: 'ebook', fb2: 'ebook', djvu: 'ebook', mobi: 'ebook',
  crt: 'cert', cer: 'cert', p12: 'cert', pfx: 'cert', sig: 'cert', p7s: 'cert',
  kdbx: 'pass', env: 'pass',
  key: 'key', pem: 'key', pub: 'key', ppk: 'key',
  bak: 'backup', tar: 'backup', tgz: 'backup', dump: 'backup',
  url: 'link', webloc: 'link',
  vcf: 'contact',
  ics: 'calendar',
  log: 'log', trace: 'log',
  iso: 'disk', dmg: 'disk', vmdk: 'disk',
}

/** Определяет космический тип файла и короткий тег расширения по имени. */
export function detectVaultFileType(filename: string): { meta: FileTypeMeta; ext: string } {
  const m = filename.toLowerCase().match(/\.([a-z0-9]{1,8})$/)
  const ext = m ? m[1] : ''
  const id = (ext && EXT_TO_TYPE[ext]) || 'key'
  const meta = VAULT_FILE_ICONS[id] ?? VAULT_FILE_ICONS.key
  return { meta, ext: (ext || meta.tag).toUpperCase().slice(0, 5) }
}

/** Космическая HUD-иконка типа файла в скошенном слоте 38×38. */
export function VaultFileIcon({ filename, className }: { filename: string; className?: string }) {
  const { meta } = detectVaultFileType(filename)
  return (
    <span className={`vf-slot c-${meta.color}${className ? ` ${className}` : ''}`} title={meta.name} aria-hidden="true">
      <svg className="ftype-ico" viewBox="0 0 36 36" dangerouslySetInnerHTML={{ __html: meta.inner }} />
    </span>
  )
}

/** Космическая HUD-иконка категории/группы хранилища (с фолбэком на Mark для старых иконок). */
export function VaultGroupIcon({
  name,
  color,
  size = 17,
  className,
}: {
  name?: string
  color?: SpaceColor
  size?: number
  className?: string
}) {
  const key = name || 'none'
  const hud = GROUP_ICON_MAP.get(key)
  if (hud) {
    return (
      <svg
        className={`grp-ico${color ? ` c-${color}` : ''}${className ? ` ${className}` : ''}`}
        width={size}
        height={size}
        viewBox="0 0 18 18"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: hud.inner }}
      />
    )
  }
  return <Mark name={key} color={color} className={className} />
}

/** Выбор космической иконки категории в GroupFormDialog. */
export function VaultGroupIconPicker({
  value,
  color,
  onChange,
}: {
  value: string
  color: SpaceColor
  onChange: (v: string) => void
}) {
  return (
    <div className="vg-pick" role="group" aria-label="Значок группы">
      <button
        type="button"
        className={`vg-opt${value === '' ? ' on' : ''}`}
        aria-pressed={value === ''}
        title="Без значка"
        aria-label="Без значка"
        onClick={() => onChange('')}
      >
        <VaultGroupIcon name="none" size={17} />
      </button>
      {PICKABLE_GROUP_ICONS.map((g) => (
        <button
          key={g.id}
          type="button"
          className={`vg-opt c-${color}${value === g.id ? ' on' : ''}`}
          aria-pressed={value === g.id}
          title={g.name}
          aria-label={g.name}
          onClick={() => onChange(g.id)}
        >
          <VaultGroupIcon name={g.id} color={color} size={17} />
        </button>
      ))}
    </div>
  )
}
