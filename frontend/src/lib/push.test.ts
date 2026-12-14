import { describe, expect, it } from 'vitest'
import { deviceName, keyToBytes } from './push'

describe('keyToBytes', () => {
  it('разбирает base64url ключ VAPID в байты', () => {
    const key = 'BGgS2ocFihi1V8gnNEtlE2oupUU_DSVkq4IbDVCFawDa05KipFQ9-cjLt7IUH9PDpRZI7qGAZuyJYSBVQcd2sZE'
    const bytes = keyToBytes(key)
    expect(bytes.length).toBe(65)
    expect(bytes[0]).toBe(4) // несжатая точка P-256
  })
})

describe('deviceName', () => {
  it('называет браузер и систему', () => {
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130 Safari/537.36')).toBe('Chrome, Windows')
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36 Edg/130')).toBe('Edge, Windows')
    expect(deviceName('Mozilla/5.0 (Android 14) Firefox/130.0')).toBe('Firefox, Android')
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 17) AppleWebKit Version/17 Safari/604')).toBe('Safari, iOS')
  })
})
