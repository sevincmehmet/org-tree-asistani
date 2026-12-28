import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Backend yalnız 5173'e izin veriyor (CORS); port doluysa başka porta kayıp 403 almasın.
  server: { port: 5173, strictPort: true },
  // React + framer-motion + d3 tek pakette ~520 kB (gzip ~170 kB); demo için kabul edilebilir.
  build: { chunkSizeWarningLimit: 700 },
})
