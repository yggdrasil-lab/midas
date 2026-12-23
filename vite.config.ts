import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const API_TARGET = process.env.PLUTUS_API_TARGET ?? 'http://localhost:8000'

export default defineConfig({
  cacheDir: 'node_modules/.cache/vite',
  plugins: [
    react(),
    VitePWA({
      selfDestroying: true,
      injectRegister: false,
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'apple-touch-icon-precomposed.png',
        'apple-touch-icon-180x180.png',
        'apple-touch-icon-180x180-precomposed.png',
        'apple-touch-icon-120x120.png',
      ],
      manifest: {
        name: 'Midas',
        short_name: 'Midas',
        description: 'Wealth as Time-Horizon & Financial Runway Companion.',
        theme_color: '#0b0a08',
        background_color: '#0b0a08',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
