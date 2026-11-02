import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://192.168.1.107:8000',
        changeOrigin: true,
        secure: false,
      },
      '/media': {
        target: 'http://192.168.1.107:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
