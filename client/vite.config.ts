import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mọi request /api và /socket.io được chuyển tới server NestJS (cổng 4000),
// nên client gọi API bằng đường dẫn tương đối, không lo CORS khi dev.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
});
