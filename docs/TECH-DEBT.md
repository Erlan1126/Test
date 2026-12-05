# Tech debt register (Dec 2026)

Scored with Priority = (Impact + Risk) × (6 − Effort), each 1–5. Feature freeze is on, so phase 1 is
only what makes the launch safer; the rest waits until after the 2027 launch.

| # | Item | Type | Impact | Risk | Effort | Priority | Why it matters |
|---|---|---|---|---|---|---|---|
| 1 | No crash-free-sessions threshold wired to alerts (diag report is read by hand each morning) | Infra | 3 | 5 | 2 | **32** | A launch-day crash could sit unnoticed until the next morning |
| 2 | Skyrise ships from its own branch; shared fixes must be merged in by hand | Arch | 4 | 4 | 3 | **24** | A forgotten merge ships Skyrise without a fix (happened with #61/#62) |
| 3 | Vitest only runs the Buildaroo edition; Skyrise logic needs per-test `vi.mock("../src/edition")` | Test | 3 | 4 | 2 | **28** | Skyrise-only regressions slip through; add a second Vitest project with `VITE_EDITION=skyrise` |
| 4 | Challenge links + server still on `skyrise.erlanstudios.workers.dev` | Infra | 2 | 4 | 2 | **24** | Player-visible old brand; needs a bigbrucestudios.com route on the Worker |
| 5 | `src/styles.css` 5,300 lines, 446 `!important`, layered overrides of the same selectors | Code | 4 | 2 | 4 | 12 | New UI fights old rules (most a11y colour fixes had to be appended as overrides) |
| 6 | `bizcity.ts` (5,100 lines), `tycoon.ts` (5,000), `app.ts` (3,300) | Code | 3 | 2 | 5 | 5 | Slow to change safely; split by feature after launch |
| 7 | Switched-off code: `linkFor` road in `bizcity.ts` (`|| true`) | Code | 1 | 1 | 1 | 10 | Dead path kept "in case"; the dead cliff-vines block was removed in this pass |
| 8 | Gems and crystals both use 💎 in gift/new-era toasts | UX | 2 | 2 | 2 | 16 | Players mix up the two currencies; give gems their own icon after the freeze |
| 9 | Dependencies a major behind: Capacitor 8→9, Vite 6→8, Vitest 3→5, TypeScript 5.8 | Deps | 2 | 3 | 3 | 15 | No known vulnerabilities (`npm audit`: 0); upgrade after launch, not before |
| 10 | Lumen Rush is one global-script codebase (no modules, no type checks) | Code | 2 | 2 | 4 | 8 | Fine at its size; the 238-check Playwright suite is the safety net |

## Phased plan

- **Phase 1, before launch (alongside QA):** #1 alert on the diag report (> 1 % sessions with errors → message), #3 Skyrise Vitest project, #4 server address. All small and launch-protecting.
- **Phase 2, first month after launch:** #2 automate "merge shared into skyrise-app" as a GitHub Action that opens a PR on every shared-branch merge; #8 gem icon; #9 dependency upgrades one at a time behind the full test suite.
- **Phase 3, ongoing:** #5 and #6, one sheet / one feature per PR, only when that code is touched anyway.
