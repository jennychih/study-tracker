import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['tests/renderer/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/main/**/*.test.ts'],
  },
})
