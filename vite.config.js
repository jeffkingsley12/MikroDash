import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const routerUrl = env.VITE_ROUTER_URL || 'https://192.168.88.1'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/router-api': {
          target: routerUrl,
          changeOrigin: true,
          secure: false,        // accepts MikroTik self-signed certs
          rewrite: (path) => path.replace(/^\/router-api/, '/rest'),
        },
      },
    },
  }
})
