import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target:'http://127.0.0.1:3001',
        configure(proxy) {
          proxy.on('error', (error, _request, response) => {
            console.error(`[vite] API proxy error: ${error.message}`);
            if (!response.headersSent) {
              response.writeHead(502, { 'Content-Type': 'application/json' });
              response.end(JSON.stringify({ error: 'The API is temporarily unavailable.' }));
            }
          });
        },
      },
    },
  },
});
