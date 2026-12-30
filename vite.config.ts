import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { strictPort: true },
  build: {
    chunkSizeWarningLimit: 2400,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/monaco-editor/')) return 'monaco'
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
