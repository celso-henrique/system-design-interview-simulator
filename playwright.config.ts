import { defineConfig, devices } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
export default defineConfig({ testDir: './tests/e2e', use: { baseURL: 'http://127.0.0.1:3210' }, projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }], webServer: { command: 'npm run start', url: 'http://127.0.0.1:3210', env: { SDIS_FAKE_LLM: '1', SDIS_DATA_DIR: join(tmpdir(), `sdis-e2e-${randomUUID()}`) }, reuseExistingServer: false, timeout: 240_000 } });
