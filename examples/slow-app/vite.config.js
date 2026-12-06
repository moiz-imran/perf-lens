import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Source maps let Lighthouse attribute unused bytes to individual modules (e.g. lodash).
export default defineConfig({
  plugins: [react()],
  build: { sourcemap: true },
});
