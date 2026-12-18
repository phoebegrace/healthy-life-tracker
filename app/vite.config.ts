import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Builds into the repo root so GitHub Pages (main branch, root) keeps serving
// https://phoebegrace.github.io/healthy-life-tracker/ with no settings change.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { outDir: '..', emptyOutDir: false, assetsDir: 'assets' },
})
