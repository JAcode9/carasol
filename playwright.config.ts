import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: process.env.CI ? 2 : 6, retries: 0, timeout: 30000,
  reporter: process.env.CI ? 'github' : 'line',
  use: { baseURL: 'http://localhost:4173/', locale: 'es-ES', timezoneId: 'Europe/Madrid', trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4173', url: 'http://localhost:4173/', reuseExistingServer: true },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'] } },
    { name: 'chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
