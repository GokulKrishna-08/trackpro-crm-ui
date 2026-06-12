import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],

    // Proxy API calls to Spring Boot backend during local development.
    // Any request starting with /v1 or /actuator will be forwarded to port 8095.
    // This avoids CORS issues in development.
    server: {
      port: 3000,
      proxy: {
        '/v1': {
          target: env.VITE_API_BASE_URL || 'http://localhost:8095',
          changeOrigin: true,
        },
        '/actuator': {
          target: env.VITE_API_BASE_URL || 'http://localhost:8095',
          changeOrigin: true,
        },
      },
    },

    // Production build output directory
    build: {
      outDir: 'dist',
      sourcemap: true,
    },
  }
})
