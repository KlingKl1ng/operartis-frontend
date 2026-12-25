import { defineConfig, mergeConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { moduleConfig } from '../app-shared/viteShared';

// The forecaster is older than the other modules: its part of the backend has no path of its own.
const backend = { target: 'http://127.0.0.1:8000', changeOrigin: true };
const proxy = Object.fromEntries(['/forecast-capabilities', '/batch_init', '/batch_status', '/batch_cancel', '/batch_structure', '/export-fast', '/data/', '/datasets'].map((path) => [path, backend]));

export default defineConfig(mergeConfig(
  moduleConfig({ appDir: import.meta.url, name: 'forecaster', apiPrefix: '/forecaster', port: 4186 }),
  {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', '../app-shared/look/**/*.test.{ts,tsx}'],
    },
  },
));
