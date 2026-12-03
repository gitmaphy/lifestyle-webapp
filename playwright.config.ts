import { defineConfig, devices } from '@playwright/test'

const PORT = '4173'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    port: Number(PORT),
    // Always build and serve fresh so E2E never tests a stale preview.
    reuseExistingServer: false,
    timeout: 120_000,
    // Test builds include the /ui-kit preview (sample data); production builds never do.
    env: { VITE_ENABLE_UI_KIT: 'true' },
  },
})
