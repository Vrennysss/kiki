import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// В разработке фронтенд ходит в Django на :8000 (в проде это делает nginx).
const backend = process.env.VITE_BACKEND ?? 'http://localhost:8000'

// Django сверяет Origin с Host. Браузер шлёт Origin dev-сервера, поэтому подменяем его на адрес бэкенда
// (в проде обе стороны видят один домен, там подмена не нужна).
const proxy = {
  target: backend,
  changeOrigin: true, // Host тоже становится адресом бэкенда, и Origin с ним совпадает
  configure: (p: { on: (ev: string, cb: (req: { setHeader: (k: string, v: string) => void }) => void) => void }) =>
    p.on('proxyReq', (req) => req.setHeader('origin', backend)),
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // тест сверяет ключи значков с backend/core/icons.py
    fs: { allow: ['..'] },
    proxy: {
      '/api': proxy,
      '/django-admin': proxy,
      '/static': proxy,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    globals: false,
  },
})
