import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { previewTags } from './preview.js';

const server = process.env.GAME_SERVER ?? 'http://localhost:8790';

export default defineConfig({
  plugins: [react(), { name: 'link-preview', transformIndexHtml: () => previewTags(process.env.SITE_ADDRESS) }],
  // Keep pictures as files: Discord only promises to allow files from our own address.
  build: { assetsInlineLimit: 0 },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/ws': { target: server, ws: true }, '/api': { target: server } },
  },
});
