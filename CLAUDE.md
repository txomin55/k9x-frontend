# k9x-frontend guide

## Scope

The K9X web app: screens, texts, offline behaviour and push notifications in the browser.

| Folder | Holds |
|---|---|
| `ui/app` | The installable app (alias `@` for `ui/app/src`) |
| `ui/library` | Reusable components with no business knowledge (alias `@lib`), shown in Storybook |
| `configuration/my-vitest`, `coverage_processor` | Test preset and coverage reports |

## User experience

This comes before anything technical. A feature that works but is not easy to use is not done.

**Easy and intuitive**

- A screen is understood without an explanation. If it needs a text that says how to use it, change the design.
- Each screen has one clear main action, and the usual task takes as few taps as possible.
- What the app already solves is solved the same way everywhere: same gesture, same place, same icon.
- Every tap gets an immediate response. An error says what happened and what to do next.

**The styles are respected**

- Colours, sizes and spacing come from the tokens (`--unit-*`, `--radius-*`, `--surface`...), never from a
  hard-coded value.
- A screen does not override the style of a library component. If the component does not fit, extend it.
- A new style or pattern is proposed in the spec and approved by the user, not invented along the way.

**No hacks**

- Fix the cause, not the symptom. No `!important`, no `setTimeout` to make something fit, no copied code.
- A lint warning is a question about the design. Do not silence it or patch it only to make it go away.
- If doing it well is bigger than the task, stop and tell the user. Do not leave a patch, and do not widen
  the task on your own.

**How it is checked**

1. The spec describes the steps the user takes and how the screen looks on a phone.
2. When it is built, use the real screen at 380 px and on desktop, in light and in dark.
3. Attach screenshots to the issue, with invented data. The user decides whether it is easy to use.

## Components

- Outside `ui/library`, do not write a raw `<button>`, input, dialog or table when the library has one.
- If the library's component falls short, extend it there.
- If something repeats between screens, extract it. Check `ui/app/src/components/common/` first.

## Phone first

Design and check at 380 px, then widen.

- Lists are `DenseRow`: one or two lines, and the whole row is the tap target. No table view, except in the
  classification.
- No buttons at the foot of a row: secondary actions are icons.
- Filters are folded, with a chip for each active one.
- Page actions go in the floating stack at the bottom right.
- In a form, save when the field is left, not on every key: otherwise the keyboard closes.

Details: [floating actions](ui/app/docs/entity-edit-floating-actions.md),
[card grid](ui/app/docs/full-width-card-grid.md) and [known phone problems](ui/app/docs/mobile-issues-380px.md).

## Optimistic UI

Every write is optimistic. If one cannot be, ask the user in the spec.

- The change shows at once, without waiting for the API and without a loading state.
- With no connection, or if the network fails, it is queued and sent later. The user sees no difference.
- If the API rejects it, it is undone and the user is told.
- Go through `commitOptimisticMutation`. Do not build it by hand in a screen.
- Read with `fetchWithOfflineSnapshot()`, so that the last answer is there with no connection.
- An installed app can run an old version for a while. What is stored in it must still load after a change.

## Skeletons

- Only on the first load, never after a change.
- A skeleton measures the same as the real content, so nothing moves when the data arrives.
- Each block or tab has its own. The header and the tabs are visible from the start.
- "No data" and "not found" show only once the answer has arrived.
- Tabs of a screen share one request.

Why each one matters, and how to do it with Suspense:
[skeleton loading states](ui/app/docs/skeleton-loading-states.md).

## How to work

### A screen backed by an endpoint

Judges are a small, complete example. In order:

| Step | Where |
|---|---|
| Types | `pnpm oas:types`, then import them from `@/services/_generated/api` |
| Service | `src/services/secured/judge-crud/`, or `src/services/fetch-<name>/` when public |
| Screen | `src/routes/my/judges/`, and its parts in `src/components/routes/`, with the same path |
| Texts | `static/locales/{en,es,pt}/translation.json`: the three, always |
| Mock | `playwright/api-mocks/judges.ts` |
| Tests | See [Tests](#tests) |

### Types come from the contract

- The types of a request or a response are the generated ones. Never write by hand what the API sends.
  The `*.types.ts` files from before this rule stay until their screen is touched.
- When the contract also changes in the task, generate the types from that branch of `k9x-oas-definition`.
- A field marked as deprecated is not used in new code. When its replacement exists, move to it and leave
  no use of the old one: removing it from the API depends on that.

### Requests

Every request costs the backend a database read. Do not poll, do not ask again for what is already in the
query cache, and do not send a request per item of a list. If a screen needs any of these, tell the user
before building it.

## Tests

Enough to trust the change, no more. Do not test the same thing twice.

| What | Tool | Where |
|---|---|---|
| A library component | Vitest | `ui/library`, next to the component |
| A page or a flow of the app | Playwright, with mocks | `*.spec.ts` in `ui/app/src`, next to the page |
| A rare case that Playwright does not cover | Vitest | `*.test.ts(x)` in `ui/app/src`, next to the code |
| Nothing broke, end to end | Smoke, with no mocks | `ui/app/smoke` |

- In the app, start with Playwright. Vitest only complements it.
- A Playwright test that writes uses `verifyLocalFirstWrite`. The conventions are in the
  `k9x-playwright-tests` skill.
- Some existing tests do not follow this yet. Do not rewrite them inside another task.

### Smoke

**Critical path:** what must never break, because without it the app is of no use. The spec of every feature
says whether it is on the critical path, and why. The user confirms it when approving the spec.

1. Create a competition with its event.
2. Enroll a dog.
3. Score, and see the classification.
4. Score with no connection, and have the scores sent when it returns. Its smoke test does not exist yet.
5. Browse the trials as a visitor.

- A feature on the critical path adds its journey to the smoke tests, or extends the one that already goes through it.
- Any other feature adds none: Playwright with mocks is enough. The existing smoke tests still run.

They run locally before the user approves the feature, against the local backend with the version the
feature needs.

1. In `k9x-backend`, on the branch of the feature, `make run`. If something is already on port 4000, make
   sure it is that version.
2. `pnpm --filter ./ui/app test:smoke`. It starts the app on port 5173, or uses the one already running.

They create and delete real data, so the backend must use its `local` profile. Never run them against
`local-remote`, staging or production. They need a saved Google session: if it has expired, ask the user to
sign in. More in [ui/app/smoke/README.md](ui/app/smoke/README.md).

## Validate

```bash
make verify                                  # lint, types and unit tests: under a minute
make e2e SPEC=src/routes/my/judges           # Playwright, only one folder or file
make e2e                                     # the whole Playwright suite: about 3 minutes
pnpm --filter ./ui/app test:smoke            # smoke, with the local backend running
```

`make verify` and `make e2e` do not pass today, and there is a task for it. Until it is done, compare with
the result before your change: it must add no failure and no warning.

## Definition of done

- [ ] The real screen was used at 380 px and on desktop, in light and in dark. Screenshots are on the issue.
- [ ] No raw element where the library has a component, no hard-coded style and no hack.
- [ ] Writes are optimistic, and work with no connection.
- [ ] Loading, empty and error states are covered, and nothing moves or flickers.
- [ ] Texts exist in `en`, `es` and `pt`.
- [ ] API types are the generated ones, and no deprecated field is used.
- [ ] Any new or more frequent request is stated on the issue.
- [ ] If the feature is on the critical path, the smoke tests cover it.
- [ ] A new flow has a Playwright test. `make verify`, `make e2e` and the smoke tests pass.

## Never

- Deploy or push.
- Edit what is generated: `src/routeTree.gen.ts`, `static/sw.js` and `src/services/_generated/`.
- Read or print `.k9x-token` or `ui/app/.auth/`, or change the `.env.*` files.
- Use real people's data in mocks, tests or screenshots.
- Run the smoke tests against anything but the local backend.
