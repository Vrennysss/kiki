/** Лёгкий in-memory кэш последних данных страниц (stale-while-revalidate):
 * при возврате на страницу сразу показывает последние данные без мигания пустым экраном,
 * а свежие данные тихо обновляются в фоне. Очищается при выходе из аккаунта и в тестах. */
const store = new Map<string, unknown>()

export function getPageCache<T>(key: string): T | undefined {
  return store.get(key) as T | undefined
}

export function setPageCache<T>(key: string, value: T): void {
  store.set(key, value)
}

export function clearPageCache(): void {
  store.clear()
}
