import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type PluginOption } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const singleFile = process.env.SINGLE_FILE === '1'

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the project site at /starlinker/. The dev server stays at /.
  base: singleFile ? './' : command === 'serve' ? '/' : '/starlinker/',
  plugins: [react(), tailwindcss(), singleFile ? viteSingleFile() : null].filter(Boolean) as PluginOption[],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4317,
    strictPort: true,
  },
}))
