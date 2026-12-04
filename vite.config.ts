import { defineConfig } from 'vitest/config';

// Relative base so the built app also works inside the Capacitor native wrapper.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  // The solver tests search for counterpoints and are slow when many test files run at once.
  test: { testTimeout: 30_000 },
});
