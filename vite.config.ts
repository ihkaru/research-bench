import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  // Relative base ensures seamless deployment on GitHub Pages (/repo-name/) or custom domains
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
