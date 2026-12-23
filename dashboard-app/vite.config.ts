import react from '@vitejs/plugin-react';
import { defineConfig, mergeConfig } from 'vite';
import { moduleConfig } from '../app-shared/viteShared';

const backend = { target: 'http://127.0.0.1:8000', changeOrigin: true };
// Asks two of the tools whether they are switched on; everything else it calls is under /auth.
const health = { '/workforce/health': backend, '/surgery/health': backend };

export default defineConfig(mergeConfig(
  moduleConfig({ appDir: import.meta.url, name: 'dashboard', apiPrefix: '/dashboard', port: 4190 }),
  {
    plugins: [react()],
    server: { proxy: health },
    preview: { proxy: health },
    test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
  },
));
