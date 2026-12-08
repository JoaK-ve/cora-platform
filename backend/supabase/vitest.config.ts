import { defineConfig } from 'vitest/config';

// Tests de integración contra Supabase LOCAL (`supabase start`). Ver README.
export default defineConfig({
  test: {
    include: ['backend/supabase/tests-integration/**/*.test.ts'],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
