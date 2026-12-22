# k9x-frontend

pnpm/turbo monorepo with a SolidJS PWA and a component library. Uses Vite 7, SolidJS, Vitest, Playwright, and Storybook/Chromatic.

## Requirements and setup

- Node v24.11.1 (`.nvmrc`).
- pnpm 10.30.0 (`packageManager` and `preinstall` with `only-allow pnpm`).
- Enable Corepack and prepare pnpm before installing:
  - `make install-tools` (nvm uses the `.nvmrc` version + prepares pnpm via Corepack according to `packageManager`)
  - `pnpm install`

## Project structure

- `ui/app`: SolidJS + Vite PWA, Playwright for E2E and Vitest for unit tests.
- `ui/library`: SolidJS component library with Vite, Storybook 10/Chromatic, and Vitest.
- `configuration/my-vitest`: shared Vitest preset.
- `coverage_processor`: utilities to merge coverage and junit.

## Local development

- `pnpm dev`: the app on `http://localhost:5173`, against the backend on `http://localhost:4000`.
- `pnpm --filter ./ui/app run start:standalone`: the same app against the remote Apidog mock, which can be behind the contract.
- `pnpm oas:types`: generates the API types from `../k9x-oas-definition/openapi.yaml`, so that repository has to be cloned next to this one. The result is committed.
- `pnpm --filter ./ui/app run preview`: serves the built app.
- `pnpm build`: `turbo run build -- --mode ${CI_BUILD_ENV}` (uses `CI_BUILD_ENV` to select the mode for each package build).

## Quality and formatting

- `pnpm lint`: Biome 2 (`biome check .`) — formatting + lint rules for the whole repo, configured in `biome.json`. Warnings do not fail the command; errors do.
- `pnpm lint:fix`: same pass applying every safe fix.
- `pnpm format`: Biome formatter only (`biome format --write .`), covering TS/TSX/JS/JSON/CSS.
- `pnpm typecheck`: runs TypeScript checks for app, Playwright, library, shared config, and coverage processor.
- `make verify`: lint, types and unit tests, at the same time. `make e2e` runs Playwright.
- Pre-commit via Make: `make pre-commit` runs `pnpm lint` + unit tests.

## Tests and coverage

- Unit (Vitest, app + library):
  - `pnpm test:unit:coverage` generates coverage in `.reports/test/unit/coverage` and junit/Sonar in `.reports/test/unit` + `.reports/sonar/unit`.
  - `pnpm unit:coverage-merge` merges coverage from app and library; `pnpm unit:junit-merge` merges JUnit reports.
- E2E (Playwright, Chromium):
  - `pnpm test:e2e:coverage` launches the app in standalone mode and runs the Playwright suite against Chromium.
  - Reports are written to `ui/app/.reports/test/e2e/junit.xml`, `ui/app/.reports/test/e2e/playwright`, `ui/app/.reports/test/e2e/coverage`, and `ui/app/.reports/sonar/e2e/sonar.xml`.
- Combined coverage:
  - `pnpm total:coverage-merge` mixes merged unit coverage with Playwright E2E coverage and writes `lcov.info` and `cobertura-coverage.xml` to `.reports/test/total/coverage`.

## Conventions

How to work here, and what a change has to meet, is in [CLAUDE.md](CLAUDE.md). The workflows in
`.github/workflows` only deploy, and are started by hand.
