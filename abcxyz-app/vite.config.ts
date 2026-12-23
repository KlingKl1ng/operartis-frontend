import { defineConfig, mergeConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { moduleConfig } from '../app-shared/viteShared';

// The page asks the backend under /abcxyz/…, beside its own files, just as on the live site: these paths go to the backend.
const backend = { target: 'http://127.0.0.1:8000', changeOrigin: true };

export default defineConfig(mergeConfig(
  moduleConfig({ appDir: import.meta.url, name: 'abcxyz', apiPrefix: '/abcxyz', port: 4188 }),
  {
    plugins: [react()],
    server: { proxy: { '^/abcxyz/(analyze|datasets|templates)(/|$)': backend } },
    preview: { proxy: { '^/abcxyz/(analyze|datasets|templates)(/|$)': backend } },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  },
));
