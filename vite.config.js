import { env } from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_GROCERY_PREVIEW_DATA': JSON.stringify(env.VERCEL_ENV === 'preview'),
  },
})
