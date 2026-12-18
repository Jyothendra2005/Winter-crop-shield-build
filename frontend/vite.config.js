import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '0.0.0.0', allowedHosts: ['sb-mvxl2ndotk7a.vercel.run'], proxy: { '/api': 'http://localhost:4000', '/health': 'http://localhost:4000' } },
})
