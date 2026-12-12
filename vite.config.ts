import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  // Firestore alone is ~570 kB before compression (~170 kB gzipped); it is loaded on its own, in parallel.
  build: { chunkSizeWarningLimit: 650 },
});
