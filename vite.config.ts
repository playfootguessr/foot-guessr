/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths, so the same build works at a domain root or in a GitHub Pages subfolder.
  base: './',
  plugins: [react(), tailwindcss()],
  assetsInclude: ['**/*.glb'],
  // vmThreads: the default threads/forks pools crash on Node 26 ("reading 'config'"); vm pool works.
  test: { include: ['src/**/*.test.ts'], pool: 'vmThreads' },
})
