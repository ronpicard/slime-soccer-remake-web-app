import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Production builds use relative URLs (`./assets/...`) so the same `dist/` works on
// GitHub project pages (`/repo/`), user sites and `vite preview`.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'serve' ? '/' : './',
  test: { include: ['src/**/*.test.{ts,tsx}'] },
}))
