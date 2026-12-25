import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` makes every asset path relative, so the built site works on
// GitHub Pages at any repo path (e.g. https://you.github.io/whiskey_tater/)
// without extra config. HashRouter handles the in-app routes.
export default defineConfig({
  base: './',
  plugins: [react()],
  // The Firebase chunk (~570 kB) only loads when online saving is configured.
  build: { chunkSizeWarningLimit: 600 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
  },
});
