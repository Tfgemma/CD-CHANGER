import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
export default defineConfig({ root: __dirname, base: './', plugins: [react()],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared'), '@src': path.resolve(__dirname, '../src') } },
  build: { outDir: path.resolve(__dirname, 'out'), emptyOutDir: true, rollupOptions: { input: path.resolve(__dirname, 'preview.html') } } })
