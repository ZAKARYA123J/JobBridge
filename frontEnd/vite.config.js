import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { guijam } from 'guijam/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [guijam(), react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000/',
        changeOrigin: true,
      },
      '/storage': {
        target: 'http://127.0.0.1:8000/',
        changeOrigin: true,
      },
    },
  },
})
