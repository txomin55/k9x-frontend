# library

SolidJS component library for Dog Trainer. Built with Vite, documented in Storybook, and validated with
Vitest/Chromatic.

## Tech stack and scripts

- SolidJS + Vite.
- Storybook 10 with HTML/Vite + Solid rendering helpers (`pnpm run storybook` on port 6006, `pnpm run build-storybook`
  to generate static).
- Chromatic for visual testing (`pnpm run chromatic`).
- Vitest + Testing Library (`pnpm run test:unit:coverage`).
- Linting via Biome from the repo root (`pnpm lint`).

Install dependencies with `pnpm install` at the workspace root and use the scripts above for day-to-day development.

## Structure

- `src/components/atoms`: basic components. Example: `AtomButton` and `AtomSvgIcon`.
- `src/components/molecules`: compositions of atoms. Example: `Card` and `ProfileImage`.
- `src/assets/styles`: global styles and color variables.

## Component conventions

- Functional Solid components, with CSS co-located in each folder.
- Organization by level (atoms, molecules); each folder groups JSX, styles, tests, and stories needed for the component
  to work in isolation.

## Storybook

[Storybook](https://storybook.js.org/) is used to build and document the components.

- Run `pnpm run storybook` for the interactive environment and `pnpm run build-storybook` to generate static output.
- Stories define controls/args and document props/events; use comments and the Storybook API to expose this info.
- **Dark mode**: `.storybook/preview.ts` loads `.storybook/withDarkTheme.decorator.ts` to set `data-theme` on the `html`
  element.
- **Sidebar badges**: use `renderLabel` in `.storybook/manager.ts` to show badges based on each story's `tags` (for
  example `figma:v1`).
- **Figma**: with `@chromatic-com/storybook` you can link designs via `parameters.design` (`type` + `url`). If private
  features are used, define `STORYBOOK_FIGMA_ACCESS_TOKEN`.

## Chromatic

[Chromatic](https://www.chromatic.com/) generates visual snapshots for each story and publishes the library:

- Run `pnpm run chromatic` to upload the build.
- It takes the project token from `CHROMATIC_PROJECT_TOKEN`, in `ui/library/.env`, which git ignores. Never write it in a
  tracked file.
- Published Storybook, open to anyone: https://main--6b2d22b21d094630a74ed29a.chromatic.com/

## Tests

- Coverage: `pnpm run test:unit:coverage`.
