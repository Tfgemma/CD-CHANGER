import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'path'
export default defineConfig({ root: __dirname, base: './', plugins: [react(), viteSingleFile()],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared'), '@src': path.resolve(__dirname, '../src') } },
  build: { outDir: path.resolve(__dirname, 'single'), emptyOutDir: true, assetsInlineLimit: 100000000, rollupOptions: { input: path.resolve(__dirname, 'preview.html') } } })
