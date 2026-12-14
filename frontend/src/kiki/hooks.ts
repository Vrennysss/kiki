import { useMemo } from 'react'
import { useAuth } from '../store/auth'
import { parseKikiConfig, type KikiConfig } from './index'

/** Внешний вид KIKI текущего пользователя. */
export function useMyKiki(): KikiConfig {
  const raw = useAuth((s) => s.user?.prefs?.kiki)
  return useMemo(() => parseKikiConfig(raw), [raw])
}
