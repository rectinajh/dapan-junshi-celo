import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

// 本地 `/`；静态子目录部署用 `VITE_BASE=/celo-junshi/`
const base = process.env.VITE_BASE || '/'

export default defineConfig({
  root,
  base,
  plugins: [react()],
  server: { port: 5177, host: true },
  preview: { port: 4177, host: true },
  build: { outDir: 'dist', emptyOutDir: true },
})
