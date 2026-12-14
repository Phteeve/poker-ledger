import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative paths so the build works from any host or sub-path (GitHub Pages, Netlify, etc.).
  base: './',
});
