import { createRequire } from 'node:module';

import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from 'next/constants';
import { describe, expect, it } from 'vitest';

// Narrow view of the resolved Next.js config — only the fields under test.
type Rewrite = { source: string; destination: string };
type ResolvedConfig = {
  pageExtensions: string[];
  rewrites: () => Promise<Rewrite[]>;
};
type NextConfigFn = (
  phase: string,
  context: { defaultConfig: Record<string, unknown> }
) => ResolvedConfig | Promise<ResolvedConfig>;

// `next.config.js` is CommonJS and lives at the app root (outside `src/`).
// Use a real `require` so it loads untouched by Vite's transform pipeline,
// exercising the actual Sentry-wrapped export the build consumes.
const require = createRequire(import.meta.url);
const nextConfig = require('../../next.config.js') as NextConfigFn;

const resolveConfig = (phase: string) =>
  Promise.resolve(nextConfig(phase, { defaultConfig: {} }));

describe('next.config phase-aware pageExtensions', () => {
  it('excludes the dev.* route extensions from production builds', async () => {
    // This locks the production-exclusion guarantee: without `dev.*` in
    // `pageExtensions`, the dev-only `page.dev.tsx` / `route.dev.ts` files are
    // not recognized as routes and never enter the build or Docker image.
    const config = await resolveConfig(PHASE_PRODUCTION_BUILD);

    expect(config.pageExtensions).toEqual(['tsx', 'ts', 'jsx', 'js']);
    expect(config.pageExtensions).not.toContain('dev.tsx');
    expect(config.pageExtensions).not.toContain('dev.ts');
  });

  it('includes the dev.* route extensions in the development server', async () => {
    // Confirms the Sentry wrapper forwards `phase` and dev tooling is built in
    // when running `next dev`.
    const config = await resolveConfig(PHASE_DEVELOPMENT_SERVER);

    expect(config.pageExtensions).toContain('dev.tsx');
    expect(config.pageExtensions).toContain('dev.ts');
  });
});

describe('next.config dev rewrites', () => {
  it('routes the Gafaelfawr admin token listing to its mock in development', async () => {
    const config = await resolveConfig(PHASE_DEVELOPMENT_SERVER);

    expect(await config.rewrites()).toContainEqual({
      source: '/auth/api/v1/tokens',
      destination: '/api/dev/gafaelfawr/v1/tokens',
    });
  });

  it('routes the Gafaelfawr token change history to its mock in development', async () => {
    const config = await resolveConfig(PHASE_DEVELOPMENT_SERVER);

    expect(await config.rewrites()).toContainEqual({
      source: '/auth/api/v1/users/:username/token-change-history',
      destination:
        '/api/dev/gafaelfawr/v1/users/:username/token-change-history',
    });
  });

  it('routes the Gafaelfawr GitHub projects API to its mocks in development', async () => {
    const config = await resolveConfig(PHASE_DEVELOPMENT_SERVER);

    const rewrites = await config.rewrites();
    expect(rewrites).toContainEqual({
      source: '/auth/api/v1/github/projects',
      destination: '/api/dev/gafaelfawr/v1/github/projects',
    });
    expect(rewrites).toContainEqual({
      source: '/auth/api/v1/github/projects/:projectId',
      destination: '/api/dev/gafaelfawr/v1/github/projects/:projectId',
    });
  });

  it('routes the Gafaelfawr GitHub project templates API to its mocks in development', async () => {
    const config = await resolveConfig(PHASE_DEVELOPMENT_SERVER);

    const rewrites = await config.rewrites();
    expect(rewrites).toContainEqual({
      source: '/auth/api/v1/github/project-templates',
      destination: '/api/dev/gafaelfawr/v1/github/project-templates',
    });
    expect(rewrites).toContainEqual({
      source: '/auth/api/v1/github/project-templates/:name',
      destination: '/api/dev/gafaelfawr/v1/github/project-templates/:name',
    });
    expect(rewrites).toContainEqual({
      source: '/auth/api/v1/github/project-templates/:name/projects',
      destination:
        '/api/dev/gafaelfawr/v1/github/project-templates/:name/projects',
    });
  });

  it('routes nothing to the dev mocks in production builds', async () => {
    const config = await resolveConfig(PHASE_PRODUCTION_BUILD);

    // Sentry adds its own tunnel rewrites in every phase; none of the dev
    // mock rewrites may remain.
    const destinations = (await config.rewrites()).map(
      (rewrite) => rewrite.destination
    );
    expect(destinations.some((d) => d.startsWith('/api/dev/'))).toBe(false);
  });
});
