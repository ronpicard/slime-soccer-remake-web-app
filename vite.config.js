import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev server uses `/`. Production builds use relative URLs (`./assets/...`) so the same
// `dist/` works on GitHub project pages (`/repo/`), user sites, and `vite preview` without
// hard-coding the repository name (which caused blank pages when BASE_PATH was wrong).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'serve' ? '/' : './',
}))
