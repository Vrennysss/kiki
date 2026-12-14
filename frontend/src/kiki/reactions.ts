import { confettiFrom, type KikiInstance } from './index'

type Reaction = (k: KikiInstance) => Promise<void>

/** Что KIKI делает в ответ на события приложения. */
export const RX = {
  done: async (k) => { k.emo('happy'); confettiFrom(k, 12); await k.fx('jump', 900); k.kick('squash', 0.14, 6, 4); await k.sleep(700) },
  alldone: async (k) => { k.emo('sparkle'); confettiFrom(k, 44); await k.fx('spin', 1050); k.kick('jelly', 0.12, 3, 1.8); await k.sleep(1600) },
  remind: async (k) => { k.emo('surprised'); k.bell(true); await k.fx('ring', 1500); k.bell(false); k.emo('happy'); await k.sleep(700) },
  invite: async (k) => { k.look(1, -1); await k.sleep(700); k.blinkNow(); await k.sleep(250); k.emo('surprised'); await k.sleep(700); k.emo('happy'); k.look(0, 0); await k.fx('wiggle', 1000) },
  denied: async (k) => { k.emo('sad'); await k.fx('no', 950); await k.sleep(1300) },
  annoyed: async (k) => { k.emo('angry'); await k.sleep(2300) },
  danger: async (k) => { k.emo('scared'); await k.sleep(2600) },
  deleted: async (k) => { k.emo('sad'); await k.sleep(1700) },
  upload: async (k) => {
    k.emo('thinking'); k.kick('wave', 0.06, 1.4, 0, 'demo')
    for (const [x, y] of [[-1, -0.3], [1, -0.3], [0, -1]]) { k.look(x, y); await k.sleep(500) }
    k.clearOsc(true); k.emo('cool'); await k.fx('nod', 1050); await k.sleep(900)
  },
  gift: async (k) => { k.emo('love'); await k.fx('heart', 1850); await k.sleep(800) },
  conflict: async (k) => { k.emo('suspicious'); await k.sleep(1000); k.blinkNow(); await k.sleep(1600) },
  empty: async (k) => { k.emo('bored'); await k.sleep(1500); k.blinkNow(); k.look(0.8, -0.5); await k.sleep(1600) },
  morning: async (k) => { k.emo('sleepy'); await k.sleep(1300); k.blinkNow(); await k.sleep(400); k.emo('happy'); k.shape('stretch'); await k.fx('jump', 900) },
  night: async (k) => { k.emo('sleepy'); await k.sleep(1700); k.emo('sleep'); await k.sleep(2400) },
  shy: async (k) => { k.emo('shy'); await k.sleep(2200) },
  laugh: async (k) => { k.emo('laugh'); await k.sleep(1800) },
  dizzy: async (k) => { k.emo('dizzy'); await k.fx('wobble', 2200) },
  wink: async (k) => { k.cls('wink', true); await k.sleep(450) },
  nod: async (k) => { k.emo('happy'); await k.fx('nod', 1050) },
  cheer: async (k) => { k.emo('happy'); k.kick('jelly', 0.12, 3.4, 2); await k.sleep(1300) },
  wake: async (k) => { k.emo('surprised'); await k.sleep(700); k.blinkNow(); await k.sleep(300) },
  bored: async (k) => { k.emo('bored'); await k.sleep(6000) },
  sleep: async (k) => { k.emo('sleepy'); await k.sleep(2500); k.emo('sleep'); await k.sleep(1e7) },
} satisfies Record<string, Reaction>

export type ReactionName = keyof typeof RX

/** Подписи для настроек: «Как KIKI реагирует». */
export const REACTION_CHIPS: [string, ReactionName][] = [
  ['Задача выполнена', 'done'],
  ['Все дела сделаны', 'alldone'],
  ['Напоминание', 'remind'],
  ['Новое приглашение', 'invite'],
  ['Нет доступа', 'denied'],
  ['Повторные ошибки', 'annoyed'],
  ['Удаление', 'danger'],
  ['Загрузка файла', 'upload'],
  ['Подарок выбран', 'gift'],
  ['Конфликт в календаре', 'conflict'],
  ['Пустой список', 'empty'],
  ['Тёмная тема', 'night'],
  ['Утро', 'morning'],
  ['Неловкий момент', 'shy'],
  ['Смешно', 'laugh'],
]
