import brand from '../../packages/shared/src/brand.json';
import { defineConfig } from 'vitest/config';

const env = {
  NODE_ENV: 'test',
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ??
    `postgresql://${brand.slug}:${brand.slug}@localhost:5432/${brand.slug}_test`,
  JWT_SECRET: 'test-secret-that-is-long-enough',
};

export default defineConfig({
  test: {
    environment: 'node',
    env,
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup.ts'],
    fileParallelism: false,
    hookTimeout: 60000,
  },
});
