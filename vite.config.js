import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub project pages live at https://<user>.github.io/<repo>/ — set BASE_PATH in CI.
// Local dev and `npm run preview` after plain `npm run build` use '/'.
const base = process.env.BASE_PATH?.trim() || '/'

export default defineConfig({
  plugins: [react()],
  base: base.endsWith('/') ? base : `${base}/`,
})
