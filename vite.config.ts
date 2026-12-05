import { defineConfig } from 'vitest/config';

// Relative base so the built app also works inside the Capacitor native wrapper.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  // the solver worker is a module worker (it imports the generator)
  worker: { format: 'es' },
  // The solver tests search for counterpoints and are slow when many test files run at once.
  test: { testTimeout: 30_000 },
});
