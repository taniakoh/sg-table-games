import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/ws': { target: process.env.GAME_SERVER ?? 'http://localhost:8790', ws: true } },
  },
});
