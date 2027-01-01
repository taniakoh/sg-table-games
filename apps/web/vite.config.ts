import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { previewTags } from './preview.js';

const server = process.env.GAME_SERVER ?? 'http://localhost:8790';

export default defineConfig({
  plugins: [react(), { name: 'link-preview', transformIndexHtml: () => previewTags(process.env.SITE_ADDRESS) }],
  build: {
    // Keep pictures as files: Discord only promises to allow files from our own address.
    assetsInlineLimit: 0,
    // React rarely changes and the game often does. Apart, a new version of the game leaves a phone's copy of React good.
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] } },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/ws': { target: server, ws: true }, '/api': { target: server } },
  },
});
