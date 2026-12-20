import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Optional Python file-processing service (see server/README.md).
      // Uploads and rendered slides are served by FastAPI; the app falls
      // back to local processing when this service is not running.
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true }
    }
  }
})
