import type { BirthdayHit } from './birthdays'
import { ageText } from './birthdays'
import { plural } from './dates'

export interface TipText {
  heading: string
  /** «Исполняется 36 лет», либо пусто, если год не указан. */
  age: string
  date: string
  note: string
  jubilee: boolean
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

/** Слова подсказки KIKI. `days`: сколько дней от сегодня до дня рождения (отрицательное: уже прошёл). */
export function tipText(hit: BirthdayHit, days: number): TipText {
  const { name, day, month, note } = hit.birthday
  const heading =
    days === 0
      ? `${name}: сегодня день рождения!`
      : days === 1
        ? `${name}: день рождения завтра`
        : days > 1
          ? `${name}: день рождения через ${plural(days, 'день', 'дня', 'дней')}`
          : `${name}: день рождения был ${plural(-days, 'день', 'дня', 'дней')} назад`
  const age = hit.age === null ? '' : `${days >= 0 ? 'Исполняется' : 'Исполнилось'} ${ageText(hit.age)}`
  return { heading, age, date: `${day} ${MONTHS[month - 1]}`, note, jubilee: hit.jubilee }
}