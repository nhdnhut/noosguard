import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The NoosGuard API (npm run dev:server) serves the console API, the
    // merchant API and the browser SDKs; the SPA proxies to it in development.
    proxy: {
      '/api': 'http://localhost:8787',
      '/v1': 'http://localhost:8787',
      '/sdk': 'http://localhost:8787',
      '/healthz': 'http://localhost:8787',
      '/noosid/api': 'http://localhost:8787',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-icons': ['@phosphor-icons/react'],
          'vendor-motion': ['framer-motion'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    globals: true,
    css: true,
    fileParallelism: false,
    testTimeout: 10000,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
