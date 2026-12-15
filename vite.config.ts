import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'esnext',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          codemirror: [
            'codemirror',
            '@codemirror/lang-javascript',
            '@codemirror/state',
            '@codemirror/view',
            '@lezer/highlight',
          ],
          compiler: ['sucrase', 'acorn', 'diff'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
