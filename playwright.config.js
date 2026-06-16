const { defineConfig } = require('@playwright/test');
const path = require('path');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: false
  },
  webServer: {
    command: 'node scripts/serve.js',
    port: 4173,
    reuseExistingServer: true,
    cwd: path.resolve(__dirname)
  }
});
