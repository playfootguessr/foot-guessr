/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths, so the same build works at a domain root or in a GitHub Pages subfolder.
  base: './',
  plugins: [react(), tailwindcss()],
  assetsInclude: ['**/*.glb'],
  test: { include: ['src/**/*.test.ts'] },
})
