import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Keep dependency discovery scoped to the app's declared frontend packages.
  optimizeDeps: {
    noDiscovery: true,
    include: ['react', 'react-dom/client', 'react-router-dom'],
  },
  server: { proxy: { '/api': 'http://localhost:5000' } },
})
