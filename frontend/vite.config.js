import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('d3-') || id.includes('victory-vendor')) return 'vendor-d3';
          if (id.includes('recharts')) return 'vendor-recharts';
          if (id.includes('exceljs')) return 'vendor-exceljs';
          return 'vendor-core';
        },
      },
    },
  },
});
