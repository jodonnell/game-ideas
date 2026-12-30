# AGENTS.md

## Working here

- `npm run check` runs lint, types, formatting, unused code and unit tests. `npm run test:e2e` tests the built game in a
  browser. While working, `npm run test:changed` runs only the tests that a change affects.
- Commits are atomic: I review them one by one.
- We don't use pull requests: finished work is merged straight into `main`. Don't open one or offer to.
- Saves can be trashed: nobody plays this yet but me. Write no upgrades, warnings or tests for old saves.

## What this is

Many small games, each to find out whether one idea is fun. Most will be thrown out, so a game is a folder that can be deleted,
and one that is worth it moves to a repository of its own. Keep each to its one idea, and to a few minutes of play.

## Code

- `src/games/<id>/` is a game, in the menu by being there, and at `/#<id>`. Copy `src/games/example/` to begin one. `game.ts` says
  what it is, `sim/` has its rules, and `view.ts` shows it. Its tests are in `test/games/<id>/`.
- Games import nothing from each other: lint refuses it. Something goes from a game to the shared folders only once a second
  game needs it.
- `src/sim/` and each game's `sim/` are pure: no browser, clock, `Math.random` or imports from outside `sim/`. Lint and
  `tsconfig.sim.json` refuse them. Time is counted in steps, and random numbers are drawn from a seed kept in the state.
- `src/session/` runs those rules in fixed steps, and has the controls and made-up sounds. `src/draw/` has the screen, with Pixi.
  Neither decides what happens. A view draws in between two steps, so that all moves smoothly on any screen.
- A game is played on a field of 1280 by 720 (`src/sim/field.ts`), scaled to the window, and gets a `GameInput` in each step.
  Keyboard, mouse and gamepad all come in as that, so a game needs no code for any of them.
- `/?seed=7#<id>` begins the same way each time.
- Import images, fonts and sounds from `assets/` in code, so that each build has them. Don't write their paths as text.

## Tests

- In `src/sim/` and each game's `sim/`, use strict TDD: a failing test first, then the least code that passes it. Elsewhere, test what is worth it
  while the game is still being found.
- Test what happens, not the numbers it happens at: "the guest reaches the room", not "the guest is at (128, 416) at step 412".
- When a test needs a place or a time, work it out from the game's constants.
- `e2e/smoke.spec.ts` plays each game for a moment by itself. Beyond that, a browser test checks only what needs a browser. Looks get no test: show me a screenshot.

## Working in the cloud

Big pieces of work can go to a cloud VM of their own. Do small jobs, merging and deploying on this computer.

- **Start one** from a pushed branch, as the VM gets it from GitHub. It needs a terminal:
  `tmux new-session -d -s cloud-<job> 'claude --name "vm-<worktree>-<job>" --cloud "$(cat <file with the task>)"; sleep 60'`,
  and read its id with `tmux capture-pane -p -t cloud-<job>`. Don't use the Agent tool's `isolation: "remote"`: that ran locally.
- **The task says all of it:** what to build, what is decided, to follow this file, and to push only its own `claude/<job>`
  branch, early and after each commit. What wasn't pushed is lost when an idle VM is cleared away.
- **Read along** with `mcp__claude-code-remote__list_events`, and talk to it with `SendMessage`.
- **Nobody is told when it is done.** Have it push an empty commit named `Done: ...` last, and wait for that in the background,
  for 75 minutes at most without a push. One can freeze: start another from what it had pushed, and tell the old one to stop.
- **Whoever started it** checks its branch, merges the latest `main` into it, sees the tests at GitHub pass, and merges it.
  A cloud session never pushes to `main` or `deploy`.
- `scripts/cloud-start.sh` gets Node and the packages ready there, and does nothing on this computer.
