import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const isGhDeploy = process.env.DEPLOY_GH === '1';

export default defineConfig({
  base: isGhDeploy ? '/toeic-voca/' : '/',
  cacheDir: path.join(os.homedir(), 'Library/Caches/toeic-voca-vite'),
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'robots.txt', 'data/voca.enc.json'],
      manifest: {
        name: 'VOCA 30',
        short_name: 'VOCA 30',
        description: 'Personal flashcard study app',
        theme_color: '#111214',
        background_color: '#111214',
        display: 'standalone',
        start_url: './',
        scope: './',
        lang: 'ko',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
