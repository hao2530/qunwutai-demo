import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        legacy: fileURLToPath(new URL('./legacy.html', import.meta.url)),
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@/components': fileURLToPath(new URL('./legacy/src/components', import.meta.url)), '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
