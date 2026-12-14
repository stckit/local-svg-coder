import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { createApi } from '../backend/src/api.mjs';
import { contentSecurityPolicy, host, port } from '../backend/src/local-config.mjs';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'editsvgcode-local-api',
      configureServer(server) {
        server.middlewares.use(createApi({ port }));
      },
    },
  ],
  server: {
    host,
    port,
    strictPort: true,
    cors: false,
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**', '**/providers.json*'],
    },
    headers: {
      'Content-Security-Policy': contentSecurityPolicy(true),
      'Referrer-Policy': 'no-referrer',
    },
  },
  build: { target: 'es2022' },
  test: { environment: 'jsdom' },
});
